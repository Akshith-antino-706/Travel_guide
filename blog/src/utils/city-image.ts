import pexelsImages from './pexels-images.json';
import postImagesAssignments from './post-images.json';
import topicImages from './topic-images.json';

// Pexels size variants — picked to match how the image is displayed.
// See scripts/fetch-pexels-images.ts for what each variant means.
export type PexelsSize = 'original' | 'large2x' | 'large' | 'medium' | 'landscape' | 'portrait';

interface PhotoVariant {
  src: Record<PexelsSize, string>;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}

interface PexelsMappingEntry {
  slug: string;
  query: string;
  src: Record<PexelsSize, string>;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
  photos: PhotoVariant[];    // N photos per city for rotation
  fetchedAt: string;
}

const PEXELS_MAP = pexelsImages as Record<string, PexelsMappingEntry>;

// post-images.json can hold either:
//   - Old schema: { slug: number } (index into city pool — from scripts/assign-post-images.ts)
//   - New schema: { slug: { src, alt, ... } } (direct Pexels URL — from scripts/build-post-images.ts)
// Supporting both lets partial runs coexist.
interface PostDirectEntry {
  src: Record<PexelsSize, string>;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}
const POST_DIRECT_MAP = postImagesAssignments as Record<string, number | PostDirectEntry>;
// Topic-specific Pexels hits (e.g., "dubai/spot/kite-beach" → kite beach photo)
interface TopicEntry {
  src: Record<PexelsSize, string>;
  photographer: string;
  photographerUrl: string;
  pexelsPage: string;
  alt: string;
}
const TOPIC_MAP = topicImages as Record<string, TopicEntry>;

function slugifyName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** djb2 hash — deterministic, stable across runs, no deps. */
function hash(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Returns a city image URL. Prefers a Pexels mapping (from pexels-images.json),
 * falls back to the old Unsplash photo ID.
 *
 * @param slug         City slug — e.g. "dubai"
 * @param unsplashId   Unsplash photo ID fallback — from CITIES[i].unsplashId
 * @param size         Which Pexels variant to use (default: "portrait" — good for 4:5 cards)
 */
export function cityImage(
  slug: string,
  unsplashId?: string,
  size: PexelsSize = 'portrait',
): string {
  const pexels = PEXELS_MAP[slug];
  if (pexels) {
    return pexels.src[size] || pexels.src.large;
  }
  if (unsplashId) {
    // Legacy Unsplash fallback for cities not yet migrated to Pexels
    return `https://images.unsplash.com/${unsplashId}?w=400&h=500&fit=crop&q=70`;
  }
  return '';
}

/** Photographer attribution for Pexels images, or null if using Unsplash fallback. */
export function cityImageCredit(slug: string): { name: string; url: string; source: 'Pexels' } | null {
  const entry = PEXELS_MAP[slug];
  return entry ? { name: entry.photographer, url: entry.photographerUrl, source: 'Pexels' } : null;
}

/** Alt text from Pexels if available, falling back to a sensible default. */
export function cityImageAlt(slug: string, fallback: string): string {
  return PEXELS_MAP[slug]?.alt || fallback;
}

/**
 * Returns a topic-specific Pexels image for activities/spots on city guide pages.
 * Looks up a dedicated search (e.g., "Kite Beach Dubai") cached in topic-images.json.
 * Falls back to the city pool only if no topic hit.
 */
export function topicImage(
  citySlug: string,
  type: 'activity' | 'spot',
  topicName: string,
  size: PexelsSize = 'landscape',
): string {
  const key = `${citySlug}/${type}/${slugifyName(topicName)}`;
  const entry = TOPIC_MAP[key];
  if (entry) {
    return entry.src[size] || entry.src.large;
  }
  return postImage(`${type}-${citySlug}-${topicName}`, citySlug, undefined, size);
}

/** Photographer attribution for a topic image, or null. */
export function topicImageCredit(citySlug: string, type: 'activity' | 'spot', topicName: string) {
  const key = `${citySlug}/${type}/${slugifyName(topicName)}`;
  const entry = TOPIC_MAP[key];
  return entry ? { name: entry.photographer, url: entry.photographerUrl, source: 'Pexels' as const } : null;
}

/**
 * Returns a per-post Pexels image. Given the same post slug, always returns
 * the same photo (deterministic) — but different posts in the same city rotate
 * through the city's N fetched photos.
 *
 * Used to replace AI-generated heroImage frontmatter across the site.
 *
 * @param postSlug   Post slug — the rotator key. e.g. "theme-parks-paris"
 * @param citySlug   City slug — looks up the photo pool
 * @param unsplashId Legacy Unsplash fallback
 * @param size       Which variant to use (default: "landscape" for wide cards)
 */
export function postImage(
  postSlug: string,
  citySlug: string,
  unsplashId?: string,
  size: PexelsSize = 'landscape',
): string {
  // 1) Prefer category-aware direct URL (from scripts/build-post-images.ts)
  const direct = POST_DIRECT_MAP[postSlug];
  if (direct && typeof direct === 'object' && direct.src) {
    return direct.src[size] || direct.src.large;
  }

  const entry = PEXELS_MAP[citySlug];
  if (!entry?.photos?.length) {
    return cityImage(citySlug, unsplashId, size);
  }

  // 2) Legacy bijective index (scripts/assign-post-images.ts)
  if (typeof direct === 'number' && direct < entry.photos.length) {
    const p = entry.photos[direct];
    return p.src[size] || p.src.large;
  }

  // 3) Hash rotation for variety (sidebar gallery suffixes, activity/spot keys, etc.)
  const idx = hash(postSlug) % entry.photos.length;
  return entry.photos[idx].src[size] || entry.photos[idx].src.large;
}
