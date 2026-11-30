#!/usr/bin/env bash
# Skill entry point. It is the same file in every skill that has scripts/src/, and it needs only bash and Node 22+.
# The master copy is +skills/b00_publish-shared-skill/b00b_get-shared-skill/scripts/launch.sh. Edit it there and
# copy it to each skill; publishing stops if a skill's copy differs.
set -euo pipefail
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT_DIR="${SKILL_DIR}/scripts"
NODE_MIN=22

die() { echo "  Error: $*" >&2; exit 1; }

# How this skill was called, for help and error hints: launch.sh, or skillr.sh launch <skill> (skillr.sh sets it).
# Exported, so a command can print it in its own Usage: line.
export SKILL_USAGE="${SKILL_USAGE:-launch.sh}"

# A command is a scripts/src/<name>.mjs whose first lines include:  // command: <name> <args>  <description>
# (two or more spaces before the description). Other .mjs files in src/ are helpers and cannot be run.
command_line() { head -3 "$1" 2>/dev/null | grep -m1 '^// command: ' | sed 's#^// command: ##' || true; }
commands() {
  local f
  for f in "${SCRIPT_DIR}"/src/*.mjs; do [ -n "$(command_line "$f")" ] && basename "$f" .mjs; done
  return 0
}

usage() {
  local f l syn desc
  echo "  Usage: ${SKILL_USAGE} <command> [args...]"
  echo
  echo "  Commands:"
  for f in "${SCRIPT_DIR}"/src/*.mjs; do
    l="$(command_line "$f")"; [ -n "$l" ] || continue
    syn="${l%%  *}"; desc=""
    [ "$syn" = "$l" ] || { desc="${l#*  }"; desc="${desc#"${desc%%[! ]*}"}"; }   # the text after the first two spaces
    printf '    %-38s %s\n' "$syn" "$desc"
  done
  echo
  echo "  ${SKILL_USAGE} <command> --help shows the command's options."
  echo "  ${SKILL_USAGE} --install checks Node and installs the npm packages; --detect prints the OS (windows, mac or linux)."
}

detect_os() {
  if [ -n "${SKILL_OS:-}" ]; then
    case "$SKILL_OS" in windows|mac|linux) echo "$SKILL_OS"; return 0 ;; esac
    die "SKILL_OS must be windows, mac or linux (got '$SKILL_OS')."
  fi
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) echo windows ;;
    Darwin)               echo mac ;;
    Linux)                echo linux ;;
    *) die "unsupported OS '$(uname -s)'." ;;
  esac
}

node_hint() {
  case "$1" in
    windows) echo "winget install OpenJS.NodeJS.LTS" ;;
    mac)     echo "brew install node" ;;
    linux)   echo "curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs" ;;
  esac
}

ensure_node() {   # Node's usual folder is missing from PATH in some shells (Git Bash, macOS non-login shells)
  if ! command -v node >/dev/null 2>&1; then
    case "$OS" in
      windows) [ -x "/c/Program Files/nodejs/node.exe" ] && export PATH="/c/Program Files/nodejs:${PATH}" ;;
      mac)     for d in /opt/homebrew/bin /usr/local/bin; do [ -x "${d}/node" ] && { export PATH="${d}:${PATH}"; break; }; done ;;
    esac
  fi
  command -v node >/dev/null 2>&1 || die "node is not installed or not in PATH. Install Node ${NODE_MIN}+, for example: $(node_hint "$OS")"
  local major; major="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$major" -ge "$NODE_MIN" ] || echo "  WARNING: Node ${major} found; Node ${NODE_MIN}+ is required. For example: $(node_hint "$OS")" >&2
}

lock_hash() {   # SHA-256 of a file with CRLF folded to LF
  node -e 'const c=require("crypto"),f=require("fs");process.stdout.write(c.createHash("sha256").update(f.readFileSync(process.argv[1],"latin1").replace(/\r\n/g,"\n"),"latin1").digest("hex"))' "$1"
}

# Package folders, checked before every command and with --install, which also reports when they are in place:
#   scripts/node_modules  from scripts/package.json and package-lock.json (hash saved in node_modules/.lock-hash)
#   scripts/.venv         from scripts/requirements.txt (hash saved in .venv/.requirements-hash)
# Each is (re)installed only when it is missing, or when its lock file changed since the last install.
say() { if [ "$MODE" = install ]; then echo "$*"; else echo "$*" >&2; fi; }   # keep a command's stdout clean
ensure_deps() { ensure_npm; ensure_venv; }

ensure_npm() {
  if [ ! -f "${SCRIPT_DIR}/package.json" ]; then [ "$MODE" != install ] || say "  OK no npm packages"; return 0; fi
  local lock="${SCRIPT_DIR}/package-lock.json" stamp="${SCRIPT_DIR}/node_modules/.lock-hash" want="" how=""
  [ -f "$lock" ] && want="$(lock_hash "$lock")"
  if [ ! -f "${SCRIPT_DIR}/node_modules/.package-lock.json" ]; then how="installed"
  elif [ -n "$want" ] && [ "$(cat "$stamp" 2>/dev/null)" != "$want" ]; then how="re-installed (package-lock.json changed)"
  fi
  if [ -z "$how" ]; then
    [ "$MODE" != install ] || say "  OK npm packages already exist in scripts/node_modules (package-lock.json unchanged)"
    return 0
  fi
  command -v npm >/dev/null 2>&1 || die "npm is not installed or not in PATH."
  say "  OK npm packages are being ${how}. It could take a few minutes."
  (cd "${SCRIPT_DIR}" && npm ci --no-fund --no-audit --loglevel=error >/dev/null) || die "npm ci failed."
  [ -z "$want" ] || printf '%s' "$want" > "$stamp"
  say "  OK npm packages are now in scripts/node_modules"
}

python_hint() {
  case "$OS" in
    windows) echo "winget install Python.Python.3.12" ;;
    mac)     echo "brew install python" ;;
    linux)   echo "sudo apt-get install -y python3 python3-venv" ;;
  esac
}

ensure_venv() {
  local req="${SCRIPT_DIR}/requirements.txt" venv="${SCRIPT_DIR}/.venv" py want how="" c
  [ -f "$req" ] || return 0   # no requirements.txt: the skill has no Python packages
  if [ "$OS" = windows ]; then py="${venv}/Scripts/python.exe"; else py="${venv}/bin/python"; fi
  want="$(lock_hash "$req")"
  if [ ! -x "$py" ] && [ ! -f "$py" ]; then how="installed"
  elif [ "$(cat "${venv}/.requirements-hash" 2>/dev/null)" != "$want" ]; then how="re-installed (requirements.txt changed)"
  fi
  if [ -z "$how" ]; then
    [ "$MODE" != install ] || say "  OK Python packages already exist in scripts/.venv (requirements.txt unchanged)"
    return 0
  fi
  local sys=""   # the first Python 3.10+ that has venv and ssl
  for c in "py -3" python3 python; do
    $c -c 'import sys,venv,ssl; sys.exit(0 if sys.version_info>=(3,10) else 1)' >/dev/null 2>&1 && { sys="$c"; break; }
  done
  [ -n "$sys" ] || die "Python 3.10 or newer (with venv and ssl) is not installed or not in PATH. For example: $(python_hint)"
  say "  OK Python packages are being ${how}. It could take a few minutes."
  rm -rf "$venv"
  $sys -m venv "$venv" >/dev/null || die "could not create scripts/.venv (is the Python venv package installed?)."
  "$py" -m pip install -q --disable-pip-version-check -r "$req" >/dev/null || die "pip install failed."
  printf '%s' "$want" > "${venv}/.requirements-hash"
  say "  OK Python packages are now in scripts/.venv"
}

MODE=run
case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "")        usage >&2; exit 1 ;;
esac
OS="$(detect_os)" || exit 1
case "$1" in
  --detect) echo "$OS"; exit 0 ;;
  --install)
    MODE=install
    ensure_node
    echo "  OK node v$(node -p 'process.versions.node') ($(command -v node)) on ${OS}"
    ensure_deps
    exit 0 ;;
esac
cmd="$1"; shift
[ -n "$(command_line "${SCRIPT_DIR}/src/${cmd}.mjs")" ] || die "unknown command '${cmd}' (one of: $(commands | paste -sd ' ' -)). Run: ${SKILL_USAGE} --help"
ensure_node
ensure_deps
exec node "${SCRIPT_DIR}/src/${cmd}.mjs" "$@"
