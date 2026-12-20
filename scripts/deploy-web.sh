#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
export XDG_CONFIG_HOME="$project_dir/.local-build-tools/firebase-user"
export NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'
"$project_dir/.local-build-tools/firebase/node_modules/.bin/firebase" deploy --only hosting --project boundary-cricket-scorer --non-interactive
