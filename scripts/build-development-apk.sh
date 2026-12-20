#!/usr/bin/env bash
set -euo pipefail
export BOUNDARY_DEVELOPMENT=1
export EXPO_PUBLIC_BOUNDARY_DEVELOPMENT=1
exec bash "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/build-apk.sh"
