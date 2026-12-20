#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
export XDG_CONFIG_HOME="$project_dir/.local-build-tools/firebase-user"
node_bin="/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin"
if [[ -x "$node_bin/node" ]]; then export PATH="$node_bin:$PATH"; fi
cli="$project_dir/.local-build-tools/firebase/node_modules/.bin/firebase"
[[ -x "$cli" ]] || { echo 'The local Firebase tools are missing.'; exit 1; }
mkdir -p "$XDG_CONFIG_HOME"
cd "$project_dir"
printf '%s\n' 'Sign in using the Google account that owns Boundary Cricket Scorer.' 'Complete verification and permissions in your browser. Do not share passwords or authorisation codes in chat.'
exec "$cli" login --reauth --interactive
