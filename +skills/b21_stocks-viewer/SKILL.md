---
name: stocks-viewer
metadata: { version: "1.1.0" }
description: >-
  Fetch live stock prices from Yahoo Finance for TSLA, SPCX (SpaceX), NVDA and AAPL
  (or any tickers) over 1D, 1W, 1M, 6M or 1Y, and check that the price feed is
  healthy. Use when the user asks for "Stock Watch", stock prices, quotes, a price
  change for a range, how SpaceX (SPCX) is doing, or a stocks health check.
---

# Stocks Viewer Skill (`b21_stocks-viewer`)

The skill folder holds one entry point. All implementation lives in `scripts/`.

| File | Purpose |
| :--- | :--- |
| `launch.sh <command> [args]` | Runs `scripts/src/<command>.mjs` with Node 22+. Runs `npm ci` in `scripts/` only if `node_modules` is missing, incomplete or older than `package-lock.json` (checked with a saved hash). Installs no system software. `launch.sh --install` checks Node and installs the packages. It is the same file in every skill. |
| `scripts/MANIFEST.json` | The SHA-256 of every file, checked when the skill is installed. |
| `SKILL.md` | This file. |

`launch.sh` detects the OS: `windows` (Git Bash), `mac` or `linux` (Ubuntu). Set `SKILL_OS=` to override.
`bash launch.sh --detect` prints the detected value. Setup and rebuild notes are in `scripts/README.md`.

## Commands

| Command | Purpose |
| :--- | :--- |
| `fetch-quotes <range> [tickers]` | Last price, change, % change and price series per ticker. SPCX is handled like any other ticker. |
| `health` | Checks Yahoo is reachable and each ticker has a numeric price and a non-empty series. |

Both commands accept `--json` (raw JSON), `--tickers A,B` and `-h`/`--help`. Without `--json`
the output is a table. Failures print `Error: ...` to stderr and exit non-zero.

- Ranges: `1D`, `1W`, `1M`, `6M`, `1Y`. Default tickers: `TSLA,SPCX,NVDA,AAPL`.
- Change is measured from the start of the range. For `1D` it is measured from the previous close.
- Defaults (tickers, timeouts) live in `scripts/b21_config.mjs`.
- If you are Grok Bot, follow `scripts/src/adapters/grokbot/GROKBOT.md`.

## Prompt to Command Mapping

Run from the skill folder (`+skills/b21_stocks-viewer`).

| User says | Run |
| :--- | :--- |
| "Stock Watch" / "stock prices today" | `bash launch.sh fetch-quotes 1D` |
| "Stock Watch 1W for TSLA and NVDA" | `bash launch.sh fetch-quotes 1W TSLA,NVDA` |
| "How is AAPL doing over 6 months" | `bash launch.sh fetch-quotes 6M AAPL` |
| "How is SPCX doing" | `bash launch.sh fetch-quotes 1D SPCX` |
| "Is the stock feed working" | `bash launch.sh health` |
| "Give me the stock data as JSON" | add `--json` to any command |

## Presenting Results

- Show the table output as a Markdown table: Ticker, Name, Last, Change, Change %.
- State the range and the `As of` time (Eastern Time).
- If a command fails, show its error message. Do not invent prices.

## Test Section

Run these to confirm the skill works. Each check lists the expected result.

From the repo root (in this repo or a clone of the shared repo):

```bash
bash skillr.sh verify b21                             # "OK stocks-viewer v1.1.0: N files match", exit 0
bash skillr.sh launch b21 --install                   # OK node, OK npm packages, exit 0
bash skillr.sh launch b21 health                      # 5 OK lines, "4 of 4 checks passed", exit 0
bash skillr.sh launch b21 fetch-quotes 1W TSLA,NVDA   # table with 2 rows (TSLA, NVDA), Range: 1W
bash skillr.sh launch b21 fetch-quotes 1D SPCX --json # JSON with range, asOf, quotes[0].ticker SPCX, series
bash skillr.sh launch b21 fetch-quotes 2X             # "Error: Invalid range: 2X..." and non-zero exit
bash skillr.sh launch b21 fetch-quotes                # "Error: Range is required..." and non-zero exit
```

In an installed copy, run `bash launch.sh <command>` in its folder instead.

Pass criteria:
1. Every command above except the last two exits 0. The last two exit non-zero.
2. Each ticker has a numeric `last` and a non-empty `series`.
3. `health` ends with `4 of 4 checks passed`.
4. `skillr.sh verify b21` fails (non-zero, `FAIL changed: ...`) after any file is edited, until the metadata version is bumped and `bash skillr.sh verify b21 --write` is run.

Markets are closed on weekends and holidays. Prices then reflect the last session, which is expected.

## Registering with an AI coder

The master lives in `+skills/b21_stocks-viewer`. Each AI coder gets a copy, named without the
`b21_` prefix, in its skill folder in this project (never in a home folder). Run from the repo root:

| AI coder | Command | Copy |
| :--- | :--- | :--- |
| Kiro CLI | `bash skillr.sh install b21 kiro` (or `kiro-cli`) | `.kiro/skills/stocks-viewer/` |
| Antigravity, Copilot, Codex, Cursor, opencode, Buzz | `bash skillr.sh install b21 agy` (or `antigravity`, `copilot`, `codex`, `cursor`, `opencode`, `buzz`) | `.agents/skills/stocks-viewer/` |
| Claude Code, Grok Build | `bash skillr.sh install b21 claude` (or `grok`) | `.claude/skills/stocks-viewer/` |

The copy is checked against `scripts/MANIFEST.json`. A previous copy is replaced; any other
folder with that name is left alone. Re-run the command after every change to the master.

## Changing the skill

1. Edit the master. 2. Bump `version` in `metadata: { version: "..." }` above. 3. Run `bash skillr.sh verify b21 --write`.
4. Re-run `bash skillr.sh install b21 <ai-coder>` for each AI coder. 5. Commit.
