# save-session scripts

Node 22+ only; there are no npm packages, so there is no `package.json` and no `node_modules`.

```
src/save-session.mjs            command: pick harness, read turns, write transcript
src/core.mjs                    turn grouping, titles, output path routing, Markdown renderer
src/adapters/                   kiro.mjs, agy.mjs, github.mjs, util.mjs
lib/ launchers/ installers/     generic plumbing
jp61001-01_Transcript-Rules.md  transcript format standard
MANIFEST.json                   SHA-256 of every file (bash install.sh verify --write to rebuild)
```

Run (from the project root): `bash ./+skills/b01_save-session/launch.sh save-session --help`.

To add an AI coder, see "Adding an AI coder" in `../SKILL.md`.
