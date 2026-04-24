/**
 * Dedupe post-images.json in-place: within each city, no two posts should share
 * the same Pexels photo. The by-title builder (build-post-images-by-title.ts)
 * takes the top Pexels result for each post, and similar queries ("1 day
 * singapore itinerary", "2 day singapore itinerary") collide on the same top
 * hit — producing cards with repeated hero images.
 *
 * Strategy: for each city, walk its posts in sorted order, track used photo
 * IDs, and when a post's current image is already used, swap it for the first
 * unused photo from the city's ~160-photo pool in pexels-images.json. No API
 * calls, just a rewrite of the JSON.
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");
const POST_PATH = path.join(ROOT, "src", "utils", "post-images.json");
const POOL_PATH = path.join(ROOT, "src", "utils", "pexels-images.json");

interface PexelsSrc {
  original: string;
  large2x: string;
  large: string;
  medium: string;
  landscape: string;
  portrait: string;
}

interface PostEntry {
  src: PexelsSrc;
  alt: string;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  query?: string;
  source?: "title" | "category";
}

interface PoolPhoto {
  src: PexelsSrc;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}

interface PoolEntry {
  photos?: PoolPhoto[];
}

/** Pull the Pexels photo ID out of a URL like .../photos/12345/pexels-photo-12345.jpeg */
function photoId(url: string): string {
  const m = url.match(/\/photos\/(\d+)\//);
  return m ? m[1] : url;
}

const posts = JSON.parse(fs.readFileSync(POST_PATH, "utf-8")) as Record<
  string,
  number | PostEntry
>;
const pool = JSON.parse(fs.readFileSync(POOL_PATH, "utf-8")) as Record<string, PoolEntry>;

const byCity: Record<string, string[]> = {};
for (const slug of Object.keys(posts)) {
  const city = slug.split("/")[0];
  (byCity[city] ||= []).push(slug);
}

let swapped = 0;
let unresolved = 0;

for (const [city, slugs] of Object.entries(byCity)) {
  const cityPool = pool[city]?.photos ?? [];
  // Deterministic order so re-runs are stable
  slugs.sort();

  const usedIds = new Set<string>();

  for (const slug of slugs) {
    const entry = posts[slug];
    if (!entry || typeof entry !== "object" || !("src" in entry)) continue;

    const currentId = photoId(entry.src.landscape || entry.src.large);

    if (!usedIds.has(currentId)) {
      usedIds.add(currentId);
      continue;
    }

    // Duplicate — find an unused photo from the city pool
    const replacement = cityPool.find((p) => {
      const id = photoId(p.src.landscape || p.src.large);
      return !usedIds.has(id);
    });

    if (!replacement) {
      unresolved++;
      console.log(`  ⚠️  ${slug}: no unused photo available in ${city} pool`);
      usedIds.add(currentId); // keep the dupe rather than leave it undefined
      continue;
    }

    const replacementId = photoId(replacement.src.landscape || replacement.src.large);
    posts[slug] = {
      src: replacement.src,
      alt: replacement.alt,
      photographer: replacement.photographer,
      photographerUrl: replacement.photographerUrl,
      pexelsPage: replacement.pexelsPage,
      query: (entry as PostEntry).query,
      source: (entry as PostEntry).source,
    };
    usedIds.add(replacementId);
    swapped++;
    console.log(`  ↔  ${slug}: ${currentId} → ${replacementId}`);
  }
}

fs.writeFileSync(POST_PATH, JSON.stringify(posts, null, 2));

console.log(`\n✅ ${swapped} swapped · ${unresolved} unresolved (pool exhausted)`);
