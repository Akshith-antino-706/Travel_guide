#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────
# build-for-s3.sh — Pull latest, build for S3, package output
#
# Usage:
#   ./scripts/build-for-s3.sh              # pull + build + show deploy plan
#   ./scripts/build-for-s3.sh --skip-pull  # build only (already pulled)
#   ./scripts/build-for-s3.sh --deploy     # pull + build + upload to S3
#
# Output:
#   blog/dist/           → ready to upload to S3
#   blog-build-s3.zip    → packaged archive
# ──────────────────────────────────────────────────────────

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

# ─── S3 Configuration ────────────────────────────────────
S3_BUCKET="webapp-static-files-groupit-in-prod"
S3_PREFIX="www.raynatours.com/astro/blogs"
S3_REGION="ap-southeast-1"
S3_TARGET="s3://${S3_BUCKET}/${S3_PREFIX}"
# No CloudFront — direct S3 serving
# ──────────────────────────────────────────────────────────

SKIP_PULL=false
AUTO_DEPLOY=false
for arg in "$@"; do
  case "$arg" in
    --skip-pull) SKIP_PULL=true ;;
    --deploy)    AUTO_DEPLOY=true ;;
  esac
done

echo ""
echo "═══════════════════════════════════════════════════════"
echo "  Rayna Blog — S3 Production Build"
echo "  Target: $S3_TARGET"
echo "═══════════════════════════════════════════════════════"
echo ""

# ─── Step 1: Record pre-pull state ───────────────────────
PRE_PULL_SHA=$(git rev-parse HEAD)

if [ "$SKIP_PULL" = false ]; then
  echo "[1/5] Pulling latest from origin/main..."
  git pull origin main --quiet
  echo ""
fi

POST_PULL_SHA=$(git rev-parse HEAD)

# ─── Step 2: Detect change type ──────────────────────────
echo "[2/5] Analyzing changes..."

CHANGED_FILES=""
if [ "$PRE_PULL_SHA" != "$POST_PULL_SHA" ]; then
  CHANGED_FILES=$(git diff --name-only "$PRE_PULL_SHA" "$POST_PULL_SHA" || true)
fi

# Classify the changes
CONTENT_CHANGES=$(echo "$CHANGED_FILES" | grep "^blog/src/content/" | wc -l | tr -d ' ')
CSS_CHANGES=$(echo "$CHANGED_FILES" | grep -E "\.(css|scss)$" | wc -l | tr -d ' ')
LAYOUT_CHANGES=$(echo "$CHANGED_FILES" | grep -E "blog/src/(layouts|components)/" | wc -l | tr -d ' ')
CONFIG_CHANGES=$(echo "$CHANGED_FILES" | grep -E "(astro\.config|tailwind\.config|global\.css)" | wc -l | tr -d ' ')
TOTAL_CHANGES=$(echo "$CHANGED_FILES" | grep -c '.' || true)

if [ "$TOTAL_CHANGES" -eq 0 ]; then
  CHANGE_TYPE="none"
  echo "  No changes since last build."
elif [ "$CSS_CHANGES" -gt 0 ] || [ "$LAYOUT_CHANGES" -gt 0 ] || [ "$CONFIG_CHANGES" -gt 0 ]; then
  CHANGE_TYPE="structural"
  echo "  STRUCTURAL changes detected (CSS/layout/config)"
  echo "  This means ALL pages will have new asset references."
  echo "  Full S3 sync required."
else
  CHANGE_TYPE="content-only"
  echo "  Content-only changes ($CONTENT_CHANGES article files)"
  echo "  CSS/JS hashes will stay the same."
  echo "  Only changed HTML pages need uploading."
fi

# Show affected cities for content changes
if [ "$CONTENT_CHANGES" -gt 0 ]; then
  echo ""
  echo "  Affected cities:"
  echo "$CHANGED_FILES" | grep "^blog/src/content/blog/" | sed 's|blog/src/content/blog/||' | cut -d'/' -f1 | sort -u | while read -r city; do
    count=$(echo "$CHANGED_FILES" | grep "blog/src/content/blog/$city/" | wc -l | tr -d ' ')
    echo "    $city ($count articles)"
  done
fi
echo ""

# ─── Step 3: Build ───────────────────────────────────────
LAST_COMMIT=$(git log -1 --oneline)
echo "[3/5] Building from: $LAST_COMMIT"
echo "  BUILD_MODE=s3 | site: https://www.raynatours.com | base: /blogs"
cd blog
BUILD_MODE=s3 npm run build 2>&1 | tail -3
cd ..
echo ""

# ─── Step 4: Package ─────────────────────────────────────
echo "[4/5] Packaging build..."
cd blog/dist
zip -r -q ../../blog-build-s3.zip .
cd ../..

PAGE_COUNT=$(find blog/dist -name "*.html" | wc -l | tr -d ' ')
ASSET_COUNT=$(find blog/dist -path "*/_astro/*" | wc -l | tr -d ' ')
SIZE=$(du -sh blog-build-s3.zip | cut -f1)

echo "  $PAGE_COUNT pages, $ASSET_COUNT assets, archive: $SIZE"
echo ""

# ─── Step 5: Deploy ──────────────────────────────────────
echo "[5/5] Deploy"
echo ""

if [ "$CHANGE_TYPE" = "none" ]; then
  echo "  No changes to deploy."
  echo ""
  exit 0
fi

deploy_structural() {
  echo "  Step 1/3: Uploading new assets first..."
  aws s3 sync blog/dist/blogs/_astro/ "${S3_TARGET}/_astro/" \
    --region "$S3_REGION" --quiet
  echo "  Done."

  echo "  Step 2/3: Uploading HTML pages..."
  aws s3 sync blog/dist/blogs/ "${S3_TARGET}/" \
    --region "$S3_REGION" --exclude "_astro/*" --quiet
  echo "  Done."

  echo "  Step 3/3: Cleaning up old assets..."
  aws s3 sync blog/dist/blogs/ "${S3_TARGET}/" \
    --region "$S3_REGION" --delete --quiet
  echo "  Done."

  echo ""
  echo "  All $PAGE_COUNT pages deployed to S3."
}

deploy_content_only() {
  echo "  Syncing changed pages (--size-only)..."
  aws s3 sync blog/dist/blogs/ "${S3_TARGET}/" \
    --region "$S3_REGION" --size-only --quiet
  echo "  Done."
}

if [ "$AUTO_DEPLOY" = true ]; then
  echo "  Deploying to: $S3_TARGET"
  echo ""

  if [ "$CHANGE_TYPE" = "structural" ]; then
    deploy_structural
  else
    deploy_content_only
  fi

  echo ""
  echo "═══════════════════════════════════════════════════════"
  echo "  Deployed! Live at: https://www.raynatours.com/blogs"
  echo "═══════════════════════════════════════════════════════"
  echo ""
else
  # Print commands for manual execution
  if [ "$CHANGE_TYPE" = "structural" ]; then
    echo "  STRUCTURAL CHANGE — run these commands in order:"
    echo ""
    echo "  # Step 1: Upload new assets FIRST"
    echo "  aws s3 sync blog/dist/blogs/_astro/ \\"
    echo "    ${S3_TARGET}/_astro/ \\"
    echo "    --region $S3_REGION"
    echo ""
    echo "  # Step 2: Upload HTML pages"
    echo "  aws s3 sync blog/dist/blogs/ \\"
    echo "    ${S3_TARGET}/ \\"
    echo "    --region $S3_REGION --exclude '_astro/*'"
    echo ""
    echo "  # Step 3: Clean up old assets"
    echo "  aws s3 sync blog/dist/blogs/ \\"
    echo "    ${S3_TARGET}/ \\"
    echo "    --region $S3_REGION --delete"
  else
    echo "  CONTENT-ONLY — run this command:"
    echo ""
    echo "  aws s3 sync blog/dist/blogs/ \\"
    echo "    ${S3_TARGET}/ \\"
    echo "    --region $S3_REGION --size-only"
  fi

  echo ""
  echo "  Or re-run with --deploy flag to auto-upload:"
  echo "  ./scripts/build-for-s3.sh --deploy"
  echo ""
  echo "═══════════════════════════════════════════════════════"
  echo "  Build ready at blog/dist/"
  echo "  Live URL: https://www.raynatours.com/blogs"
  echo "═══════════════════════════════════════════════════════"
  echo ""
fi
