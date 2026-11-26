#!/usr/bin/env bash
# macOS launcher: add the Homebrew paths (missing in non-login shells), then run the command.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"

if ! command -v node >/dev/null 2>&1; then
  for d in /opt/homebrew/bin /usr/local/bin; do
    [ -x "${d}/node" ] && export PATH="${d}:${PATH}" && break
  done
fi

skill_run "$@"
