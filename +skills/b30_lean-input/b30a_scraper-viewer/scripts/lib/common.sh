# Shared helpers for the skill's launchers (any skill).
# The caller must set SCRIPT_DIR to the scripts/ folder before sourcing.
# Commands are Node modules in src/<command>.mjs. If node_modules is missing,
# npm ci installs the versions pinned in package-lock.json.

skill_die() {
  echo "  Error: $*" >&2
  exit 1
}

SKILL_NODE_MIN_MAJOR=22

skill_ensure_tools() {
  command -v node >/dev/null 2>&1 || skill_die "node is not installed or not in PATH."
  local major
  major="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$major" -lt "$SKILL_NODE_MIN_MAJOR" ]; then
    echo "  WARNING: Node ${major} found; Node ${SKILL_NODE_MIN_MAJOR}+ is required. Run install.sh for the install command." >&2
  fi
}

skill_lock_hash() {   # SHA-256 of a file with CRLF folded to LF
  node -e 'const c=require("crypto"),f=require("fs");process.stdout.write(c.createHash("sha256").update(f.readFileSync(process.argv[1],"latin1").replace(/\r\n/g,"\n"),"latin1").digest("hex"))' "$1"
}

# Runs npm ci when node_modules is missing or incomplete, or when package-lock.json changed
# since the last install. The hash of package-lock.json is saved in node_modules/.lock-hash.
skill_ensure_deps() {
  [ -f "${SCRIPT_DIR}/package.json" ] || return 0   # no package.json: the skill has no npm dependencies
  local lock="${SCRIPT_DIR}/package-lock.json" stamp="${SCRIPT_DIR}/node_modules/.lock-hash" want="" why=""
  [ -f "$lock" ] && want="$(skill_lock_hash "$lock")"
  if [ ! -f "${SCRIPT_DIR}/node_modules/.package-lock.json" ]; then why="missing"
  elif [ -n "$want" ] && [ "$(cat "$stamp" 2>/dev/null)" != "$want" ]; then why="out of date"
  fi
  if [ -n "$why" ]; then
    command -v npm >/dev/null 2>&1 || skill_die "npm is not installed or not in PATH."
    echo "  Installing npm dependencies in ${SCRIPT_DIR} (node_modules ${why}) ..." >&2
    (cd "${SCRIPT_DIR}" && npm ci --no-fund --no-audit) || skill_die "npm ci failed."
    [ -z "$want" ] || printf '%s' "$want" > "$stamp"
  fi
}

# skill_run <command> [args...]  runs src/<command>.mjs
skill_run() {
  local cmd="${1:-}"
  [ -n "$cmd" ] || skill_die "command is required."
  shift
  [ -f "${SCRIPT_DIR}/src/${cmd}.mjs" ] || skill_die "unknown command '${cmd}'."
  skill_ensure_tools
  skill_ensure_deps
  exec node "${SCRIPT_DIR}/src/${cmd}.mjs" "$@"
}
