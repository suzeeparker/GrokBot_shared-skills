#!/usr/bin/env bash
# Check every skill file against scripts/MANIFEST.json (any skill). Run it as: install.sh verify [--write]
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

case "${1:-}" in
  -h|--help)
    cat <<'EOF'
  Usage: install.sh verify [--write] [-h|--help]

  Compares every file in the skill (SHA-256) and the SKILL.md version with
  scripts/MANIFEST.json. Exits non-zero on any difference.

  --write    Rebuild MANIFEST.json after an intended change (bump
             the metadata version in SKILL.md first).
EOF
    exit 0 ;;
esac

command -v node >/dev/null 2>&1 || { echo "  Error: node is not installed or not in PATH." >&2; exit 1; }
exec node "${SKILL_DIR}/scripts/lib/manifest.mjs" "${SKILL_DIR}" "$@"
