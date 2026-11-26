# Detect which OS the skill is running on: windows, mac or linux.
# Set SKILL_OS=windows|mac|linux to override. Prints the name on stdout.

detect_skill_os() {
  if [ -n "${SKILL_OS:-}" ]; then
    case "$SKILL_OS" in
      windows|mac|linux) echo "$SKILL_OS"; return 0 ;;
      *) echo "  Error: SKILL_OS must be windows, mac or linux (got '$SKILL_OS')." >&2; return 1 ;;
    esac
  fi
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) echo "windows" ;;
    Darwin)               echo "mac" ;;
    Linux)                echo "linux" ;;
    *) echo "  Error: unsupported OS '$(uname -s)'." >&2; return 1 ;;
  esac
}
