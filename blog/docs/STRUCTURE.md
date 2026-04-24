# Rayna Travel Guide — Page & Component Structure

> Verified live on `http://localhost:4321` (Astro v5.17.1).
> This document is a frozen snapshot of the routing, layouts, components and
> data flow. **The structure is intentionally not changing** — only the visual
> theme is being re-skinned (see `DESIGN.md`).

---

## Routes (4 templates)

| Route | File | What it generates |
|---|---|---|
| `/` | `pages/index.astro` | Single home page |
| `/blog/[slug]` | `pages/blog/[...slug].astro` | One page per markdown file in `content/blog/{city}/*.md` |
| `/{city}-travel-guide` | `pages/[city]-travel-guide.astro` | One per unique `city` frontmatter (e.g. `bangkok`, `dubai`) |
| `/{country}-travel-guide` | `pages/[country]-travel-guide.astro` | One per unique `country` (e.g. `thailand`, `united-arab-emirates`) |

Global chrome from `BaseLayout.astro`: sticky white nav (logo + City Guides
dropdown + Country Guides dropdown + GlobalSearch icon + mobile menu) → main
slot → 3-column footer (about/links/contact + payment badges). Dropdowns are
populated by grouping `scripts/cities.ts` `CITIES` by continent, filtered to
those that have content.

`BlogLayout.astro` wraps `BaseLayout` and adds the article shell (breadcrumb,
hero, prose body, tags, sticky right sidebar with TOC + gallery + city badge,
related articles, product cards).

---

## 1. Home `/` — `pages/index.astro`

Data: `getCollection('blog')` → derives unique cities, featured posts, popular
posts.

Section flow (top → bottom):

1. **Hero** — full-bleed image + H1 + `<SearchBar>` (React, fuse.js)
2. **Most Popular Travel Guide** — horizontal carousel of 10 hand-picked cities
   (dubai, singapore, delhi, bangkok, paris, london, tokyo, bali, istanbul,
   new-york)
3. **Browse by Category** — first 10 category pills (scrollable)
4. **Featured Travel Posts** — 4 overlay cards (prefers `featured: true`,
   falls back to most-recent per city)
5. **Explore Travel Guides** — full city grid with post counts
6. **Popular Travel Guides** — 4 non-featured cards
7. **Popular Travel Blogs** — `<BlogFilterPage>` (React) with category filter +
   pagination (12/page)
8. Footer

---

## 2. City Guide `/{city}-travel-guide` — `pages/[city]-travel-guide.astro`

`getStaticPaths` derives slugs from unique post `city` values. Per page it
calls `getCityMeta(slug)`, `getCityGuideData(slug)`, and product config
getters.

Section flow (verified on `/bangkok-travel-guide`):

1. **Breadcrumb**
2. **`<GuideHero>`** — H1 city name, country, tagline, description, post count +
   category count, 2-image grid + floating info card
3. **`<QuickStats id="essentials">`** — 6 cards (currency, timezone, language,
   plug, best time, visa)
4. **`<WeatherGuide>`** — "City Weather Guide", 4 season cards *(Tier 1 only)*
5. **`<CategoryExplore id="explore">`** — top 4 categories with images, link to
   anchors
6. **`<ActivitiesSection>`** — activity cards with prices/images *(Tier 1)*
7. **`<LocationSpotsSection>`** — spot cards with Free/Paid badges *(Tier 1)*
8. **Sticky sub-nav** (`#guide-nav`, `top-14 z-40`) — anchor pills to each
   category section below
9. **`<TourProductCards>`** (React, `client:visible`) — fetches
   tours/activities/holidays/cruises/yachts from
   `data-projects-flax.vercel.app/api/all-products`
10. **Posts grouped by category** — alternating white/`bg-gray-50` sections
    with anchor ids: `#seasonal--monthly`, `#visa--entry`, `#things-to-do`,
    `#itineraries`, `#hotels--accommodation`, `#practical-information`,
    `#essentials`, `#experiences--activities`, `#food--dining`, `#shopping`,
    `#booking--experiences`
11. **`<TransportGuide>`** — transport modes with costs *(Tier 1)*
12. **`<BudgetGuide>`** — 3 budget tiers *(Tier 1)*
13. **Sample Itineraries** — itinerary post grid
14. **`<EssentialInfo>`** — 6 cards (currency / SIM / emergency / visa /
    airport / etiquette), each links to a real post if one exists
15. **CTA** — "Ready to Explore?"

JSON-LD: `TravelGuide` + `BreadcrumbList` + `ItemList` of attractions.

---

## 3. Country Guide `/{country}-travel-guide` — `pages/[country]-travel-guide.astro`

Much simpler than city pages. `getStaticPaths` reads CITIES → country mapping,
filters to countries that have posts.

Section flow (verified on `/thailand-travel-guide`):

1. **Breadcrumb**
2. **Hero** (300–380 px) — country H1, continent, article count, city count
3. **Cities in country** — grid of city cards (each links to its city guide)
4. **Posts by city** — one section per city, 8 newest posts, alternating
   backgrounds
5. **CTA** — dark gradient "Plan Your … Trip"
6. Footer

JSON-LD: `TravelGuide` + `BreadcrumbList`.

---

## 4. Blog Post `/blog/{slug}` — `pages/blog/[...slug].astro`

Uses `BlogLayout`. Per-post slug = filename inside `content/blog/{city-folder}/`.

Layout (1fr / 260px on lg):

**Left column**

1. Breadcrumb (Home → Travel Guides → City → Title)
2. Article header — title, description, deterministic hash-based author +
   avatar, date, read time
3. Hero image (with `onerror` unsplash fallback)
4. Prose article body (rendered from markdown)
5. Tags (clickable → search filter)

**Right sidebar (sticky `top-20`, lg only)**

- `<TableOfContents>` — h2/h3 only, h3 indented
- Gallery — 4 unsplash images
- City badge — "Explore more" → city guide

**Below article**

- `<TourProductCards>` (conditional on category — tours/holidays/cruises/yachts)
- `<RelatedArticles>` — 3 cards: same city + same category, falls back to
  same city only

JSON-LD: `Article` + `BreadcrumbList` + `ItemList` (for `attractions`
category).

---

## Component inventory

### Shared (`src/components/`)
- `BlogCard.astro` — 3 variants (default / horizontal / compact); featured
  spans 2 cols
- `BlogFilterPage.tsx` (React) — home filterable list, 12/page
- `GlobalSearch.tsx` / `SearchBar.tsx` (React) — fuse.js fuzzy search across
  all post metadata
- `TourProductCards.tsx` (React) — external API product cards
- `TableOfContents.astro`, `RelatedArticles.astro`, `ImageWithFallback.astro`
- `CategoryFilter.astro`, `CityFilter.astro`

### Guide-specific (`src/components/guide/`) — all `.astro`, server-rendered
- `GuideHero` — hero with stats + 2-image grid
- `QuickStats` — 6 essential facts (currency / timezone / language / plug /
  best time / visa)
- `WeatherGuide` — 4 seasonal cards (Tier 1)
- `TransportGuide` — modes + costs + side image (Tier 1)
- `BudgetGuide` — 3 budget tiers (Tier 1)
- `ActivitiesSection` — items grid with prices, "View All" CTA (Tier 1)
- `LocationSpotsSection` — Free/Paid spot cards (Tier 1)
- `CategoryExplore` — top-4 category teasers with anchor links
- `EssentialInfo` — 6 utility cards, link to posts when present

---

## Content & data layer

### `src/content/config.ts` — single `blog` collection
Schema (key fields):

```
title, description, city, country, category(enum 20),
topic, author, pubDate, updatedDate?,
heroImage?, heroImageAlt?,
keywords[], tags[],
seoTitle?, seoDescription?,
relatedSlugs[], readingTime,
featured, draft
```

20 categories: Essentials, Things to Do, Experiences & Activities, Attractions,
Itineraries, Food & Dining, Shopping, Transport, Special Guides, Seasonal &
Monthly, Hotels & Accommodation, Practical Information, Visa & Entry, Money &
Payments, Booking & Experiences, Yacht & Cruise, Activities Planning, Holiday
Packages, Trust & Conversion, Comparisons.

### Folder layout
`content/blog/{city-slug}/{topic-slug}.md`. 10 cities currently present:
abu-dhabi, bangkok, dubai, istanbul, london, new-york, paris, rome, singapore,
tokyo. Bangkok alone has 80+ posts.

### Utils
- `utils/constants.ts` — `BASE`, `url(path)` helper, `SITE_*`, `CATEGORIES`,
  `POSTS_PER_PAGE`
- `utils/city-guide-data.ts` — `CITY_META` (~10 cities) + `CITY_GUIDE_DATA`
  (Tier 1 cities with full weather/transport/budget/activities/spots). Exports
  `getCityMeta`, `getCityGuideData`
- `utils/city-products.ts` — `CITY_PRODUCT_MAP`, `HOLIDAY_CITY_MAP`,
  `CRUISE_CITY_MAP`, `YACHT_CITY_MAP` (~16 cities); fetches from
  `https://data-projects-flax.vercel.app/api/all-products`
- `scripts/cities.ts` — master CITIES array (200+) with
  name/country/continent/slug/unsplashId, used by nav dropdowns and country
  mapping

---

## Data flow

```
content/blog/{city}/*.md  ──getCollection──┐
                                            ├─► home: cities, featured,
                                            │     popular, filter list
                                            │
                                            ├─► [city]-travel-guide:
                                            │     posts grouped by category
                                            │     + getCityMeta()
                                            │     + getCityGuideData()
                                            │     + getCityConfig() →
                                            │       external products API
                                            │
                                            ├─► [country]-travel-guide:
                                            │     cities-of-country lookup
                                            │     via CITIES, posts grouped
                                            │     by city
                                            │
                                            └─► blog/[slug]: single post +
                                                  RelatedArticles
                                                  (same city + same category
                                                   fallback)
```

### Tier system
A city is **Tier 1** if it has an entry in `CITY_GUIDE_DATA` — it gets
weather/transport/budget/activities/spots sections. Otherwise it falls back to
**Tier 2**: hero + stats + grouped posts only.

### Product cards
Tour cards are gated per-city via the `*_CITY_MAP` lookups; cities without an
entry simply skip the `<TourProductCards>` section.

---

## Notable patterns

- **SEO**: every page emits typed JSON-LD; canonical/OG/Twitter meta in
  `BaseLayout`.
- **Anchor sub-nav**: city guides build a sticky pill row from the categories
  actually present in the city's posts.
- **Responsive rhythm**: alternating `bg-white` / `bg-gray-50` between adjacent
  sections is the dominant visual cadence.
- **Hydration**: only the search/filter/product widgets are React (`client:load`
  / `client:visible`); everything else is static Astro.
- **Image fallbacks**: `ImageWithFallback` + inline `onerror` swaps to unsplash
  — important because hero images can be AI-generated S3 URLs that may 404.
- **Author**: deterministic hash-based pick from a 12-person fake list in
  `BlogLayout`, so the same post always shows the same author without
  persisting it in frontmatter.
