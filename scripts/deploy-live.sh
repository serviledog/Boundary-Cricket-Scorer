#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
export XDG_CONFIG_HOME="$project_dir/.local-build-tools/firebase-user"
node_bin="/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin"
if [[ -x "$node_bin/node" ]]; then export PATH="$node_bin:$PATH"; fi
export NODE_OPTIONS='--dns-result-order=ipv4first --no-network-family-autoselection'
cli="$project_dir/.local-build-tools/firebase/node_modules/.bin/firebase"
"$cli" deploy --only database --project boundary-cricket-live-us --non-interactive
"$cli" deploy --only hosting --project boundary-cricket-scorer --non-interactive
# Only the supplied Iowa scorer flag is changed; existing match data is untouched.
"$cli" database:set /approvedScorers/w3dtmNrveISvArI9C6wyQzA7Sl63 --data true --instance boundary-cricket-live-us-default-rtdb --project boundary-cricket-live-us --force --non-interactive
printf '%s\n' 'Deployment complete: https://boundary-cricket-scorer.web.app/'
