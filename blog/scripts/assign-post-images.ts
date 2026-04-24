/**
 * Build-time script — assigns each blog post a UNIQUE photo from its city's
 * Pexels pool. Writes src/utils/post-images.json as { "city/slug": photoIndex }.
 *
 * Run after scripts/fetch-pexels-images.ts. The helper `postImage()` in
 * src/utils/city-image.ts reads this mapping to guarantee zero repetition.
 *
 * Usage:
 *   npm run assign:images
 */
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.join(__dirname, "..");
const CONTENT_DIR = path.join(ROOT, "src", "content", "blog");
const PEXELS_PATH = path.join(ROOT, "src", "utils", "pexels-images.json");
const OUT_PATH = path.join(ROOT, "src", "utils", "post-images.json");

if (!fs.existsSync(PEXELS_PATH)) {
  console.error("❌ pexels-images.json not found. Run: npm run fetch:pexels first.");
  process.exit(1);
}

interface PexelsEntry {
  photos: { src: Record<string, string> }[];
}

const pexels = JSON.parse(fs.readFileSync(PEXELS_PATH, "utf-8")) as Record<string, PexelsEntry>;

const assignments: Record<string, number> = {};
const warnings: string[] = [];
let totalPosts = 0;

for (const cityDir of fs.readdirSync(CONTENT_DIR)) {
  const fullCityDir = path.join(CONTENT_DIR, cityDir);
  if (!fs.statSync(fullCityDir).isDirectory()) continue;

  const posts = fs.readdirSync(fullCityDir)
    .filter((f) => f.endsWith(".md"))
    .sort(); // alphabetical → deterministic assignment

  const poolSize = pexels[cityDir]?.photos?.length ?? 0;

  if (poolSize === 0) {
    warnings.push(`⚠️  ${cityDir}: no Pexels photos (run fetch:pexels)`);
    continue;
  }

  if (posts.length > poolSize) {
    warnings.push(`⚠️  ${cityDir}: ${posts.length} posts but only ${poolSize} photos — ${posts.length - poolSize} will repeat`);
  }

  posts.forEach((file, i) => {
    const postSlug = path.basename(file, ".md");
    const fullKey = `${cityDir}/${postSlug}`;
    assignments[fullKey] = i % poolSize; // bijection when posts <= poolSize
  });

  totalPosts += posts.length;
  const status = posts.length <= poolSize ? "✓" : "⚠";
  console.log(`  ${status}  ${cityDir.padEnd(14)} ${posts.length} posts → ${Math.min(posts.length, poolSize)} unique photos`);
}

fs.writeFileSync(OUT_PATH, JSON.stringify(assignments, null, 2));

console.log(`\n✅ ${totalPosts} posts assigned to ${Object.keys(assignments).length} entries`);
console.log(`   Written to: ${path.relative(process.cwd(), OUT_PATH)}`);

if (warnings.length) {
  console.log("\nWarnings:");
  warnings.forEach((w) => console.log("  " + w));
}
