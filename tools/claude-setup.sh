#!/usr/bin/env bash
# Runs at the start of every Claude Code session (hook in .claude/settings.json) and is safe to run by hand.
# Installs npm dependencies only when package files changed, and makes npm ride out registry 429/5xx by retrying.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || [ "${1:-}" = "--force" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/..}" || exit 0
npm config set fetch-retries 6 >/dev/null 2>&1
npm config set fetch-retry-mintimeout 15000 >/dev/null 2>&1
npm config set fetch-retry-maxtimeout 120000 >/dev/null 2>&1
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 PUPPETEER_SKIP_DOWNLOAD=1   # use the preinstalled Chrome ($CHROME_PATH)
install() {  # $1 = folder with package.json
  [ -f "$1/package.json" ] || return 0
  local stamp="$1/node_modules/.deps.sha256"
  if ! (cd "$1" && sha256sum --check --status node_modules/.deps.sha256 2>/dev/null); then
    rm -f "$stamp"
    if [ -f "$1/package-lock.json" ]; then cmd="npm ci"; else cmd="npm install"; fi
    for i in 1 2 3; do
      (cd "$1" && $cmd --no-audit --no-fund --loglevel=error) && break
      echo "npm failed in $1 (try $i), waiting before retry…"; sleep $((i * 20))
    done
    (cd "$1" && sha256sum package.json package-lock.json 2>/dev/null > node_modules/.deps.sha256) || true
  fi
}
install . ; install worker
exit 0
