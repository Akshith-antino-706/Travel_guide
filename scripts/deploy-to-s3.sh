#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────
# deploy-to-s3.sh — Upload existing build to S3
#
# Usage:
#   ./scripts/deploy-to-s3.sh               # safe sync (--size-only)
#   ./scripts/deploy-to-s3.sh --full        # structural: 3-step safe deploy
#   ./scripts/deploy-to-s3.sh --full --delete  # structural + remove orphans
#   ./scripts/deploy-to-s3.sh --dry-run     # preview what would be uploaded
# ──────────────────────────────────────────────────────────

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

# ─── S3 Configuration ────────────────────────────────────
S3_BUCKET="webapp-static-files-groupit-in-prod"
S3_PREFIX="www.raynatours.com/astro/blogs"
S3_REGION="ap-southeast-1"
S3_TARGET="s3://${S3_BUCKET}/${S3_PREFIX}"
# ──────────────────────────────────────────────────────────

DIST_DIR="blog/dist/blogs"
FULL=false
DELETE=false
DRY_RUN=false

for arg in "$@"; do
  case "$arg" in
    --full)    FULL=true ;;
    --delete)  DELETE=true ;;
    --dry-run) DRY_RUN=true ;;
  esac
done

# Pre-flight checks
if [ ! -d "$DIST_DIR" ]; then
  echo "Error: $DIST_DIR not found. Run build-for-s3.sh first."
  exit 1
fi

# Check AWS CLI
if ! command -v aws &>/dev/null; then
  echo "Error: AWS CLI not installed. Install with: brew install awscli"
  exit 1
fi

PAGE_COUNT=$(find "$DIST_DIR" -name "*.html" | wc -l | tr -d ' ')
echo ""
echo "═══════════════════════════════════════════════════════"
echo "  Deploying to S3"
echo "  Source: $DIST_DIR ($PAGE_COUNT pages)"
echo "  Target: $S3_TARGET"
echo "═══════════════════════════════════════════════════════"
echo ""

DRY_FLAG=""
if [ "$DRY_RUN" = true ]; then
  DRY_FLAG="--dryrun"
  echo "  ** DRY RUN — no files will be uploaded **"
  echo ""
fi

if [ "$FULL" = true ]; then
  echo "  [1/3] Uploading new assets..."
  aws s3 sync "$DIST_DIR/_astro/" "${S3_TARGET}/_astro/" \
    --region "$S3_REGION" $DRY_FLAG

  echo "  [2/3] Uploading HTML pages..."
  aws s3 sync "$DIST_DIR/" "${S3_TARGET}/" \
    --region "$S3_REGION" --exclude "_astro/*" $DRY_FLAG

  if [ "$DELETE" = true ]; then
    echo "  [3/3] Removing orphaned files..."
    aws s3 sync "$DIST_DIR/" "${S3_TARGET}/" \
      --region "$S3_REGION" --delete $DRY_FLAG
  else
    echo "  [3/3] Skipped orphan cleanup (use --delete to enable)"
  fi
else
  echo "  Syncing changed files (--size-only)..."
  aws s3 sync "$DIST_DIR/" "${S3_TARGET}/" \
    --region "$S3_REGION" --size-only $DRY_FLAG
fi

echo ""
if [ "$DRY_RUN" = true ]; then
  echo "  Dry run complete. Re-run without --dry-run to upload."
else
  echo "  Deployed! Live at: https://www.raynatours.com/blogs"
fi
echo ""
