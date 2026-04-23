#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────
# check-changes.sh — Detect pending content changes from GitHub
#
# Run manually or via cron (e.g. every hour):
#   crontab -e → 0 * * * * /path/to/scripts/check-changes.sh
#
# What it does:
#   1. Fetches latest from origin (no merge)
#   2. Compares local main with origin/main
#   3. If blog content changed → prints a summary + macOS notification
#   4. Does NOT auto-build or auto-deploy
# ──────────────────────────────────────────────────────────

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONTENT_PATH="blog/src/content/blog"
LOG_FILE="$REPO_ROOT/scripts/change-log.txt"

cd "$REPO_ROOT"

# Fetch latest (no merge)
git fetch origin main --quiet 2>/dev/null

# Check if there are new commits
LOCAL_SHA=$(git rev-parse main)
REMOTE_SHA=$(git rev-parse origin/main)

if [ "$LOCAL_SHA" = "$REMOTE_SHA" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M')] No new changes."
  exit 0
fi

# Count commits ahead
COMMIT_COUNT=$(git rev-list main..origin/main --count)
echo ""
echo "═══════════════════════════════════════════════════════"
echo "  📝 $COMMIT_COUNT new commit(s) detected on origin/main"
echo "═══════════════════════════════════════════════════════"
echo ""

# Show commit summaries
echo "Commits:"
git log main..origin/main --oneline --format="  %h  %s  (%ar by %an)"
echo ""

# Show changed content files
CHANGED_CONTENT=$(git diff main..origin/main --name-only -- "$CONTENT_PATH" 2>/dev/null || true)

if [ -z "$CHANGED_CONTENT" ]; then
  echo "No blog content changes (only code/config changed)."
else
  CHANGED_COUNT=$(echo "$CHANGED_CONTENT" | wc -l | tr -d ' ')
  echo "Blog content changes ($CHANGED_COUNT files):"
  echo "$CHANGED_CONTENT" | while read -r file; do
    # Extract city/article from path
    relative="${file#$CONTENT_PATH/}"
    echo "  ✏️  $relative"
  done
  echo ""

  # Group by city
  echo "Cities affected:"
  echo "$CHANGED_CONTENT" | sed "s|$CONTENT_PATH/||" | cut -d'/' -f1 | sort -u | while read -r city; do
    count=$(echo "$CHANGED_CONTENT" | grep "/$city/" | wc -l | tr -d ' ')
    echo "  📍 $city ($count articles)"
  done
fi

echo ""
echo "To apply these changes:"
echo "  git pull origin main"
echo "  BUILD_MODE=s3 npm run build    # in blog/"
echo "  # then upload blog/dist/ to S3"
echo ""

# Log it
echo "[$(date '+%Y-%m-%d %H:%M')] $COMMIT_COUNT commits, content files: ${CHANGED_COUNT:-0}" >> "$LOG_FILE"

# macOS notification (if running on macOS)
if command -v osascript &>/dev/null; then
  osascript -e "display notification \"$COMMIT_COUNT new commit(s) with ${CHANGED_COUNT:-0} content changes\" with title \"Rayna Blog Updates\" subtitle \"Run git pull to sync\""
fi
