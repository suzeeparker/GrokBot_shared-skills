#!/usr/bin/env bash
# Skill entry point: detect the OS and run a skill script through scripts/launchers/<os>.sh.
set -euo pipefail
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib/detect-os.sh
source "${SKILL_DIR}/scripts/lib/detect-os.sh"

case "${1:-}" in
  -h|--help|"")
    cat <<'EOF'
  Usage: launch.sh <command> [args...]
         launch.sh --detect

  Commands:
    fetch-quotes <range> [tickers]   Quotes and series (1D, 1W, 1M, 6M, 1Y)
    health                           Check the Yahoo feed

  Args are passed through (--json, --tickers A,B, -h).
  --detect prints the detected OS (windows, mac or linux; override with SKILL_OS=...).
EOF
    [ -z "${1:-}" ] && exit 1
    exit 0 ;;
esac

OS="$(detect_skill_os)" || exit 1
if [ "$1" = "--detect" ]; then echo "$OS"; exit 0; fi
case "$1" in
  fetch-quotes|health) ;;
  *) echo "  Error: unknown command '$1' (one of: fetch-quotes health)." >&2; exit 1 ;;
esac
exec bash "${SKILL_DIR}/scripts/launchers/${OS}.sh" "$@"
