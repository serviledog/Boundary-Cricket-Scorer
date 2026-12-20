#!/usr/bin/env bash
# Run only after the owner approves enabling complimentary verified accounts.
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
export XDG_CONFIG_HOME="$project_dir/.local-build-tools/firebase-user"
export PATH="/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
export NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'
cli="$project_dir/.local-build-tools/firebase/node_modules/.bin/firebase"
"$cli" deploy --only database --project boundary-cricket-live-us --non-interactive
"$cli" database:set /accessPolicy/trialEnabled --data true --instance boundary-cricket-live-us-default-rtdb --project boundary-cricket-live-us --force --non-interactive
