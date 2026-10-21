#!/usr/bin/env bash
# Re-mirror this repo to the owner's private GitHub backup (Ahmedbecett/gameverse).
# Token is read from $GH_TOKEN or /home/user/.nexora/github.env — never stored in git.
set -e
cd "$(dirname "$0")/.."
TOKEN="${GH_TOKEN:-$(sed -n 's/^GH_TOKEN=//p' /home/user/.nexora/github.env 2>/dev/null || true)}"
[ -n "$TOKEN" ] || { echo "GH_TOKEN missing (env or /home/user/.nexora/github.env)"; exit 1; }
git push --quiet "https://Ahmedbecett:${TOKEN}@github.com/Ahmedbecett/gameverse.git" master:main
echo "mirrored -> https://github.com/Ahmedbecett/gameverse (private)"
