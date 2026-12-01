#!/usr/bin/env bash
# get-shared-skill.sh: install one skill into a skills folder, from the GrokBot_shared-skills repo or from a local skill folder.
# Usage and examples: get-shared-skill.sh --help
set -euo pipefail
REPO_URL="${SHARED_SKILLS_URL:-https://github.com/suzeeparker/GrokBot_shared-skills.git}"

usage() { cat <<'EOF'
  Usage: get-shared-skill.sh [--force] <skill> <where>
         get-shared-skill.sh [--force] --from <skill-folder> <where>
         get-shared-skill.sh --list

  --list          list the skills in the shared repo: folder, the name it installs as, and what it does
  <skill>         the skill in the shared repo: its prefix (b21, b10d), its folder name
                  (b21_stocks-viewer) or its name (stocks-viewer, "stocks viewer")
  --from <folder> install a skill folder on this computer instead (a master in +skills/)
  <where>         a skills folder (for example the bot's skills folder), or an AI coder name,
                  which means that coder's folder in the current project (the git clone you are in):
                    kiro, kiro-cli                                          .kiro/skills
                    antigravity, agy, copilot, codex, cursor, opencode, buzz  .agents/skills
                    claude, grok                                            .claude/skills
                  or a folder named +skills (see below)
  --force         replace a folder of that name that is not an older copy of the same skill

  The skill is installed as <where>/<name>, without its b##_ or b##[a-z]_ prefix. An older copy
  of the same skill is replaced. If the skill has launch.sh, it runs launch.sh --install (checks Node
  and installs npm packages). If it has scripts/MANIFEST.json, it checks the files against it.
  Getting from the shared repo needs git. $SHARED_SKILLS_URL overrides the repo URL.

  A <where> folder named +skills keeps the prefix and the group folders, as in the author's repo:
  +skills/b21_stocks-viewer, or +skills/b30_lean-input/b30a_scraper-viewer for a group member (the
  group comes from +skills/groups.txt in the shared repo). Getting b02 this way also puts skillr.sh
  next to the +skills folder, so skillr.sh get, verify and launch then work there.

  Run it straight from the repo (it can install itself, as b02):
    curl -fsSL https://raw.githubusercontent.com/suzeeparker/GrokBot_shared-skills/main/%2Bskills/b02_get-shared-skill/scripts/get-shared-skill.sh | bash -s -- <skill> <where>
EOF
}
die() { echo "  Error: $*" >&2; exit 1; }
lower() { printf '%s' "$1" | tr 'A-Z' 'a-z'; }
norm() { lower "$1" | tr '_ ' '--'; }   # spaces, hyphens and underscores count as the same

force=0; from=""; list=0; args=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --list)    list=1 ;;
    --force)   force=1 ;;
    --from)    [ "$#" -ge 2 ] || die "--from needs a skill folder."; from="$2"; shift ;;
    *)         args+=("$1") ;;
  esac
  shift
done

if [ "$list" = 1 ]; then   # list the skills in the shared repo: folder, installed name, group, first sentence
  command -v git >/dev/null 2>&1 || die "git is not installed."
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  # A shallow clone without checkout: only the latest commit, no files written yet. (Not --filter=blob:none:
  # in a partial clone, Git for Windows 2.55 fails to read the files it fetches at checkout.)
  out="$(git clone -q --depth 1 --no-checkout "$REPO_URL" "$tmp/repo" 2>&1)" || die "cannot clone ${REPO_URL}: ${out}"
  mds=()   # every +skills/<folder>/SKILL.md
  while IFS= read -r p; do mds+=("$p"); done < <(git -C "$tmp/repo" ls-tree -r --name-only HEAD '+skills/' | grep '^+skills/[^/]*/SKILL\.md$' || true)
  [ "${#mds[@]}" -eq 0 ] || git -C "$tmp/repo" checkout -q HEAD -- "${mds[@]}"
  git -C "$tmp/repo" cat-file -e HEAD:+skills/groups.txt 2>/dev/null && git -C "$tmp/repo" checkout -q HEAD -- +skills/groups.txt
  echo "  Skills in ${REPO_URL%.git}:"
  echo
  printf '  %-30s %-24s %s\n' "Folder" "Installs as" "What it does"
  printf '  %-30s %-24s %s\n' "-----------------------------" "-----------------------" "------------------------------------------------------------------------------------------"
  n=0
  while IFS= read -r f; do
    f="${f#+skills/}"
    case "$f" in *_v[0-9]*) continue ;; b[0-9][0-9]_*|b[0-9][0-9][a-z]_*) ;; *) continue ;; esac
    md="$tmp/repo/+skills/$f/SKILL.md"; [ -f "$md" ] || continue
    desc="$(awk '   # the description: one line, a folded >- block, or wrapped lines, up to the next key or ---
      NR == 1 && /^---/ { fm = 1; next }
      fm && /^---/ { exit }
      fm && /^description:/ { on = 1; sub(/^description:[ \t]*/, ""); sub(/^[>|][-+]?[ \t]*$/, ""); d = $0; next }
      fm && on && /^[A-Za-z_-]+:/ { exit }
      fm && on { sub(/^[ \t]+/, ""); d = d " " $0 }
      END { print d }' "$md" | sed 's/^ *//; s/\([.!?]\) .*/\1/' | cut -c1-90)"
    group="$(awk -v f="$f" '$1 == f { print $2 }' "$tmp/repo/+skills/groups.txt" 2>/dev/null || true)"
    printf '  %-30s %-24s %s\n' "$f" "${f#*_}" "$desc"
    [ -z "$group" ] || printf '  %-30s %-24s %s\n' "" "" "(in the group ${group})"
    n=$((n + 1))
  done < <(git -C "$tmp/repo" ls-tree -d --name-only HEAD '+skills/')
  echo
  echo "  ${n} skill(s). Install one with: get-shared-skill.sh <prefix, folder or name> <where>"
  exit 0
fi

if [ -n "$from" ]; then [ "${#args[@]}" -eq 1 ] || { usage >&2; exit 1; }; where="${args[0]}"
else [ "${#args[@]}" -eq 2 ] || { usage >&2; exit 1; }; given="${args[0]}"; where="${args[1]}"; fi

case "$where" in   # an AI coder name means its folder in the current project
  kiro|kiro-cli)                                       sub=".kiro/skills" ;;
  antigravity|agy|copilot|codex|cursor|opencode|buzz)  sub=".agents/skills" ;;
  claude|grok)                                         sub=".claude/skills" ;;
  *)                                                   sub="" ;;
esac
if [ -n "$sub" ]; then
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || die "'${where}' means ${sub} in the current project, but $(pwd) is not inside a git clone."
  dir="${root}/${sub}"
else dir="${where%/}"; fi
mkdir -p "$dir" && dir="$(cd "$dir" && pwd)"   # a full path: bash reads a leading + (as in +skills/...) as an option
keep_prefix=0; group=""
[ "$(basename "$dir")" = "+skills" ] && keep_prefix=1   # a +skills folder: keep the prefix and the group folders

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
if [ -n "$from" ]; then
  [ -f "${from}/SKILL.md" ] || die "${from} has no SKILL.md."
  src="$(cd "$from" && pwd)"; folder="$(basename "$src")"
  manifest_js="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/manifest.mjs"   # this script's own folder
else
  command -v git >/dev/null 2>&1 || die "git is not installed."
  out="$(git clone -q --depth 1 --no-checkout "$REPO_URL" "$tmp/repo" 2>&1)" || die "cannot clone ${REPO_URL}: ${out}"
  gl="$(lower "$given")"; folders=(); matches=()
  while IFS= read -r f; do
    f="${f#+skills/}"
    case "$f" in *_v[0-9]*) continue ;; b[0-9][0-9]_*|b[0-9][0-9][a-z]_*) ;; *) continue ;; esac
    folders+=("$f")
    if [[ "$gl" =~ ^b[0-9]{2}[a-z]?$ ]]; then   [ "$(lower "${f%%_*}")" = "$gl" ] && matches+=("$f")
    elif [[ "$gl" =~ ^b[0-9]{2}[a-z]?_ ]]; then [ "$(lower "$f")" = "$gl" ] && matches+=("$f")
    else                                        [ "$(norm "${f#*_}")" = "$(norm "$given")" ] && matches+=("$f")
    fi
  done < <(git -C "$tmp/repo" ls-tree -d --name-only HEAD '+skills/')
  if [ "${#matches[@]}" -eq 0 ]; then
    echo "  Error: no skill matches \"${given}\". Skills in the repo:" >&2
    [ "${#folders[@]}" -eq 0 ] || printf '    %s\n' "${folders[@]}" >&2
    exit 1
  fi
  if [ "${#matches[@]}" -gt 1 ]; then
    echo "  Error: \"${given}\" matches more than one skill. Give its folder name:" >&2
    printf '    %s\n' "${matches[@]}" >&2
    exit 1
  fi
  folder="${matches[0]}"
  git -C "$tmp/repo" checkout -q HEAD -- "+skills/${folder}" "+skills/b02_get-shared-skill/scripts/manifest.mjs" \
    || die "cannot download +skills/${folder}."
  if [ "$keep_prefix" = 1 ]; then   # the group list, and for b02 also skillr.sh (it goes next to +skills)
    for f in +skills/groups.txt skillr.sh; do
      git -C "$tmp/repo" cat-file -e "HEAD:$f" 2>/dev/null && git -C "$tmp/repo" checkout -q HEAD -- "$f"
    done
    group="$(awk -v f="$folder" '$1 == f { print $2 }' "$tmp/repo/+skills/groups.txt" 2>/dev/null || true)"
  fi
  src="$tmp/repo/+skills/${folder}"
  manifest_js="$tmp/repo/+skills/b02_get-shared-skill/scripts/manifest.mjs"   # from the same repo snapshot as the skill
  [ -f "${src}/SKILL.md" ] || die "+skills/${folder} has no SKILL.md."
fi

# Where it goes. In a +skills folder it keeps its prefix, inside its group folder if it has one:
# +skills/b30_lean-input/b30a_scraper-viewer or +skills/b21_stocks-viewer. Anywhere else it is <where>/<name>.
name="${folder#*_}"; skills_dir="$dir"
if [ "$keep_prefix" = 1 ] && [ -n "$from" ]; then   # a master: its group is the folder it is in, if that is a group folder
  p="$(dirname "$src")"
  case "$(basename "$p")" in b[0-9][0-9]_*) [ -f "$p/SKILL.md" ] || group="$(basename "$p")" ;; esac
fi
if [ "$keep_prefix" = 1 ]; then
  if [ -n "$group" ]; then dest="${dir}/${group}/${folder}"; shown="${group}/${folder}"; else dest="${dir}/${folder}"; shown="$folder"; fi
else dest="${dir}/${name}"; shown="$name"; fi
dir="$(dirname "$dest")"; mine=0
if [ -e "$dest" ]; then
  if grep -q "^name: ${name}\$" "${dest}/SKILL.md" 2>/dev/null; then mine=1
  elif [ "$force" != 1 ]; then die "${dest} exists and is not a copy of ${name}. Re-run with --force to replace it."; fi
fi

# Stage the copy next to its destination, without node_modules, the author-only files, secrets and backups.
# (A bash loop, not find: in Git Bash, find can be the Windows program.)
prune() {
  local p n
  for p in "$1"/* "$1"/.[!.]*; do
    [ -e "$p" ] || continue
    n="$(basename "$p")"
    case "$n" in
      node_modules|.venv) continue ;;
      *_v[0-9]*|.env|.git|publish.txt|publish.sh) rm -rf "$p"; continue ;;
    esac
    if [ -d "$p" ]; then prune "$p"; fi
  done
}
# Copy into the destination in place (renaming a folder fails on Windows when any file in it is open).
# Packages (scripts/node_modules and scripts/.venv): keep an older copy's, or copy the master's, so that
# launch.sh --install reinstalls them only when they are missing or package-lock.json / requirements.txt changed.
# It checks the saved hash (.lock-hash / .requirements-hash) either way.
PKGS="node_modules .venv"
is_pkg() { case " $PKGS " in *" $1 "*) return 0 ;; esac; return 1; }
stamp_of() { if [ "$1" = .venv ]; then echo .requirements-hash; else echo .lock-hash; fi; }
mkdir -p "$dir"; kept=""
echo "  Installing ${folder} as ${shown} ..."
if [ "$mine" = 1 ]; then for d in $PKGS; do [ -d "${dest}/scripts/${d}" ] && kept="$kept $d"; done; fi
if [ -e "$dest" ]; then
  if [ -n "$kept" ]; then   # empty the old copy, leaving its scripts/node_modules and scripts/.venv
    for e in "$dest"/* "$dest"/.[!.]*; do
      [ -e "$e" ] || continue
      if [ "$(basename "$e")" = scripts ]; then
        for s in "$e"/* "$e"/.[!.]*; do [ -e "$s" ] || continue; is_pkg "$(basename "$s")" || rm -rf "$s"; done
      else rm -rf "$e"; fi
    done
  else rm -rf "$dest"; fi
  [ -n "$kept" ] || [ ! -e "$dest" ] || die "cannot remove ${dest}. Close any program using it and try again."
fi
mkdir -p "$dest"
for e in "$src"/* "$src"/.[!.]*; do
  [ -e "$e" ] || continue
  if [ "$(basename "$e")" = scripts ] && [ -d "$e" ]; then
    mkdir -p "$dest/scripts"
    for s in "$e"/* "$e"/.[!.]*; do
      [ -e "$s" ] || continue
      is_pkg "$(basename "$s")" || cp -R "$s" "$dest/scripts/"
    done
  else cp -R "$e" "$dest/"; fi
done
prune "$dest"
for d in $PKGS; do
  case " $kept " in *" $d "*) continue ;; esac
  [ -f "$src/scripts/$d/$(stamp_of "$d")" ] || continue
  if [ "$d" = .venv ]; then what="Python"; else what="npm"; fi
  echo "  OK ${what} packages are being copied from ${folder}. It could take a few minutes."
  cp -R "$src/scripts/$d" "$dest/scripts/"
done

if [ -f "${dest}/launch.sh" ]; then bash "${dest}/launch.sh" --install; fi
if [ -f "${dest}/scripts/MANIFEST.json" ]; then
  command -v node >/dev/null 2>&1 || die "node is needed to check ${name} against its manifest."
  node "$manifest_js" "$dest"
fi
[ -f "${dest}/launch.sh" ] || [ -f "${dest}/scripts/MANIFEST.json" ] || echo "  ${name} has only instructions; nothing more to install."
if [ "$keep_prefix" = 1 ] && [ -z "$from" ] && [ -f "$tmp/repo/skillr.sh" ] && [ "$folder" = b02_get-shared-skill ]; then
  cp "$tmp/repo/skillr.sh" "$(dirname "$skills_dir")/skillr.sh"   # skillr.sh comes with b02 and sits next to +skills
  echo "  Installed skillr.sh at $(dirname "$skills_dir")/skillr.sh."
fi
echo "  Installed at ${dest}."
