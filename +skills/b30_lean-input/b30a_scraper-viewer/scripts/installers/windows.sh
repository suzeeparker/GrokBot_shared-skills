#!/usr/bin/env bash
# Windows (Git Bash) installer: check Node 22+, install npm packages if needed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/install-common.sh
source "${SCRIPT_DIR}/lib/install-common.sh"

if ! command -v node >/dev/null 2>&1 && [ -x "/c/Program Files/nodejs/node.exe" ]; then
  export PATH="/c/Program Files/nodejs:${PATH}"
fi

SKILL_NODE_HINT="winget install OpenJS.NodeJS.LTS"
skill_install windows
