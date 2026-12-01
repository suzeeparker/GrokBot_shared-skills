# boot-skill-prompts

How to start using the shared skills on a computer that has none yet. Each file here gets the
`get-shared-skill` skill (b02) and `skillr.sh` from the shared repo
[suzeeparker/GrokBot_shared-skills](https://github.com/suzeeparker/GrokBot_shared-skills), then installs and runs
one test skill, `stocks-viewer` (b21). After that, `skillr.sh` installs any other skill.

These files are for the skill author and are not published. Copy or paste them onto the other computer.

| File | Use it when | How |
| :--- | :--- | :--- |
| `boot-skill-command.sh` | You are at a terminal on a Mac and want to do it yourself | Run it with `bash boot-skill-command.sh` |
| `boot-skill-prompt_forAICoder.md` | An AI coder (Kiro CLI, Antigravity, ...) on that computer should do it | Open the AI coder in the folder for the skills, and paste the prompt |
| `boot-skill-prompt_forGrokBot.md` | A Grok Bot bot should do it, on the Grok Bot computer | Paste the prompt into any of your bots' chats |

## Before you start
- The skills must be published and pushed to the shared repo, including b02. The commands download
  `+skills/b02_get-shared-skill/scripts/get-shared-skill.sh` from GitHub.
- The computer needs bash, git, curl and Node 22 or newer. The scraper-viewer skill (b30a) also needs Python 3.10+.
- Nothing is installed in the home folder, and none of these files use `sudo`.

## What each one does
1. Gets b02 into `<folder>/+skills/b02_get-shared-skill`, and `skillr.sh` into `<folder>`.
   A `<where>` folder named `+skills` keeps the `b##_` prefixes and the group folders, as in the author's repo.
2. Runs `bash skillr.sh get b21 +skills`, which installs `+skills/b21_stocks-viewer` and its npm packages
   (a few minutes the first time).
3. Runs `bash skillr.sh launch b21 fetch-quotes 1M`, which prints the stock table for the 1M range.

The Grok Bot prompt also asks which bot should get the skill, and saves b21's `SKILL.md` as that bot's skill,
with absolute paths into `/workspace/grokbot-skills`.

## After it works
In that folder, run `bash skillr.sh --help` to see the commands, then for example:
```
bash skillr.sh get b30a +skills              # another skill, into its group folder
bash skillr.sh get b01 kiro                  # a skill for Kiro, as .kiro/skills/save-session (inside a git clone)
bash skillr.sh launch b21 --help             # a skill's commands
bash skillr.sh get b02 +skills              # update get-shared-skill and skillr.sh
```

## If something fails
The AI coder prompt and the Grok Bot prompt stop at the first `Error:` or `FAIL` line, and show it.
- A bash syntax error on a Mac: macOS comes with bash 3.2, and the scripts were tested with Git Bash on Windows.
  Send the output and `bash --version` to the skill author.
- `curl` fails, or "cannot clone": the computer cannot reach `github.com` or `raw.githubusercontent.com`.
- "no skill matches": the skill is not in the shared repo yet. Publish and push it first.
