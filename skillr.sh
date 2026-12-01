#!/usr/bin/env bash
# skillr.sh: get, install, verify, publish and launch the skills in this repo's +skills folder.
# Usage and examples: skillr.sh --help
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILLS="${ROOT}/+skills"
echo ""
usage() { cat <<'EOF'
  Usage: skillr.sh <command> <skill> [args...]

  list                                    list the skills in the shared repo on GitHub
  get     <skill> <where> [--force]       install the skill from the shared repo on GitHub
  install <skill> <where> [--force]       install the skill from this repo's +skills folder
  verify  <skill> [--write]               check the skill against scripts/MANIFEST.json, or rebuild it
  publish <skill> [--write] [--shared <path>]   copy the skill into the shared repo clone (dry run without --write)
  launch  <skill> <command> [args...]     run the skill's launch.sh <command>

  <skill>  its prefix (b21, b10d), folder name (b21_stocks-viewer) or name (stocks-viewer, "stocks viewer"),
           optionally after its group folder (b10_youtube-sponsor-scout/b10d or b10/youtube-key)
  <where>  a skills folder, or an AI coder name for its folder in this project:
           kiro (.kiro/skills), agy, copilot, codex, cursor, opencode, buzz (.agents/skills), claude, grok (.claude/skills)

  Examples:
    skillr.sh install b21 kiro
    skillr.sh launch stocks-viewer health
    skillr.sh verify b10/b10d --write
    skillr.sh publish b21 --write
    skillr.sh get "save session" /workspace/skills
EOF
}
die() { echo "  Error: $*" >&2; exit 1; }
lower() { printf '%s' "$1" | tr 'A-Z' 'a-z'; }
norm() { lower "$1" | tr '_ ' '--'; }   # spaces, hyphens and underscores count as the same

matches_ref() {   # matches_ref <folder> <ref>: a prefix, a folder name or a name
  local f="$1" r; r="$(lower "$2")"
  if [[ "$r" =~ ^b[0-9]{2}[a-z]?$ ]]; then   [ "$(lower "${f%%_*}")" = "$r" ]
  elif [[ "$r" =~ ^b[0-9]{2}[a-z]?_ ]]; then [ "$(lower "$f")" = "$r" ]
  else                                       [ "$(norm "${f#*_}")" = "$(norm "$2")" ]
  fi
}

# find_skill <ref>: prints the skill's folder. A skill is a folder in +skills/ with a SKILL.md (b##_<name>/, or b##[a-z]_<name>/
# in the flat shared repo), or a member +skills/b##_<group>/b##[a-z]_<name>/ of a group folder (a b##_ folder with no SKILL.md).
# Backups (_v<digit>) are ignored.
find_skill() {
  local ref="$1" gref="" g m found=() empty=()
  if [ -d "$ref" ]; then ref="$(cd "$ref" && pwd)"; fi   # a path to the folder: make it relative to +skills
  ref="${ref#"$SKILLS"/}"; ref="${ref#./}"; ref="${ref#+skills/}"; ref="${ref#/}"; ref="${ref%/}"
  case "$ref" in */*) gref="${ref%%/*}"; ref="${ref#*/}" ;; esac
  for g in "$SKILLS"/b[0-9][0-9]_*/ "$SKILLS"/b[0-9][0-9][a-z]_*/; do
    g="${g%/}"
    [ -d "$g" ] || continue
    case "$g" in *_v[0-9]*) continue ;; esac
    if [ -f "$g/SKILL.md" ]; then
      [ -z "$gref" ] && matches_ref "$(basename "$g")" "$ref" && found+=("$g")
      continue
    fi
    [ -z "$gref" ] || matches_ref "$(basename "$g")" "$gref" || continue
    for m in "$g"/b[0-9][0-9][a-z]_*/; do
      m="${m%/}"
      [ -d "$m" ] || continue
      case "$m" in *_v[0-9]*) continue ;; esac
      matches_ref "$(basename "$m")" "$ref" || continue
      if [ -f "$m/SKILL.md" ]; then found+=("$m"); else empty+=("$m"); fi
    done
  done
  if [ "${#found[@]}" -eq 0 ] && [ "${#empty[@]}" -gt 0 ]; then
    die "${empty[0]#"${SKILLS}/"} has no SKILL.md, so it is not a skill yet."
  fi
  if [ "${#found[@]}" -eq 0 ] && [ -z "$gref" ]; then   # a group folder is not a skill: list its members
    for g in "$SKILLS"/b[0-9][0-9]_*/; do
      g="${g%/}"
      case "$g" in *_v[0-9]*) continue ;; esac
      [ ! -f "$g/SKILL.md" ] && matches_ref "$(basename "$g")" "$ref" || continue
      echo "  Error: \"$1\" is the group folder $(basename "$g"), not a skill. Give one of its members:" >&2
      for m in "$g"/b[0-9][0-9][a-z]_*/; do m="${m%/}"; case "$m" in *_v[0-9]*) ;; *) echo "    $(basename "$m")" >&2 ;; esac; done
      exit 1
    done
  fi
  [ "${#found[@]}" -gt 0 ] || die "no skill in +skills matches \"$1\". Give its prefix (b21), folder name (b21_stocks-viewer) or name (stocks-viewer)."
  if [ "${#found[@]}" -gt 1 ]; then
    echo "  Error: \"$1\" matches more than one skill. Give its folder name:" >&2
    printf '    %s\n' "${found[@]#"${SKILLS}/"}" >&2
    exit 1
  fi
  echo "${found[0]}"
}

case "${1:-}" in -h|--help) usage; exit 0 ;; "") usage >&2; exit 1 ;; esac
if [ "$1" = list ]; then   # the skills in the shared repo on GitHub
  case "${2:-}" in -h|--help)
    echo "  Usage: skillr.sh list"
    echo
    echo "  Lists the skills in the shared repo on GitHub (github.com/suzeeparker/GrokBot_shared-skills): each"
    echo "  skill's folder, the name it installs as, its group, and what it does. It needs git and downloads only"
    echo "  the SKILL.md files. Then install one with: skillr.sh get <skill> <where>"
    exit 0 ;;
  esac
  exec bash "$(find_skill b02)/scripts/get-shared-skill.sh" --list
fi
if [ "$1" = launch ] && { [ "$#" -lt 2 ] || [ "$2" = -h ] || [ "$2" = --help ]; }; then
  cat <<'EOF'
  Usage: skillr.sh launch <skill> <command> [args...]

  Runs one of the skill's commands through its launch.sh. Skills with only a SKILL.md have none.
    skillr.sh launch <skill> --help             list the skill's commands
    skillr.sh launch <skill> <command> --help   show one command's options
    skillr.sh launch <skill> --install          check Node and install the skill's npm packages
  Example: skillr.sh launch b21 fetch-quotes 1W TSLA,NVDA
EOF
  exit 0
fi
if [ "$#" -lt 2 ] || [ "$2" = -h ] || [ "$2" = --help ]; then   # help for one command
  case "$1" in
    publish) cat <<'EOF'
  Usage: skillr.sh publish <skill> [--write] [--shared <path>]

  Copies one master skill from this repo's +skills folder into your local clone of the shared repo,
  GrokBot_shared-skills, so you can commit and push it. For the skill author only.

  Without --write it is a dry run and writes nothing. It:
    1. checks the master against scripts/MANIFEST.json, if it has one, and that its launch.sh is the same
       as the common copy in b02_get-shared-skill/scripts/launch.sh. It stops if either check fails.
    2. prints the plan: the files to be added, changed, removed and left unchanged, in the skill folder and
       for each path listed in the skill's publish.txt.
    3. scans every file to be published for personal data and paths (your name, drive-letter paths, machine names,
       Tailscale addresses, email addresses, API keys) and lists each line it finds. The scan only reports;
       fix a line in the master, then run the dry run again.

  With --write it then:
    4. replaces <shared>/+skills/<skill folder> with the master. The shared repo is flat, so a group member
       such as b10d_youtube-key is published without its group folder.
    5. copies each publish.txt path to the same path in the shared repo.
    6. adds or updates the skill's row and tree line in the shared repo's README.md, which is created from
       b00a_publish-shared-skill/skill-template/b00_README.md if it is missing.
    7. prints git status for the shared repo. It never commits or pushes; you do that.

  Never published: node_modules is copied but stays gitignored; .venv, data, .git, .env, publish.sh,
  publish.txt, and any name with _v<digit> (backups) are skipped.

  publish.txt (optional, next to SKILL.md, never published): extra files or folders to publish with the
  skill, one path per line, relative to this repo's root, for example client2/c21_stocks-viewer-app.
  A path that does not exist is skipped without a message, so check the plan.

  --shared <path>  the shared repo clone. Default: $SHARED_SKILLS_REPO, else ../GrokBot_shared-skills

  It does not make a skill generic. A SKILL.md that refers to your PC, your repo or your name (a Step 0 sync)
  is published as it is. Use the Grok Bot skill publish-shared-skill (b00a) for those.

  Examples:
    skillr.sh publish b21              dry run
    skillr.sh publish b21 --write      publish b21_stocks-viewer
    skillr.sh publish b10/b10d --write publish b10d_youtube-key as +skills/b10d_youtube-key
EOF
    exit 0 ;;
    get) cat <<'EOF'
  Usage: skillr.sh get <skill> <where> [--force]

  Installs a skill from the shared repo on GitHub (github.com/suzeeparker/GrokBot_shared-skills), as a user
  would. Only that skill's folder is downloaded. It needs git.
  <skill>   its prefix (b21), folder name (b21_stocks-viewer) or name (stocks-viewer)
  <where>   a skills folder, or an AI coder name for its folder in this project (kiro, agy, claude, ...)
  It is installed as <where>/<name>, without its prefix. An older copy of the same skill is replaced.
  If <where> is a folder named +skills, the prefix and group folder are kept instead:
  +skills/b21_stocks-viewer or +skills/b30_lean-input/b30a_scraper-viewer. Getting b02 this way also
  puts skillr.sh next to +skills, so the other skillr.sh commands work there.
  --force   replace a folder of that name that is not a copy of the skill
  Then it runs launch.sh --install (Node and npm packages) and checks scripts/MANIFEST.json, if the skill has them.
  Examples: skillr.sh get b21 kiro
            curl -fsSL <the get-shared-skill.sh URL in b02's SKILL.md> | bash -s -- b02 ./+skills
            ./skillr.sh get b30a +skills
EOF
    exit 0 ;;
    install) cat <<'EOF'
  Usage: skillr.sh install <skill> <where> [--force]

  Installs the skill's master from this repo's +skills folder, for testing. It works like get, from your
  master instead of GitHub.
  <where>   a skills folder, or an AI coder name for its folder in this project:
            kiro, kiro-cli (.kiro/skills); antigravity, agy, copilot, codex, cursor, opencode, buzz (.agents/skills);
            claude, grok (.claude/skills)
  It is installed as <where>/<name>, without its prefix. An older copy of the same skill is replaced, and its
  node_modules is kept. --force replaces a folder of that name that is not a copy of the skill.
  Example: skillr.sh install b21 kiro
EOF
    exit 0 ;;
    verify) cat <<'EOF'
  Usage: skillr.sh verify <skill> [--write]

  Checks every file in the skill and the SKILL.md version against scripts/MANIFEST.json. It reports each
  changed, missing or unlisted file and exits 1 on any difference.
  --write   rebuild scripts/MANIFEST.json after an intended change. Bump metadata.version in SKILL.md first.
  A skill with only a SKILL.md, or with no MANIFEST.json, has nothing to check.
  Example: skillr.sh verify b21 --write
EOF
    exit 0 ;;
  esac
fi
[ "$#" -ge 2 ] || { usage >&2; exit 1; }
cmd="$1"; ref="$2"; shift 2
GET="$(find_skill b02)/scripts/get-shared-skill.sh"

case "$cmd" in
  get)     exec bash "$GET" "$ref" "$@" ;;
  install) skill="$(find_skill "$ref")"; exec bash "$GET" --from "$skill" "$@" ;;
  verify)
    skill="$(find_skill "$ref")"
    [ -d "$skill/scripts" ] || { echo "  $(basename "$skill") has only instructions (SKILL.md, no scripts folder); nothing to verify."; exit 0; }
    case " $* " in *" --write "*) ;; *)
      [ -f "$skill/scripts/MANIFEST.json" ] || { echo "  $(basename "$skill") has a scripts folder but no scripts/MANIFEST.json; nothing to verify."; echo "  To check it, add metadata: { version: \"1.0.0\" } to its SKILL.md and run: skillr.sh verify $(basename "$skill") --write"; exit 0; } ;;
    esac
    command -v node >/dev/null 2>&1 || die "node is not installed or not in PATH."
    exec node "$(dirname "$GET")/manifest.mjs" "$skill" "$@" ;;
  publish)
    skill="$(find_skill "$ref")"
    PUB="$(find_skill b00a 2>/dev/null)/publish-skill.mjs" || true
    [ -f "$PUB" ] || die "publish is for the skill author: b00a_publish-shared-skill/publish-skill.mjs is not in this repo."
    exec node "$PUB" "$skill" "$@" ;;
  launch)
    skill="$(find_skill "$ref")"
    [ -f "$skill/launch.sh" ] || die "$(basename "$skill") has no launch.sh; it has only instructions, nothing to launch."
    export SKILL_USAGE="skillr.sh launch $(basename "$skill")"   # so the skill's help and hints show this command
    exec bash "$skill/launch.sh" "$@" ;;
  *) die "unknown command '${cmd}' (get, install, verify, publish or launch)." ;;
esac
