#!/usr/bin/env bash
# Linux (Ubuntu) launcher: run the command with the system Node.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"

skill_run "$@"
