# b21 Stocks Viewer scripts

Node.js ES modules in `src/`, started through `launch.sh` at the skill root.
They fetch prices with the `yahoo-finance2` npm package and run in
Git Bash on Windows and in Bash on macOS and Linux.

Requires Node.js 22 or newer (yahoo-finance2 v4 requires it). The package is installed with `npm ci` from
`package-lock.json` when `node_modules` is missing.

## Layout

The skill root has only `SKILL.md`, `install.sh` and `launch.sh`.
Everything else is here in `scripts/`:

- `launchers/{windows,mac,linux}.sh`: per-OS environment setup (PATH), then run `src/<command>.mjs`.
- `installers/{windows,mac,linux}.sh`: per-OS prerequisite check: Node 22+ is installed. If `node_modules` is missing, `npm ci` runs in `scripts/`.
- `src/`: the skill's own Node code (`fetch-quotes.mjs`, `health.mjs`, helpers).
  `b21_config.mjs` (settings) sits beside the scripts.
- `lib/`: generic helpers that work for any skill, nothing skill-specific:
  `common.sh`, `detect-os.sh`, `install-common.sh`, `register.sh` (copies for AI coders), `verify.sh` and `manifest.mjs` (run with `install.sh verify`).
- `MANIFEST.json`: SHA-256 of every file, checked by `install.sh verify`.
- `lib/detect-os.sh` picks the OS (`SKILL_OS=windows|mac|linux` overrides).
- The skill assumes a git clone. It installs no system software; if Node is missing, the installer prints
  the command (`winget`, `brew` or `apt`). No Python is used, so there is no `.venv`.

Run `bash install.sh`, then `bash launch.sh <command>` from the skill root.
After an intended change: bump the `metadata` version in `SKILL.md`, run `bash install.sh verify --write`, then `bash install.sh <ai-coder>`.

## Setup

`node_modules` is not committed (it is gitignored). `install.sh` creates it, and the
launchers create it on first use, with `npm ci` in `scripts/`. Versions are pinned by
`package-lock.json`. To pick up a library update:

```bash
  cd ./+skills/b21_stocks-viewer/scripts
  npm update            # or: npm install yahoo-finance2@latest
```

Then bump the `metadata` version in `SKILL.md` and run `bash install.sh verify --write`.

Hosts, tickers and timeouts live in `b21_config.mjs`. Secrets belong in
`.env` (see `.env.example`). Do not commit `node_modules` or `.env`.

## Commands

### fetch-quotes

```bash
  bash launch.sh fetch-quotes <range> [tickers] [--json] [--tickers A,B] [-h]
```

Range is `1D`, `1W`, `1M`, `6M` or `1Y`. Tickers default to
`TSLA,SPCX,NVDA,AAPL`. Change and change percent are measured
against the start of the range. For `1D`, the baseline is the
previous close (`prevClose` in the JSON).

Chart intervals: `1D` 5m, `1W` 30m, `1M` 1d, `6M` 1d, `1Y` 1wk.

### health

```bash
  bash launch.sh health [--tickers A,B] [--json] [-h]
```

Checks that Yahoo is reachable and that each ticker has a numeric
last price and a non-empty series. Prints `OK` or `FAIL` lines and
exits non-zero on any failure.

## Flags

Every command accepts `--json` (raw JSON on stdout), `--tickers A,B`,
and `-h` / `--help`. Without `--json`, output is a readable table.
Every non-JSON line starts with two spaces. Failures go to stderr
and use a non-zero exit code.
