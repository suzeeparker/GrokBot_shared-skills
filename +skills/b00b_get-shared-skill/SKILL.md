---
name: get-shared-skill
metadata: { version: "1.0.0" }
description: Install a skill from the GrokBot_shared-skills GitHub repository onto this computer. Use when someone names a shared
skill to install (by its b-number prefix like b10d, its folder name like b10d_youtube-key, or its name like "youtube key"),
gives a GitHub link to a shared skill, or asks to install a skill from GitHub. Also use when someone asks to run an installed shared
skill by its name (like "save session").
---
# Get Shared Skill

## Purpose
Install one skill from https://github.com/suzeeparker/GrokBot_shared-skills onto this computer, with the script
`scripts/get-shared-skill.sh` in this skill's folder. The repo is public, so no sign-in is needed.

## Steps
1. Ask the user which skill, if they didn't say. They can give any one of:
   - its b-number prefix: `b10d` or `b21`
   - its folder name: `b10d_youtube-key` or `b21_stocks-viewer`
   - its name: `youtube-key` or "youtube key"
2. Run this from any folder, with the user's skill and where to install it:
   ```
   curl -fsSL https://raw.githubusercontent.com/suzeeparker/GrokBot_shared-skills/main/%2Bskills/b00b_get-shared-skill/scripts/get-shared-skill.sh | bash -s -- '<skill>' '<where>'
   ```
   If this skill is installed, `bash <this skill's folder>/scripts/get-shared-skill.sh '<skill>' '<where>'` does the same.
   `<where>` is your skills folder (the folder your skills are loaded from), or, for an AI coder in a project, its name:
   `kiro` (.kiro/skills), `agy`, `copilot`, `codex`, `cursor`, `opencode`, `buzz` (.agents/skills), or `claude`, `grok` (.claude/skills).
   A `<where>` folder named `+skills` keeps the prefix and the group folders instead (for example
   `+skills/b30_lean-input/b30a_scraper-viewer`), and getting b00b that way also puts `skillr.sh` next to `+skills`.
   The script finds the skill's folder in the repo's `+skills` folder, downloads only that folder, and installs it as
   `<where>/<name>`, without its `b##_` or `b##[a-z]_` prefix (`b10d_youtube-key` becomes `youtube-key`, the `name:` in its
   SKILL.md). An older copy of the same skill is replaced. If the skill has a `launch.sh`, the script checks Node and installs its
   packages. If it has a `scripts/MANIFEST.json`, the script checks its files against it.
3. Read the script's output:
   - "matches more than one skill": show the list and ask the user which one, then run it again with that folder name.
   - "no skill matches": show the list of skills in the repo and ask the user which one.
   - "is not a copy of": a different folder has that name. Ask the user whether to replace it. Only on yes, run it again with
     `--force` before the skill.
   - Any other `Error:` or `FAIL` line: show it to the user and stop.
4. Report back: which skill was installed, where, and the script's `OK` lines.

## Using installed skills by name
When a user later asks to use or run a skill by name (for example "save session" or "youtube key"), find the installed skill folder in
the skills folder whose name matches, treating spaces, hyphens and underscores as the same. This applies to every skill installed
through this process, including ones installed in earlier sessions, so look in the skills folder on this computer rather than
relying on this conversation. If more than one installed folder matches, ask the user which one. If none is installed, offer to
install it with the steps above.

## Constraints
- Install one skill at a time, with the script. Never clone or download the whole repository yourself.
- Never use `--force` without the user's yes.
- Never expose tokens, passwords, or vault contents in chat.

## Notes
This skill solves the chicken-and-egg problem of sharing skills. Its SKILL.md can be pasted as plain text, and the script installs
any skill, including this one (`b00b`).
