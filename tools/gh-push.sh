#!/usr/bin/env bash
# Mirror this repo to a GitHub repository.
# Token is read from $GH_TOKEN or ~/.nexora/github.env — never stored in git.
set -e
cd "$(dirname "$0")/.."
GH_USER="${GH_USER:-Ahmedbecett}"
GH_REPO="${GH_REPO:-gameverse}"
TOKEN="${GH_TOKEN:-$(sed -n 's/^GH_TOKEN=//p' /home/user/.nexora/github.env 2>/dev/null || true)}"
[ -n "$TOKEN" ] || { echo "GH_TOKEN missing (env or ~/.nexora/github.env)"; exit 1; }
git push --quiet "https://${GH_USER}:${TOKEN}@github.com/${GH_USER}/${GH_REPO}.git" HEAD:main
echo "mirrored -> https://github.com/${GH_USER}/${GH_REPO}"
