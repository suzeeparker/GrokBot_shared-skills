# Shared by scripts/installers/<os>.sh.
# The caller must set SCRIPT_DIR (the scripts/ folder) and SKILL_NODE_HINT (an install command).
# Checks OS-level programs only and installs npm packages (npm ci) when node_modules is missing.
# It never installs system software. Python is not used here, so no .venv is made.

# shellcheck source=common.sh
source "${SCRIPT_DIR}/lib/common.sh"

skill_install() {
  local os="$1" major
  echo "  Installing $(basename "$(dirname "${SCRIPT_DIR}")") for: ${os}"

  if ! command -v node >/dev/null 2>&1; then
    echo "  WARNING: node is not installed or not in PATH. Install Node ${SKILL_NODE_MIN_MAJOR}+, for example: ${SKILL_NODE_HINT}" >&2
    echo "  Skipped npm packages. Run install.sh again after installing Node." >&2
    exit 1
  fi
  major="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$major" -lt "$SKILL_NODE_MIN_MAJOR" ]; then
    echo "  WARNING: Node ${major} found; Node ${SKILL_NODE_MIN_MAJOR}+ is required. For example: ${SKILL_NODE_HINT}" >&2
  else
    echo "  OK node v$(node -p 'process.versions.node') ($(command -v node))"
  fi

  skill_ensure_deps
  if [ -f "${SCRIPT_DIR}/package.json" ]; then echo "  OK npm dependencies in scripts/node_modules"; else echo "  OK no npm dependencies"; fi
}
