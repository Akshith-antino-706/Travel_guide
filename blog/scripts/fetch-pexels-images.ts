import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { CITIES } from "./cities.js";
import "dotenv/config";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_PATH = path.join(__dirname, "..", "src", "utils", "pexels-images.json");

const API_KEY = process.env.PEXELS_API_KEY;
if (!API_KEY) {
  console.error("❌ PEXELS_API_KEY not set in blog/.env");
  process.exit(1);
}

// Homepage featured cities — the default batch if --slugs is not passed
const DEFAULT_SLUGS = [
  "dubai", "singapore", "delhi", "bangkok", "paris",
  "london", "tokyo", "bali", "istanbul", "new-york",
];

// ─── Pexels API types ────────────────────────────────────────────────────────
interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
    portrait: string;
    landscape: string;
    tiny: string;
  };
}

interface PexelsSearchResponse {
  total_results: number;
  page: number;
  per_page: number;
  photos: PexelsPhoto[];
}

// ─── Mapping entry schema — what we write to pexels-images.json ─────────────
interface PhotoVariant {
  src: {
    original:  string;
    large2x:   string;
    large:     string;
    medium:    string;
    landscape: string;
    portrait:  string;
  };
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}

interface MappingEntry {
  slug: string;
  query: string;
  // Canonical photo (always used for city cards) — same as photos[0]
  src: PhotoVariant['src'];
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
  // All N photos fetched, so blog posts in the city can rotate through them
  photos: PhotoVariant[];
  fetchedAt: string;
}

// ─── Pexels fetch ─────────────────────────────────────────────────────────────
async function searchPexels(query: string, perPage = 5, page = 1): Promise<PexelsPhoto[]> {
  const url = new URL("https://api.pexels.com/v1/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("page", String(page));
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("size", "large");

  const res = await fetch(url.toString(), {
    headers: { Authorization: API_KEY! },
  });
  if (!res.ok) {
    throw new Error(`Pexels ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as PexelsSearchResponse;
  return data.photos;
}

// Fetch N photos by paginating if needed (Pexels per_page max is 80).
async function fetchAtLeast(query: string, minCount: number): Promise<PexelsPhoto[]> {
  const perPage = 80;
  const photos: PexelsPhoto[] = [];
  let page = 1;
  while (photos.length < minCount) {
    const batch = await searchPexels(query, perPage, page);
    if (batch.length === 0) break;
    photos.push(...batch);
    if (batch.length < perPage) break;
    page++;
    await new Promise((r) => setTimeout(r, 400));
  }
  return photos;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const slugFlag = args.find((a) => a.startsWith("--slugs="));
  const minFlag  = args.find((a) => a.startsWith("--min="));
  const allFlag  = args.includes("--all");
  const autoCoverFlag = args.includes("--auto-cover");

  const minPhotos = minFlag ? parseInt(minFlag.split("=")[1], 10) : 10;

  // When --auto-cover is set, fetch at least (postsInCity + 20) photos per city
  // so every post gets a unique photo with a buffer against hash collisions.
  const contentBlogDir = path.join(__dirname, "..", "src", "content", "blog");
  const postCounts: Record<string, number> = {};
  if (autoCoverFlag && fs.existsSync(contentBlogDir)) {
    for (const d of fs.readdirSync(contentBlogDir)) {
      const full = path.join(contentBlogDir, d);
      if (fs.statSync(full).isDirectory()) {
        postCounts[d] = fs.readdirSync(full).filter((f) => f.endsWith(".md")).length;
      }
    }
  }

  let targetSlugs: string[];
  if (slugFlag) {
    targetSlugs = slugFlag.split("=")[1].split(",").map((s) => s.trim()).filter(Boolean);
  } else if (allFlag) {
    targetSlugs = CITIES.map((c) => c.slug);
  } else {
    targetSlugs = DEFAULT_SLUGS;
  }

  console.log(`\n🔍 Fetching Pexels images for ${targetSlugs.length} cit${targetSlugs.length === 1 ? "y" : "ies"}...\n`);

  // Merge with existing results so re-runs add without wiping
  let existing: Record<string, MappingEntry> = {};
  if (fs.existsSync(OUT_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf-8"));
    } catch {
      /* start fresh */
    }
  }

  const results: Record<string, MappingEntry> = { ...existing };
  let ok = 0;
  let failed = 0;

  for (const slug of targetSlugs) {
    const city = CITIES.find((c) => c.slug === slug);
    if (!city) {
      console.log(`  ⚠️  ${slug.padEnd(14)} no city record, skipping`);
      failed++;
      continue;
    }

    const query = `${city.name} ${city.country}`;

    try {
      // How many photos to fetch for this city: explicit --min, or autoCover from post count, or default 10
      const postsInCity = postCounts[slug] ?? 0;
      const required = autoCoverFlag
        ? Math.max(minPhotos, postsInCity + 20)
        : minPhotos;
      const photos = required > 10
        ? await fetchAtLeast(query, required)
        : await searchPexels(query, required);
      if (photos.length === 0) {
        console.log(`  ⚠️  ${slug.padEnd(14)} no Pexels results for "${query}"`);
        failed++;
        continue;
      }

      const variants: PhotoVariant[] = photos.map((p) => ({
        src: {
          original:  p.src.original,
          large2x:   p.src.large2x,
          large:     p.src.large,
          medium:    p.src.medium,
          landscape: p.src.landscape,
          portrait:  p.src.portrait,
        },
        photographer: p.photographer,
        photographerUrl: p.photographer_url,
        pexelsPage: p.url,
        alt: p.alt || `${city.name} - photo by ${p.photographer}`,
      }));

      const first = variants[0];
      results[slug] = {
        slug,
        query,
        src: first.src,
        photographer: first.photographer,
        photographerUrl: first.photographerUrl,
        pexelsPage: first.pexelsPage,
        alt: first.alt,
        photos: variants,
        fetchedAt: new Date().toISOString(),
      };
      ok++;
      const postSuffix = autoCoverFlag && postsInCity > 0 ? ` · ${postsInCity} posts` : "";
      console.log(`  ✓  ${slug.padEnd(14)} ${variants.length} photos${postSuffix} (by ${first.photographer}, …)`);

      // Gentle throttle — Pexels free tier is 200/hr, we don't need speed
      await new Promise((r) => setTimeout(r, 400));
    } catch (err) {
      console.log(`  ❌ ${slug.padEnd(14)} ${(err as Error).message}`);
      failed++;
    }
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(results, null, 2));

  console.log(`\n✅ ${ok} succeeded · ${failed} failed · total entries: ${Object.keys(results).length}`);
  console.log(`   Written to: ${path.relative(process.cwd(), OUT_PATH)}\n`);
}

main().catch((err) => {
  console.error("\n💥 Fatal:", err);
  process.exit(1);
});
