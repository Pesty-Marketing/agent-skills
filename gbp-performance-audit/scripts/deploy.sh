#!/bin/bash
# Deploy a GBP Performance Audit run to pestymarketing.com/clients/<site-slug>/gbp-analysis/
# Usage: bash deploy.sh <run> <site-slug>
#   <run> is a run name under $GBP_AUDIT_HOME/runs/ (e.g. acme-2026-12) or a path to a run dir.
# Publishing needs the reviewer's OK first (SKILL.md, review gate).
# Server + app root come from ~/.pesty-deploy.env (PESTY_DEPLOY_SERVER, PESTY_DEPLOY_APP_ROOT),
# kept out of this public repo.
set -euo pipefail
RUN="${1:?run}"; SITE="${2:?site slug}"
HOME_DIR="${GBP_AUDIT_HOME:-$HOME/Projects/Pesty/gbp-performance-audit}"
[ -d "$RUN" ] || RUN="$HOME_DIR/runs/$RUN"
[ -d "$RUN" ] || { echo "run dir not found: $RUN"; exit 1; }

ENV_FILE=~/.pesty-deploy.env
[ -f "$ENV_FILE" ] || { echo "$ENV_FILE missing - ask Andrew for the deploy target"; exit 1; }
# shellcheck disable=SC1090
source "$ENV_FILE"
: "${PESTY_DEPLOY_SERVER:?not set in $ENV_FILE}" "${PESTY_DEPLOY_APP_ROOT:?not set in $ENV_FILE}"

KEY=~/.ssh/cloudways_rsa
HOST=$PESTY_DEPLOY_SERVER
REMOTE=$PESTY_DEPLOY_APP_ROOT/clients/$SITE/gbp-analysis
URL=https://pestymarketing.com/clients/$SITE/gbp-analysis/

cd "$RUN"
[ -f index.html ] || { echo "index.html missing - run report.py first"; exit 1; }
grep -q 'noindex, nofollow' index.html || { echo "noindex missing - refusing"; exit 1; }

STAMP="deploy-$(date -u +%Y%m%dT%H%M%SZ)"
cp index.html .deploy.html
printf '\n<!-- %s -->\n' "$STAMP" >> .deploy.html
trap 'rm -f .deploy.html' EXIT

echo "→ remote dir"
ssh -i "$KEY" "$HOST" "mkdir -p $REMOTE"

echo "→ upload ($(du -h .deploy.html | cut -f1))"
scp -O -i "$KEY" .deploy.html "$HOST:$REMOTE/index.html"

echo "→ purge Varnish"
CODE=$(ssh -i "$KEY" "$HOST" \
  "curl -s -o /dev/null -w '%{http_code}' -X PURGE -H 'Host: pestymarketing.com' http://127.0.0.1/PURGEALL")
echo "   PURGEALL returned $CODE"
case "$CODE" in
  2*) ;;
  *)  echo "   PURGE FAILED - refusing to report success. The upload landed but"
      echo "   Varnish may keep serving a stale page."; exit 1;;
esac

echo "→ verify live page is this build"
sleep 3
if curl -fsSL "$URL" | grep -q "$STAMP"; then
  echo "   live page carries $STAMP"
else
  echo "   FINGERPRINT NOT FOUND at $URL - stale cache or wrong path."; exit 1
fi

echo
echo "Done → $URL"
