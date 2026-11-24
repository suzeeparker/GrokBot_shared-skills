---
name: save-session
metadata: { version: "1.0.0" }
description: >-
  Export and save the current AI coder conversation (Kiro CLI, Antigravity, or GitHub
  Copilot in VS Code) as a formatted, collapsible Markdown transcript with
  <details><summary> turn blocks. Use whenever the user asks to "save this session",
  "save session as <filename>", or "export session".
---

# Save Session Skill (`save-session`)

One shared core plus one small adapter per AI coder. Each adapter only reads that coder's
session files and returns `[{ role, text }]`. The core groups turns, names the file, routes it
into `+docs`, and writes the transcript. Pure Node.js (22+), no npm packages.

| File | Purpose |
| :--- | :--- |
| `install.sh [<ai-coder>]` | Checks Node 22+. With an AI coder name, copies the skill into that coder's project skill folder (see Registering). `install.sh verify [--write]` checks every file and the version against `scripts/MANIFEST.json`, or rebuilds it. |
| `launch.sh <command> [args]` | Detects the OS and runs a command through `scripts/launchers/<os>.sh`. |
| `scripts/src/` | `save-session.mjs` (command), `core.mjs` (shared), `adapters/{kiro,agy,github}.mjs`. |
| `scripts/jp61001-01_Transcript-Rules.md` | The transcript format standard (naming, header, turns). |

`<os>` is `windows` (Git Bash), `mac` or `linux`. Override with `SKILL_OS=`.

## Command

`bash <skill>/launch.sh save-session [output_path] [options]`, run **from the project root**.
`<skill>` is the folder holding this file, for example `.kiro/skills/save-session`.

| Argument / Flag | Description |
| :--- | :--- |
| `output_path` | Required unless `--dry-run`. A path, a bare file name, or a spec like `a11-01_Video-Manager`, which becomes `a11-01_Video-Manager_by<Model>_u1.10.YMMDD.01.md` in `+docs/a11_*/a11_Sessions/`. Existing files are never overwritten: the `.NN` number is incremented. |
| `-H`, `--harness <name>` | `kiro`, `agy` or `github`. **Always pass the one you are running in.** Without it, the harness with the newest session on the machine is used. |
| `-n`, `--dry-run` | Show harness, session, turn titles and target path. Writes nothing. |
| `-c`, `--session <id>` | Explicit session or conversation ID. |
| `-t`, `--transcript <path>` | Explicit session `.jsonl` file. |
| `--title <title>` | Override the topic name in the header. |
| `-mh`, `-uh` | Turn titles from the model's topic header (default) or from the user prompt. |
| `-w`, `--workspace <path>` | Workspace root (default: current directory). |

Session sources (read-only):

| `--harness` | Speaker | Reads |
| :--- | :--- | :--- |
| `kiro` | Kiro | `~/.kiro/sessions/cli/<uuid>.jsonl` (`KIRO_HOME` honored) |
| `agy` | Antigravity (Agemi) | `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript_full.jsonl` |
| `github` | Copilot | VS Code `workspaceStorage/*/GitHub.copilot-chat/transcripts/<uuid>.jsonl` |

Only user text and assistant text are saved. Thinking, tool calls and tool results are left out.

## Prompt to Command Mapping

| User says | Run (Kiro shown; use `agy` or `github` in those coders) |
| :--- | :--- |
| "save this session as a11-01_Video-Manager" | `bash .kiro/skills/save-session/launch.sh save-session a11-01_Video-Manager --harness kiro` |
| "save this session" | Pick the active app spec (`a##-##_Name`) from context, then as above. Ask if unclear. |
| "preview the session" / "dry run" | add `--dry-run` |
| "save session to +docs/x/y.md" | `... save-session +docs/x/y.md --harness kiro` |

## Presenting Results

Report the script's own output: the saved path as a clickable link (`file:///<absolute path>`),
`Total Turns`, and the harness. If it fails, show the `Error:` line. Do not retry with another
harness without telling the user.

## Test Section

```bash
cd +skills/b01_save-session
bash install.sh verify                                # "OK save-session v1.0.0: N files match", exit 0
bash install.sh                                       # "OK node", "OK no npm dependencies", exit 0
cd ../..                                              # project root
bash ./+skills/b01_save-session/launch.sh save-session --dry-run --harness kiro  # turn outline, exit 0
bash ./+skills/b01_save-session/launch.sh save-session --dry-run                 # harness auto-detected
bash ./+skills/b01_save-session/launch.sh save-session --harness nope -n         # "Error: Unknown harness", exit 1
bash ./+skills/b01_save-session/launch.sh save-session                           # "Error: output_path is required", exit 1
```

Pass criteria:
1. Dry runs list at least one turn for a harness that has been used on this machine; the `Harness` line names it.
2. A real save creates a file with one `<details>` block per turn and the `Total Turns` count matches the dry run.
3. `install.sh verify` fails (non-zero, `FAIL changed: ...`) after any file is edited, until the version is bumped and `bash install.sh verify --write` is run.

## Registering with an AI coder

The master lives in `+skills/b01_save-session`. Each AI coder gets a copy, named without the
`b01_` prefix, in its project skill folder:

| AI coder | Command | Copy |
| :--- | :--- | :--- |
| Kiro CLI | `bash install.sh kiro` | `.kiro/skills/save-session/` |
| Antigravity, Copilot, Codex, Cursor, opencode, Buzz | `bash install.sh agy` (or `copilot`, ...) | `.agents/skills/save-session/` |
| Claude Code, Grok Build | `bash install.sh claude` (or `grok`) | `.claude/skills/save-session/` |

The master must pass `install.sh verify` first. An earlier copy named `save-session` is replaced; any
other folder with that name is left alone.

## Adding an AI coder

Add `scripts/src/adapters/<id>.mjs` exporting `id`, `model`, `speaker`, `newest()`,
`find({session, transcript})` and `read(path)` (see `adapters/util.mjs`), and list it in
`ADAPTERS` in `save-session.mjs`. Add its skill folder to `skill_coder_dir` in `scripts/lib/register.sh`.

## Changing the skill

1. Edit the master. 2. Bump `version` above. 3. `bash install.sh verify --write`.
4. Re-run `bash install.sh <ai-coder>` for each coder. 5. Commit.
