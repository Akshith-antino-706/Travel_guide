/**
 * Per-post title-based Pexels fetch. More accurate than the category-grouped
 * approach in build-post-images.ts — queries Pexels with each post's actual
 * title + city, so "Beaches Dubai" returns beach photos instead of generic
 * "travel information" photos from its category.
 *
 * Each entry is tagged with source: "title" so subsequent runs can resume
 * (skip entries already title-based) or upgrade older category-based entries.
 *
 * ~909 API calls. With Pexels' hourly throttle and our backoff logic, expect
 * ~30–90 minutes. Resumable — safe to ctrl-c and re-run.
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "src", "content", "blog");
const OUT_PATH = path.join(ROOT, "src", "utils", "post-images.json");

const API_KEY = process.env.PEXELS_API_KEY;
if (!API_KEY) {
  console.error("❌ PEXELS_API_KEY not set in blog/.env");
  process.exit(1);
}

interface PexelsPhoto {
  id: number;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string;
  src: {
    original:  string;
    large2x:   string;
    large:     string;
    medium:    string;
    landscape: string;
    portrait:  string;
  };
}

interface PostEntry {
  src: PexelsPhoto["src"];
  alt: string;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  query: string;
  source: "title" | "category";
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function parseFrontmatter(raw: string): { title?: string; city?: string; category?: string } {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return {};
  const yaml = match[1];
  const get = (key: string): string | undefined => {
    const m = yaml.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m"));
    if (!m) return undefined;
    return m[1].replace(/^["']|["']$/g, "").trim();
  };
  return { title: get("title"), city: get("city"), category: get("category") };
}

async function searchPexels(query: string, perPage: number): Promise<PexelsPhoto[]> {
  const url = new URL("https://api.pexels.com/v1/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("size", "large");
  const res = await fetch(url.toString(), { headers: { Authorization: API_KEY! } });
  if (!res.ok) throw new Error(`Pexels ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.photos || [];
}

async function searchWithBackoff(query: string, perPage: number, maxRetries = 4): Promise<PexelsPhoto[]> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await searchPexels(query, perPage);
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.includes("429") && attempt < maxRetries) {
        const waits = [30_000, 60_000, 120_000, 300_000];
        const wait = waits[attempt] ?? 300_000;
        console.log(`  ⏱  rate-limited (attempt ${attempt + 1}), waiting ${wait / 1000}s...`);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      throw e;
    }
  }
  return [];
}

/** Strip noise words from title to make a cleaner query */
function buildQuery(title: string, cityName: string): string {
  // Remove filler words that don't help image search
  const cleaned = title
    .replace(/\b(the|in|for|of|a|an|is|to|with|and|&|best|top|complete|ultimate|guide|tips)\b/gi, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Ensure cityName appears so Pexels biases toward that location
  const hasCity = cleaned.toLowerCase().includes(cityName.toLowerCase());
  return hasCity ? cleaned : `${cleaned} ${cityName}`.trim();
}

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  const fresh = process.argv.includes("--fresh");

  interface Post { slug: string; citySlug: string; cityName: string; title: string; category: string; }
  const posts: Post[] = [];
  for (const cityDir of fs.readdirSync(CONTENT_DIR)) {
    const dir = path.join(CONTENT_DIR, cityDir);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith(".md")) continue;
      const raw = fs.readFileSync(path.join(dir, file), "utf-8");
      const fm = parseFrontmatter(raw);
      if (!fm.title || !fm.city) continue;
      posts.push({
        slug: `${cityDir}/${path.basename(file, ".md")}`,
        citySlug: cityDir,
        cityName: fm.city,
        title: fm.title,
        category: fm.category ?? "",
      });
    }
  }

  let existing: Record<string, PostEntry> = {};
  if (!fresh && fs.existsSync(OUT_PATH)) {
    try { existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf-8")); } catch {}
  }

  const assignments: Record<string, PostEntry> = { ...existing };

  // Track photo IDs already assigned within each city so similar queries
  // (e.g., "1 day singapore itinerary" vs "2 day singapore itinerary" —
  // both returning the same top Pexels hit) don't collide on the same image.
  const usedByCity: Record<string, Set<number>> = {};
  for (const [slug, entry] of Object.entries(assignments)) {
    if (!entry || typeof entry !== "object" || !("src" in entry)) continue;
    const city = slug.split("/")[0];
    const m = entry.src.landscape?.match(/\/photos\/(\d+)\//);
    if (m) (usedByCity[city] ||= new Set()).add(Number(m[1]));
  }

  let fetched = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`\n📚 ${posts.length} posts · ${Object.keys(existing).length} existing entries\n`);

  for (const post of posts) {
    const prior = assignments[post.slug];
    // Skip if already title-based (resume support)
    if (prior && typeof prior === "object" && (prior as PostEntry).source === "title") {
      skipped++;
      continue;
    }

    const query = buildQuery(post.title, post.cityName);
    const used = (usedByCity[post.citySlug] ||= new Set());

    try {
      // Fetch enough candidates to skip past IDs already used by other posts
      // in this city. 12 is a cheap buffer against repeated top-result collisions.
      const photos = await searchWithBackoff(query, 12);
      if (photos.length === 0) {
        // Keep the existing category-based entry if any, otherwise skip
        console.log(`  ⚠️  ${post.slug.padEnd(50)} no results — "${query}"`);
        failed++;
        continue;
      }
      const p = photos.find((ph) => !used.has(ph.id)) ?? photos[0];
      used.add(p.id);
      assignments[post.slug] = {
        src: p.src,
        alt: p.alt || post.title,
        photographer: p.photographer,
        photographerUrl: p.photographer_url,
        pexelsPage: p.url,
        query,
        source: "title",
      };
      fetched++;
      if (fetched % 10 === 0) {
        // Flush progress periodically so we can observe / ctrl-c safely
        fs.writeFileSync(OUT_PATH, JSON.stringify(assignments, null, 2));
      }
      console.log(`  ✓  ${post.slug.padEnd(50)} ← "${query}" (${p.photographer})`);
      await new Promise((r) => setTimeout(r, 400));
    } catch (e) {
      console.log(`  ❌ ${post.slug.padEnd(50)} ${(e as Error).message}`);
      failed++;
    }
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(assignments, null, 2));

  console.log(`\n✅ ${fetched} fetched · ${skipped} already title-based · ${failed} failed`);
  console.log(`   ${Object.keys(assignments).length} / ${posts.length} total entries in post-images.json\n`);
}

main().catch((err) => {
  console.error("\n💥 Fatal:", err);
  process.exit(1);
});
