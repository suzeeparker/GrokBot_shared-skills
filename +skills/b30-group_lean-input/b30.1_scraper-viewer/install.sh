#!/usr/bin/env bash
# Skill entry point: check and install packages, and optionally copy the skill for an AI coder.
set -euo pipefail
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib/detect-os.sh
source "${SKILL_DIR}/scripts/lib/detect-os.sh"

case "${1:-}" in
  -h|--help)
    cat <<'EOF'
  Usage: install.sh [<ai-coder>] [verify [--write]] [--detect] [-h|--help]

  Detects the OS (windows, mac or linux; override with SKILL_OS=...) and
  runs scripts/installers/<os>.sh. It checks that Node 22+ is installed and
  runs npm ci in scripts/ only if node_modules is missing. It never installs
  system software; if Node is missing it prints the install command for that OS.

  With <ai-coder>, it then copies the skill (without its bNN_ or bNN.N_ prefix) into that
  AI coder's skill folder in this project and checks the copy against its manifest:
    kiro, kiro-cli                                 .kiro/skills/
    antigravity, agy, copilot, codex, cursor, opencode, buzz   .agents/skills/
    claude, grok                                   .claude/skills/

  verify [--write]   Check the files against MANIFEST.json, or rebuild it
  --detect           Print the detected OS and exit
EOF
    exit 0 ;;
  verify) shift; exec bash "${SKILL_DIR}/scripts/lib/verify.sh" "$@" ;;
esac

OS="$(detect_skill_os)" || exit 1
if [ "${1:-}" = "--detect" ]; then echo "$OS"; exit 0; fi
if [ -n "${1:-}" ]; then
  # shellcheck source=scripts/lib/register.sh
  source "${SKILL_DIR}/scripts/lib/register.sh"
  skill_check_coder "$1"
fi
bash "${SKILL_DIR}/scripts/installers/${OS}.sh"
[ -z "${1:-}" ] || skill_register "$1"
