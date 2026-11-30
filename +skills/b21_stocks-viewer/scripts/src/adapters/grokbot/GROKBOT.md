# Grok Bot adapter for `b21_stocks-viewer`

Read this if you are Grok Bot. Other AI coders can ignore this folder.

Grok Bot runs the skill from a clone of the shared repo on the Grok Bot computer. Everything else
in `SKILL.md` (commands, presenting results, Test Section) applies as written. This file adds how
to install and register the skill, and one Grok Bot-only capability: the Stock Watch Page.

| Item | Value |
| :--- | :--- |
| Clone | `/workspace/GrokBot_shared-skills` |
| Skill folder (`<skill>`) | `/workspace/GrokBot_shared-skills/+skills/b21_stocks-viewer` |
| Page output folder | `/workspace/b21-stocks-page` (outside the repo) |

## 1. Install and register

1. Clone or update the shared repo:
   - If `/workspace/GrokBot_shared-skills` is missing:
     `git clone https://github.com/suzeeparker/GrokBot_shared-skills.git /workspace/GrokBot_shared-skills`
   - Otherwise: `git -C /workspace/GrokBot_shared-skills pull --ff-only`
2. Install: `bash <skill>/launch.sh --install`. It checks Node 22+ and runs `npm ci` when needed.
3. Verify: `node /workspace/GrokBot_shared-skills/+skills/b00b_get-shared-skill/scripts/manifest.mjs <skill>`.
   If it fails, show the `FAIL` lines and stop.
4. Register: save this skill's `SKILL.md` as a Grok Bot skill, assigned to the bot the user names
   (only skills assigned to a bot go with it when the bot is shared). Rewrite every command as an
   absolute path, for example `bash <skill>/launch.sh fetch-quotes 1D`. Do not install it for an AI coder
   (`claude` or `grok`); that copies to `.claude/skills/`, which Grok Bot does not read.
5. Run the Test Section in `SKILL.md` and the Page test in section 4 below.

## 2. Prompt-to-command map

The table in `SKILL.md` applies, with `bash <skill>/launch.sh ...`. In addition:

| User says | Do |
| :--- | :--- |
| "Show my stocks page" / "Stock Watch page" | Page steps (section 3) with the default tickers |
| "Refresh the stocks page" | Page steps again. This makes another new Page |
| "Stocks page for MSFT,AMZN" | Page steps with `--tickers MSFT,AMZN` |

## 3. Page steps

1. Run:
   `node <skill>/scripts/src/adapters/grokbot/build-page.mjs --out /workspace/b21-stocks-page`
   (add `--tickers A,B` if the user named tickers; the default is `TSLA,SPCX,NVDA,AAPL` from
   `scripts/b21_config.mjs`).
2. If it exits non-zero, show its `Error:` line and stop. Do not invent prices.
3. Publish `/workspace/b21-stocks-page/stock-watch.canvas.tsx` with your canvas tool as a
   **new Page every time**. Never overwrite an existing Page, including earlier Stock Watch Pages;
   the user keeps old versions in their Library.
4. Append one line to `/workspace/b21-stocks-page/pages.log`:
   `<date and time ET>  <page id>  <tickers>  <As of>`.
5. Reply with the Page link and the `As of` time in Eastern Time.

The script only builds the `.tsx` and a `data.json` copy of the data. It cannot publish a Page.
The Page id and `pages.log` stay on the Grok Bot computer, never in the repo.

## 4. Page test

| Check | Expected |
| :--- | :--- |
| `node .../build-page.mjs --help` | Usage text, exit 0 |
| `node .../build-page.mjs --out /workspace/b21-stocks-page` | `OK` lines for 1D, 1W, 1M, 6M, 1Y; `.tsx` and `data.json` written; exit 0 |
| `node .../build-page.mjs --tickers ZZZZ9 --out /tmp/b21-page` | `Error: fetch-quotes 1D failed: ...`, exit 1, no `.tsx` written |
| `node .../build-page.mjs --bogus` | `Error: Unknown option: --bogus`, exit 1 |
| Publish the `.tsx` | A new Page with one chart per ticker, a 1D-1Y switch (6M first) and a summary table |
