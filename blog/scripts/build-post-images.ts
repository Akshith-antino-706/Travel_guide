/**
 * Build-time script — for each blog post, picks a contextually relevant Pexels
 * photo based on its category and city.
 *
 * How it works:
 *   1. Scan all posts, group them by (city, category)
 *   2. For each group, query Pexels with a category-specific phrase
 *      (e.g. "Dubai food restaurant" for Food & Dining posts)
 *   3. Sort posts alphabetically within each group, assign photos one-by-one
 *   4. Write src/utils/post-images.json as { "city/slug": { src, credit, ... } }
 *
 * Replaces the old city-pool rotation, which gave Burj Al Arab images to
 * "Emergency Numbers in Dubai" etc.
 *
 * Rate limit budget: (cities × categories) API calls ≈ 200 for full site,
 * well within Pexels free tier (200/hour).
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

// ─── Category → Pexels query hints ────────────────────────────────────────────
// Craft each query so the resulting photo matches the post's theme, not just
// a generic city shot. Queries are combined with the city name at fetch time.
const CATEGORY_QUERIES: Record<string, string> = {
  "Attractions":               "attractions landmarks",
  "Essentials":                "travel essentials packing",
  "Things to Do":              "things to do tourists",
  "Experiences & Activities":  "activities experiences tourists",
  "Itineraries":               "travel itinerary map planning",
  "Food & Dining":             "food restaurant dining cuisine",
  "Shopping":                  "shopping mall souk market",
  "Transport":                 "transport taxi metro bus",
  "Special Guides":            "travel guide tourists",
  "Seasonal & Monthly":        "seasons weather climate",
  "Hotels & Accommodation":    "hotel room luxury accommodation",
  "Practical Information":     "travel information signs tips",
  "Visa & Entry":              "passport visa airport immigration",
  "Money & Payments":          "currency money cash atm",
  "Booking & Experiences":     "tour booking activities",
  "Yacht & Cruise":            "yacht cruise luxury boat",
  "Activities Planning":       "travel planning vacation",
  "Holiday Packages":          "vacation holiday package family",
  "Trust & Conversion":        "travel trust booking",
  "Comparisons":               "travel comparison skyline",
};

// ─── Types ────────────────────────────────────────────────────────────────────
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
}

// ─── Read frontmatter (title + city + category only) without gray-matter dep ──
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

// ─── Pexels fetch ────────────────────────────────────────────────────────────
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

async function searchPexelsWithRetry(query: string, perPage: number, maxRetries = 4): Promise<PexelsPhoto[]> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await searchPexels(query, perPage);
    } catch (e) {
      const msg = (e as Error).message;
      if (msg.includes("429") && attempt < maxRetries) {
        // Pexels' window is longer than a few seconds — wait progressively longer.
        // 30s, 60s, 120s, 300s covers most rate-limit windows.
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

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  interface Post {
    slug: string;
    citySlug: string;
    cityName: string;
    category: string;
  }

  // Resume support: keep entries already in post-images.json unless --fresh is passed
  const fresh = process.argv.includes("--fresh");
  let existing: Record<string, PostEntry> = {};
  if (!fresh && fs.existsSync(OUT_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf-8"));
    } catch { /* start fresh */ }
  }
  console.log(`\n📦 Resuming from ${Object.keys(existing).length} existing assignments\n`);

  // 1) Walk posts, collect (citySlug, category) groupings
  const posts: Post[] = [];
  for (const cityDir of fs.readdirSync(CONTENT_DIR)) {
    const dir = path.join(CONTENT_DIR, cityDir);
    if (!fs.statSync(dir).isDirectory()) continue;

    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith(".md")) continue;
      const raw = fs.readFileSync(path.join(dir, file), "utf-8");
      const fm = parseFrontmatter(raw);
      if (!fm.city || !fm.category) continue;
      posts.push({
        slug: `${cityDir}/${path.basename(file, ".md")}`,
        citySlug: cityDir,
        cityName: fm.city,
        category: fm.category,
      });
    }
  }

  // 2) Group by (citySlug, category)
  const groups = new Map<string, Post[]>();
  for (const p of posts) {
    const key = `${p.citySlug}::${p.category}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }

  console.log(`\n📚 ${posts.length} posts across ${groups.size} (city, category) groups\n`);

  // 3) Fetch each group's photo pool, assign bijectively
  const assignments: Record<string, PostEntry> = { ...existing };
  let groupsOK = 0;
  let groupsFailed = 0;
  let groupsSkipped = 0;
  let unassigned = 0;

  for (const [key, postsInGroup] of groups) {
    const [citySlug, category] = key.split("::");
    const cityName = postsInGroup[0].cityName;

    // Skip if every post in this group already has an assignment
    const missing = postsInGroup.filter((p) => !(p.slug in assignments));
    if (missing.length === 0) {
      groupsSkipped++;
      continue;
    }

    const querySuffix = CATEGORY_QUERIES[category] || "travel";
    const query = `${cityName} ${querySuffix}`;
    const perPage = Math.min(80, Math.max(postsInGroup.length + 5, 10));

    try {
      const photos = await searchPexelsWithRetry(query, perPage);
      if (photos.length === 0) {
        console.log(`  ⚠️  ${citySlug}/${category} — no results for "${query}"`);
        unassigned += postsInGroup.length;
        groupsFailed++;
        continue;
      }

      postsInGroup.forEach((post, i) => {
        const photo = photos[i % photos.length];
        assignments[post.slug] = {
          src: photo.src,
          alt: photo.alt || post.slug,
          photographer: photo.photographer,
          photographerUrl: photo.photographer_url,
          pexelsPage: photo.url,
          query,
        };
      });
      groupsOK++;
      console.log(`  ✓  ${citySlug.padEnd(14)} ${category.padEnd(28)} ${postsInGroup.length} posts → ${Math.min(postsInGroup.length, photos.length)} unique`);
      await new Promise((r) => setTimeout(r, 400));
    } catch (e) {
      console.log(`  ❌ ${citySlug}/${category}: ${(e as Error).message}`);
      unassigned += postsInGroup.length;
      groupsFailed++;
    }
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(assignments, null, 2));

  console.log(`\n✅ ${groupsOK} groups fetched · ${groupsSkipped} skipped · ${groupsFailed} failed`);
  console.log(`   ${Object.keys(assignments).length} / ${posts.length} posts assigned · ${unassigned} failed this run (re-run later to cover)`);
  console.log(`   Written to: ${path.relative(process.cwd(), OUT_PATH)}\n`);
}

main().catch((err) => {
  console.error("\n💥 Fatal:", err);
  process.exit(1);
});
