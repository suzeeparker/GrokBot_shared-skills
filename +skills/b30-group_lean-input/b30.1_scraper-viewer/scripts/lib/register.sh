# Shared by install.sh (any skill). Copies the skill into an AI coder's project skill folder.
# The caller must set SKILL_DIR (the master folder, e.g. +skills/b21_stocks-viewer).
# The copy is named after the master folder without its bNN_ or bNN.N_ prefix, e.g. stocks-viewer.
# Copies go only into the project (the git clone root), never into a home folder.

# AI coder -> project skill folder. Add new AI coders here.
skill_coder_dir() {
  case "$1" in
    kiro|kiro-cli)                                 echo ".kiro/skills" ;;
    antigravity|agy|copilot|codex|cursor|opencode|buzz) echo ".agents/skills" ;;
    claude|grok)                                   echo ".claude/skills" ;;
    *) return 1 ;;
  esac
}

skill_check_coder() {
  skill_coder_dir "$1" >/dev/null || {
    echo "  Error: unknown AI coder '$1' (kiro, kiro-cli, antigravity, agy, copilot, codex, cursor, opencode, buzz, claude, grok)." >&2
    exit 1
  }
}

skill_register() {
  local coder="$1" sub root name dest
  skill_check_coder "$coder"
  sub="$(skill_coder_dir "$coder")"
  root="$(git -C "$SKILL_DIR" rev-parse --show-toplevel 2>/dev/null)" || {
    echo "  Error: ${SKILL_DIR} is not inside a git clone." >&2; exit 1; }
  name="$(basename "$SKILL_DIR")"
  name="${name#b[0-9][0-9].[0-9]_}"   # a member of a group: b10.3_youtube-key -> youtube-key
  name="${name#b[0-9][0-9]_}"         # a single skill: b21_stocks-viewer -> stocks-viewer
  dest="${root}/${sub}/${name}"

  local out d
  out="$(bash "${SKILL_DIR}/scripts/lib/verify.sh" 2>&1)" || {
    echo "$out" >&2
    echo "  Error: the master does not match its manifest; not copying." >&2
    echo "  To update the manifest, run: install.sh verify --write" >&2
    exit 1; }

  # Keep the copy's node_modules when it was installed from the same package-lock.json as the master.
  local keep=0 m="${SKILL_DIR}/scripts/node_modules/.lock-hash" c="${dest}/scripts/node_modules/.lock-hash"
  if [ -f "$m" ] && [ -f "$c" ] && cmp -s "$m" "$c"; then keep=1; fi
  local e s
  shopt -s dotglob
  if [ -e "$dest" ]; then
    grep -q "^name: ${name}\$" "${dest}/SKILL.md" 2>/dev/null || {
      echo "  Error: ${sub}/${name} exists and is not a copy of ${name}; not overwriting." >&2; exit 1; }
    if [ "$keep" = 1 ]; then   # empty the copy in place, leaving scripts/node_modules
      for e in "${dest}"/*; do
        if [ "$(basename "$e")" = scripts ]; then
          for s in "$e"/*; do [ "$(basename "$s")" = node_modules ] || rm -rf "$s"; done
        else rm -rf "$e"; fi
      done
    else rm -rf "$dest"; fi
  fi
  mkdir -p "${dest}/scripts"
  # node_modules is copied so the copy runs at once; it stays gitignored, so a fresh clone runs npm ci on first use.
  # cp (not tar): tar's "./" entry becomes an undeletable folder named "." on exFAT drives.
  if [ "$keep" = 1 ]; then
    echo "  node_modules is unchanged (same package-lock.json); not copied."
    for e in "${SKILL_DIR}"/*; do
      if [ "$(basename "$e")" = scripts ]; then
        for s in "$e"/*; do [ "$(basename "$s")" = node_modules ] || cp -R "$s" "${dest}/scripts/"; done
      else
        cp -R "$e" "$dest/"
      fi
    done
  else
    for d in node_modules .venv; do
      [ -d "${SKILL_DIR}/scripts/${d}" ] && echo "  Copying ${d} folder. It could take a while."
    done
    cp -R "${SKILL_DIR}/." "$dest"
  fi
  shopt -u dotglob
  rm -f "${dest}/scripts/.env" "${dest}/publish.sh" "${dest}/publish.txt"
  echo "  Copied to ${sub}/${name} for ${coder}"
  bash "${dest}/scripts/lib/verify.sh" || {
    echo "  To update the manifest, run: install.sh verify --write" >&2
    exit 1; }
}
