# S3 Deployment Pipeline

> **Status: READY** — S3 bucket/path configured, AWS credentials pending.
>
> **S3 target**: `s3://webapp-static-files-groupit-in-prod/www.raynatours.com/astro/blogs/`
> **Region**: `ap-southeast-1` (Singapore)
> **Live URL**: `https://www.raynatours.com/blogs`
> **Cron**: Hourly change detection active (every hour at :00)

## Architecture

```
Team edits articles              You (local machine)              S3 + CloudFront
via SEO Admin (Vercel)                                            (production blog)
       │                                │                               │
  Edit → Save                           │                               │
       │                                │                               │
  GitHub API commit ──→ GitHub repo     │                               │
       │                    │           │                               │
       │               Hourly cron ──→ check-changes.sh                │
       │               (or manual)     "3 new commits,                 │
       │                                5 articles changed"            │
       │                                │                               │
       │                           You decide to deploy                │
       │                                │                               │
       │                           build-for-s3.sh                     │
       │                           - detects change type               │
       │                           - builds with /blogs base           │
       │                           - prints safe deploy plan           │
       │                                │                               │
       │                           You run the deploy commands         │
       │                           (copy-paste from plan) ────→  S3 bucket
       │                                                          /blogs/...
```

## Smart Deploy Strategy

The build script auto-detects the type of change and recommends the right deploy approach.

### Content-Only Changes (most common — team edits via admin)

When only `.md` files changed:
- CSS/JS hashes stay identical (Astro only re-hashes when source changes)
- Only the affected HTML pages are different
- Safe to sync directly — no risk of broken references

```bash
aws s3 sync blog/dist/ s3://$S3_BUCKET/ --size-only
# Then invalidate only the specific changed paths
aws cloudfront create-invalidation \
  --distribution-id $CF_DISTRIBUTION_ID \
  --paths '/blogs/dubai/best-restaurants' '/blogs/singapore/top-attractions'
```

### Structural Changes (CSS, layouts, components, config)

When CSS/layout/config files changed:
- Astro generates NEW hashed asset filenames (e.g. `index-Abc123.css` → `index-Xyz789.css`)
- ALL 928 HTML pages now reference the new filenames
- **Danger**: if you upload HTML before the new CSS exists on S3, pages break

**Safe 3-step deploy order:**

```
Step 1: Upload new assets FIRST
        New CSS/JS files land on S3 — old ones still there too
        ↓
Step 2: Upload HTML pages
        HTML now references new assets — which already exist from Step 1
        Old HTML referenced old assets — which also still exist. Safe.
        ↓
Step 3: Delete orphaned old assets
        Old CSS/JS removed — but no HTML references them anymore
        ↓
Step 4: Invalidate CloudFront
        Full wildcard invalidation since everything changed
```

```bash
# Step 1: Assets first
aws s3 sync blog/dist/blogs/_astro/ s3://$S3_BUCKET/blogs/_astro/

# Step 2: HTML pages
aws s3 sync blog/dist/ s3://$S3_BUCKET/ --exclude '_astro/*'

# Step 3: Clean up old assets
aws s3 sync blog/dist/ s3://$S3_BUCKET/ --delete

# Step 4: Invalidate all
aws cloudfront create-invalidation \
  --distribution-id $CF_DISTRIBUTION_ID --paths '/*'
```

## Edge Cases

### Deleted articles
- If an article `.md` file is removed from the repo, the HTML page no longer exists in `dist/`
- `--delete` flag on `s3 sync` removes it from S3
- **SEO impact**: Any backlinks or Google-indexed URLs will 404
- **TODO**: Consider adding S3 redirect rules or a 404 page for deleted content

### Renamed slugs
- Old URL disappears, new URL appears
- Same SEO impact as deletion for the old URL
- **TODO**: When renaming, add an S3 redirect from old → new path

### Simultaneous edits
- Two team members save articles at the same time → two rapid GitHub commits
- `check-changes.sh` will show both commits
- No conflict risk — each article is a separate file
- Just wait until edits settle, then build once

### Partial upload failure
- If `aws s3 sync` fails midway (network issue, timeout):
  - Content-only: re-run the same command, it resumes from where it stopped
  - Structural: if Step 1 completed but Step 2 failed, old HTML still works (references old assets which still exist). Re-run Step 2.
- `s3 sync` is idempotent — safe to retry

### CloudFront stale cache
- After S3 sync, CloudFront may serve old versions for up to 24h (default TTL)
- Always run `create-invalidation` after deploy
- Content-only changes: invalidate specific paths (free for first 1000/month)
- Structural changes: invalidate `/*` (counts as 1 invalidation)

### Build-time race condition
- If someone saves an article via admin WHILE your build is running:
  - The commit lands on GitHub but your local doesn't have it yet
  - Not a problem — you'll catch it on the next `check-changes.sh` run
  - The build uses whatever was pulled at the start

### Large batch of changes
- If 100+ articles were edited (e.g. bulk SEO update), the build is the same
  (Astro always builds all 928 pages). Only the S3 sync is slower due to more
  changed HTML files. Still safe with the same strategy.

## What's Built

### 1. Dual-mode Astro config (`blog/astro.config.mjs`)
- `BUILD_MODE=s3` → builds with `/blogs` base path + production site URL
- Default (no env var) → builds without base path for Vercel preview

### 2. Change detection (`scripts/check-changes.sh`)
- Fetches origin, compares with local
- Shows commit list, changed files, affected cities
- Sends macOS notification
- Logs to `scripts/change-log.txt`
- Does NOT auto-merge or auto-build

### 3. Smart build script (`scripts/build-for-s3.sh`)
- Pulls latest from GitHub
- **Detects change type**: content-only vs structural
- Builds Astro with `BUILD_MODE=s3`
- Packages output into `blog-build-s3.zip`
- **Prints the correct deploy plan** based on change type

## TODO — Configuration Needed

### AWS Setup
- [x] S3 bucket name: `webapp-static-files-groupit-in-prod`
- [x] S3 path prefix: `www.raynatours.com/astro/blogs`
- [x] S3 bucket region: `ap-southeast-1`
- [x] No CloudFront — direct S3 serving
- [x] Site URL in astro.config.mjs: `https://www.raynatours.com`
- [x] Hourly cron active
- [ ] AWS CLI credentials (`aws configure` or login code from Gaurav)

### SEO Safety
- [ ] Configure S3 custom 404 page for deleted/moved content
- [ ] Set up redirect rules for any renamed slugs
- [ ] Consider a `_redirects` or routing rule file for moved content

### Cron Setup (hourly change detection)
```bash
crontab -e
# Add this line:
0 * * * * /full/path/to/scripts/check-changes.sh >> /full/path/to/scripts/cron-output.log 2>&1
```

### Environment Variables
```bash
# Add to your shell profile (.zshrc):
export S3_BUCKET="your-bucket-name"
export CF_DISTRIBUTION_ID="your-cloudfront-id"
```

## Commands Quick Reference

```bash
# Check for new changes (manual or cron)
./scripts/check-changes.sh

# Pull + build for S3 (shows deploy plan)
./scripts/build-for-s3.sh

# Build only (already pulled)
./scripts/build-for-s3.sh --skip-pull

# Deploy commands are printed by build-for-s3.sh
# based on whether it's content-only or structural change
```

## Files

| File | Purpose |
|------|---------|
| `scripts/check-changes.sh` | Hourly change detection + notification |
| `scripts/build-for-s3.sh` | Pull + build + smart deploy plan |
| `scripts/change-log.txt` | Auto-generated log of detected changes |
| `blog/astro.config.mjs` | Dual-mode config (S3 vs Vercel) |
| `docs/S3-DEPLOYMENT.md` | This file |
| `docs/DEPLOYMENT-OVERVIEW.md` | Full architecture overview |
