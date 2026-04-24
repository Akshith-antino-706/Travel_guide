/**
 * Fetches topic-specific Pexels photos for every activity and location-spot
 * defined in src/utils/city-guide-data.ts.
 *
 * Why: the generic city pool gives a Dubai skyline where "Kite Beach" needs
 * a beach, etc. This script runs a targeted Pexels query per topic so each
 * activity/spot card lands on a contextually accurate photo.
 *
 * Output: src/utils/topic-images.json keyed by `${citySlug}/${topicSlug}`.
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { CITY_GUIDE_DATA, CITY_META } from "../src/utils/city-guide-data.ts";
import "dotenv/config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_PATH = path.join(__dirname, "..", "src", "utils", "topic-images.json");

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

async function searchPexels(query: string, perPage = 3): Promise<PexelsPhoto[]> {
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

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

interface TopicEntry {
  query: string;
  src: PexelsPhoto["src"];
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  let existing: Record<string, TopicEntry> = {};
  if (fs.existsSync(OUT_PATH)) {
    try { existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf-8")); } catch {}
  }
  const results: Record<string, TopicEntry> = { ...existing };

  // Walk every activity + spot across every Tier-1 city
  const topics: { key: string; query: string; topicName: string }[] = [];
  for (const [citySlug, cityData] of Object.entries(CITY_GUIDE_DATA)) {
    const cityName = CITY_META[citySlug]?.name ?? citySlug.replace(/-/g, " ");
    for (const item of cityData.activities?.items ?? []) {
      topics.push({
        key: `${citySlug}/activity/${slugify(item.name)}`,
        query: `${item.name} ${cityName}`.replace(/\(.*?\)/g, "").trim(),
        topicName: item.name,
      });
    }
    for (const item of cityData.spots?.items ?? []) {
      topics.push({
        key: `${citySlug}/spot/${slugify(item.name)}`,
        query: `${item.name} ${cityName}`.replace(/\(.*?\)/g, "").trim(),
        topicName: item.name,
      });
    }
  }

  console.log(`\n🔍 Fetching Pexels for ${topics.length} topics...\n`);

  let ok = 0;
  let failed = 0;
  for (const { key, query, topicName } of topics) {
    try {
      const photos = await searchPexels(query, 3);
      if (photos.length === 0) {
        console.log(`  ⚠️  ${topicName.padEnd(35)} no results for "${query}"`);
        failed++;
        continue;
      }
      const p = photos[0];
      results[key] = {
        query,
        src: p.src,
        photographer: p.photographer,
        photographerUrl: p.photographer_url,
        pexelsPage: p.url,
        alt: p.alt || topicName,
      };
      ok++;
      console.log(`  ✓  ${topicName.padEnd(35)} ← ${p.photographer}`);
      await new Promise((r) => setTimeout(r, 400));
    } catch (e) {
      console.log(`  ❌ ${topicName.padEnd(35)} ${(e as Error).message}`);
      failed++;
    }
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(results, null, 2));
  console.log(`\n✅ ${ok} succeeded · ${failed} failed · ${Object.keys(results).length} total entries`);
  console.log(`   Written to: ${path.relative(process.cwd(), OUT_PATH)}\n`);
}

main().catch((err) => {
  console.error("\n💥 Fatal:", err);
  process.exit(1);
});
