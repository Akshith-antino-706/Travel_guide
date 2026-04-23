# Apple-Inspired Theme — Design System

> **Source:** [VoltAgent / awesome-design-md / apple](https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/apple)
>
> **Goal:** Re-skin the entire Travel Guide site with Apple's visual language —
> fonts, colors, radii, shadows, spacing — **without changing any page or
> component structure**. See `STRUCTURE.md` for the (frozen) layout reference.

---

## Where the theme lives

The whole theme is centralized in two files. **No component markup is touched**
— every existing utility class (`bg-gray-50`, `text-gray-900`, `bg-blue-500`,
`font-heading`, …) is remapped to an Apple token.

| File | Role |
|---|---|
| `tailwind.config.mjs` | Token source — Apple gray ramp, Apple blue ramp, SF Pro font stacks, radius / shadow / blur tokens |
| `src/styles/global.css` | Component re-skin — `.btn-*`, `.badge-*`, `.card`, `.section-title`, `.breadcrumb`, `.toc-link`, `.guide-*`, `.prose` |

Because every page in `STRUCTURE.md` is built from the same shared classes,
updating these two files re-themes the entire site at once.

---

## 1. Color tokens

### Neutrals — remapped onto Tailwind's `gray-*`

| Token | Hex | Usage |
|---|---|---|
| `gray-50`  | `#f5f5f7` | Light alt-section surface, soft cards |
| `gray-100` | `#ededf2` | Hairline dividers, button-active |
| `gray-200` | `#d2d2d7` | Borders |
| `gray-300` | `#b8b8be` | Disabled borders |
| `gray-400` | `#86868b` | Tertiary text, captions |
| `gray-500` | `#6e6e73` | Secondary text |
| `gray-600` | `#515154` | Body emphasis |
| `gray-700` | `#3a3a3c` | — |
| `gray-800` | `#1d1d1f` | Primary text |
| `gray-900` | `#1d1d1f` | Primary text (alias) |
| `gray-950` | `#000000` | Pure black hero |

### Blues — remapped onto Tailwind's `blue-*` and `primary-*`

| Token | Hex | Usage |
|---|---|---|
| `blue-50`  | `#e6f2ff` | Tinted backgrounds |
| `blue-400` | `#2997ff` | Links on dark backgrounds |
| `blue-500` | `#0071e3` | **Apple Blue** — primary CTAs, focus rings |
| `blue-600` | `#0066cc` | Inline links on light backgrounds |
| `blue-700` | `#0058b3` | Link hover |

### Dark surfaces — `appleSurface-*`

For future dark sections / hero blocks (no current usage):

| Token | Hex |
|---|---|
| `appleSurface-1` | `#272729` |
| `appleSurface-2` | `#262628` |
| `appleSurface-3` | `#28282a` |
| `appleSurface-4` | `#2a2a2d` |
| `appleSurface-5` | `#242426` |

---

## 2. Typography

### Font stacks

```css
/* Body — SF Pro Text on Apple devices, system UI elsewhere */
font-sans:   -apple-system, BlinkMacSystemFont, "SF Pro Text",
             "SF Pro Icons", "Helvetica Neue", Helvetica, Arial, sans-serif;

/* Headings — SF Pro Display */
font-heading: -apple-system, BlinkMacSystemFont, "SF Pro Display",
              "SF Pro Icons", "Helvetica Neue", Helvetica, Arial, sans-serif;

font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display",
              "Helvetica Neue", Helvetica, Arial, sans-serif;
```

We deliberately drop the Google Fonts import (Inter + Playfair Display) and
rely on `-apple-system` / `BlinkMacSystemFont`. On macOS / iOS this resolves to
the real SF Pro family for free; on Windows / Android it resolves to the OS UI
font, matching how apple.com behaves.

### Type scale (Apple)

| Role | Font | Size | Weight | Line Height | Tracking |
|---|---|---|---|---|---|
| Display Hero | Display | 56 px | 600 | 1.07 | -0.022em |
| Section Heading | Display | 40 px | 600 | 1.10 | -0.022em |
| Tile Heading | Display | 28 px | 400 | 1.14 | -0.016em |
| Card Title | Display | 21 px | 700 | 1.19 | -0.016em |
| Body | Text | 17 px | 400 | 1.47 | -0.022em |
| Body Emphasis | Text | 17 px | 600 | 1.24 | -0.022em |
| Caption | Text | 14 px | 400 | 1.29 | -0.016em |
| Micro | Text | 12 px | 400 | 1.33 | -0.012em |

Custom Tailwind tracking classes:

- `tracking-apple-display` → `-0.022em`
- `tracking-apple-tight` → `-0.016em`

Applied globally in `global.css`:

```css
h1, h2, h3, h4, h5, h6 {
  @apply font-heading;
  color: #1d1d1f;
  letter-spacing: -0.022em;
}
```

---

## 3. Radius scale

| Token | Px | Usage |
|---|---|---|
| `rounded-apple-sm` | 5 px | Micro pills, tags |
| `rounded-apple` | 8 px | Buttons, product cards |
| `rounded-apple-md` | 11 px | Search / filter inputs |
| `rounded-apple-lg` | 12 px | Feature panels, lifestyle images |
| `rounded-apple-pill` | 980 px | CTAs, badges, nav pills |

---

## 4. Shadows

| Token | Value | Usage |
|---|---|---|
| `shadow-apple` | `rgba(0,0,0,0.22) 3px 5px 30px 0px` | Elevated product cards |
| `shadow-apple-sm` | `rgba(0,0,0,0.12) 0px 2px 10px 0px` | Soft cards |

---

## 5. Component re-skins (in `global.css`)

### Buttons

| Class | Style |
|---|---|
| `.btn-primary` | Apple Blue `#0071e3` background, white text, pill, hover `#0077ed`, focus ring `2px #0071e3` |
| `.btn-secondary` | `#1d1d1f` background, white text, pill, hover `#000` |
| `.btn-outline` | Transparent, `#0066cc` text + border, pill, hover tinted `rgba(0,102,204,0.06)` |

### Badges

| Class | Style |
|---|---|
| `.badge-category` | `#f5f5f7` bg, `#1d1d1f` text |
| `.badge-city` | `rgba(0,113,227,0.08)` bg, `#0066cc` text |

### Cards

- `.card` — white, `rounded-apple-lg`
- `.card-elevated` — adds `0 2px 12px rgba(0,0,0,0.06)`, lifts on hover
- `.card-bordered` — 1 px `#ededf2` hairline, hover `#d2d2d7`

### Table of Contents

`.toc-link` uses `#6e6e73` default → `#1d1d1f` hover → `#0066cc` active with a
2 px Apple-blue left border in the active state.

### Section title

```css
.section-title {
  font-family: var(--font-heading);
  font-size: 1.75rem;          /* 2.25rem on md+ */
  font-weight: 600;
  color: #1d1d1f;
  letter-spacing: -0.022em;
}
```

### Breadcrumb

`#86868b` default → `#1d1d1f` hover, separators `#d2d2d7`.

### Guide page utilities

- `.guide-stat-card` — `#f5f5f7` filled rounded card, no border
- `.guide-section-header` — `font-heading`, bottom hairline `#ededf2`, tracking `-0.022em`
- `.guide-nav-pill` — pill, hover `#f5f5f7`, active `#1d1d1f` background, white text
- `.category-card` — eased `cubic-bezier(0.28, 0.11, 0.32, 1)` lift on hover

### Selection color

`::selection { background: rgba(0,113,227,0.2); color: #1d1d1f; }`

### Prose

- `.prose h2` — 1.75 rem, weight 600, `#1d1d1f`, tracking `-0.022em`
- `.prose h3` — 1.375 rem, weight 600, `#1d1d1f`, tracking `-0.016em`
- `.prose a` — `#0066cc`, no underline, hover underline
- `.prose img` — `rounded-apple-lg`

---

## 6. What deliberately did NOT change

To honor the user's "structure stays the same" rule, none of the following
were touched:

- Any `.astro` / `.tsx` markup in `src/pages` or `src/components`
- Section ordering on any page
- Component prop signatures
- The content collection schema in `src/content/config.ts`
- Routing, anchor IDs, sticky-nav behavior, JSON-LD blocks
- The data flow described in `STRUCTURE.md`

The theme is applied entirely through token remapping in `tailwind.config.mjs`
and class re-skins in `global.css`. Reverting the theme is a 2-file operation.

---

## 7. How to extend

**Add a new Apple-themed surface?** Use the existing tokens:

```html
<section class="bg-gray-50">                              <!-- #f5f5f7 -->
  <h2 class="font-heading tracking-apple-display">Title</h2>
  <p class="text-gray-500">Subtitle</p>                   <!-- #6e6e73 -->
  <a class="btn-primary" href="…">Buy</a>
</section>
```

**Need a new Apple-blue tint?** Use `bg-blue-500` / `text-blue-600` — they
already point at Apple blue.

**Need an elevated card?** `class="card-elevated"` or
`class="bg-white rounded-apple-lg shadow-apple"`.

**Need a dark hero?** Use `bg-gray-950` (`#000`) or `bg-appleSurface-1`
through `-5` for subtle dark variations.
