#!/usr/bin/env bash
# Linux (Ubuntu) installer: check Node 22+, install npm packages if needed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/install-common.sh
source "${SCRIPT_DIR}/lib/install-common.sh"

SKILL_NODE_HINT="curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs"
skill_install linux
