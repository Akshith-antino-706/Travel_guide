# Deployment Overview — Rayna Travel Guide

## Three Deployment Targets

| Target | What | URL | Auto-deploy? |
|--------|------|-----|--------------|
| **Vercel (Blog preview)** | Astro static blog, no `/blogs` base | `rayna-travel-guide-blog-*.vercel.app` | Yes, on git push |
| **Vercel (SEO Admin)** | React + Express (serverless), GitHub API backend | `rayna-travel-guide-seo-*.vercel.app` | Yes, on git push |
| **S3 (Production blog)** | Astro static blog, with `/blogs` base | TBD — needs AWS config | Manual, via `build-for-s3.sh` |

## SEO Admin — Dual Backend

The admin dashboard has two storage modes:

| Mode | When | How it works |
|------|------|-------------|
| **Filesystem** | Local dev (`npm run dev`) | Reads/writes `.md` files directly on disk |
| **GitHub API** | Deployed on Vercel | Reads/writes via GitHub Contents API → each save = a commit |

Auto-detected by presence of `GITHUB_TOKEN` env var.

## Environment Variables

### Vercel — Blog Preview
None required.

### Vercel — SEO Admin
| Var | Value | Purpose |
|-----|-------|---------|
| `GITHUB_TOKEN` | `gho_...` (gh CLI token) | GitHub API access for reading/writing content |
| `GITHUB_OWNER` | `gauravvermatechno` | Repo owner |
| `GITHUB_REPO` | `rayna-travel-guide-app` | Repo name |
| `GITHUB_BRANCH` | `main` | Branch to read/write |
| `GITHUB_CONTENT_PATH` | `blog/src/content/blog` | Path to content directory in repo |
| `ADMIN_TOKEN` | `rayna-seo-admin-2026` | Login token for the admin UI |

### Local — S3 Build
| Var | Value | Purpose |
|-----|-------|---------|
| `BUILD_MODE` | `s3` | Enables `/blogs` base path in Astro |
| `S3_BUCKET` | TBD | Target S3 bucket |
| `CF_DISTRIBUTION_ID` | TBD | CloudFront distribution for cache invalidation |

## GitHub Repo

- **Repo**: `gauravvermatechno/rayna-travel-guide-app` (private)
- **Collaborators**: `Akshith-antino-706` (write access)
- **Branch**: `main` (single branch workflow)

## Security Notes

- `GITHUB_TOKEN` is currently the `gh` CLI OAuth token (broad `repo` scope). **Replace with a fine-grained PAT** scoped to only `rayna-travel-guide-app` with Contents read/write permission.
- `ADMIN_TOKEN` is a simple bearer token. For production, consider adding proper auth (OAuth, SSO).
- The S3 deployment is manual — only you can trigger it. No one else can push to S3.

## File Map

```
rayna-travel-guide-app/
├── blog/                          # Astro blog (builds to static HTML)
│   ├── astro.config.mjs           # Dual-mode: S3 (/blogs) vs Vercel (/)
│   ├── src/content/blog/          # Markdown articles (10 cities, 909 articles)
│   └── dist/                      # Build output
├── seo-content/                   # SEO Admin dashboard
│   ├── client/                    # React + Vite frontend
│   ├── server/                    # Express API (dual storage backend)
│   │   └── lib/
│   │       ├── storage.ts         # Storage interface
│   │       ├── fs-storage.ts      # Filesystem implementation (local)
│   │       └── github-storage.ts  # GitHub API implementation (deployed)
│   ├── api/index.ts               # Vercel serverless entry
│   └── vercel.json                # Vercel deployment config
├── scripts/
│   ├── check-changes.sh           # Hourly change detection
│   └── build-for-s3.sh            # S3 production build
└── docs/
    ├── DEPLOYMENT-OVERVIEW.md     # This file
    ├── S3-DEPLOYMENT.md           # S3 pipeline details + TODOs
    ├── DESIGN.md                  # Apple design system tokens
    └── STRUCTURE.md               # Architecture documentation
```
