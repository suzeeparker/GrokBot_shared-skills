#!/usr/bin/env bash
# macOS installer: check Node 22+, install npm packages if needed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/install-common.sh
source "${SCRIPT_DIR}/lib/install-common.sh"

if ! command -v node >/dev/null 2>&1; then
  for d in /opt/homebrew/bin /usr/local/bin; do
    [ -x "${d}/node" ] && export PATH="${d}:${PATH}" && break
  done
fi

SKILL_NODE_HINT="brew install node"
skill_install mac
