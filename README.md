# YouTube Sponsor Scout

A set of Grok Bot skills that finds who sponsors YouTube videos, looks up a decision-maker contact at each sponsor on Hunter.io, drafts a short 3-sentence outreach pitch, and logs everything to a Google Sheet.

Give your agent a YouTube URL, or a topic and a number ("find 5 sponsors for *claude ai*"). It searches YouTube, checks each video's description and chapters for a real paid sponsorship, looks up a contact email for each verified sponsor (skipping any without one), writes the pitches, and appends one row per sponsor to your **Sponsors** sheet.

Ground rules built into the skills:
- New rows are always appended below existing rows; existing rows are never cleared or overwritten.
- API keys and tokens are never printed.
- Pitches are never emailed. You review and send them yourself.

## The skills

| Skill | What it does |
|---|---|
| `b01_save-session` | Export and save the current AI coder conversation (Kiro CLI, Antigravity, or GitHub Copilot in VS Code) as a formatted, collapsible Markdown transcript with <details><summary> turn blocks. |
| `b03_youtube-key` | Makes sure a working YouTube Data API v3 key is saved, creating one with the gcloud CLI if needed. |
| `b04_hunter-key` | Makes sure a working Hunter.io API key is saved, asking you to paste it into a masked field. |
| `b05_gmail-workspace-account` | One-time Google sign-in (OAuth) so the tool can create the sheet in your own Drive. |
| `b06_sheets-service-account` | Creates a Google service account the CLI uses to write rows to the sheet. |
| `b10_youtube-sponsor-scout` | The main skill: search, verify sponsors, enrich, write pitches, and log to the sheet. Includes the Node.js CLI in `scripts/`. Ends each run with a results Page (sponsor table, editable pitches, Send button). |
| `b12_sponsor-sheet` | Creates or checks the Sponsors sheet with the right tab and column headers. |
| `b21_stocks-viewer` | Fetch live stock prices from Yahoo Finance for TSLA, SPCX (SpaceX), NVDA and AAPL (or any tickers) over 1D, 1W, 1M, 6M or 1Y, and check that the price feed is healthy. |
| `b30a_scraper-viewer` | Extracts one public web page into JSON reports (page text, SEO, AEO checklist, schema.org data) and a product spec CSV, then builds a single-file HTML viewer with PAGE, SEO, AEO, SCHEMA and CSV tabs. |
| `b30.1_scraper-viewer` | Extracts one public web page into JSON reports (page text, SEO, AEO checklist, schema.org data) and a product spec CSV, then builds a single-file HTML viewer with PAGE, SEO, AEO, SCHEMA and CSV tabs. |

## Install in Grok Bot

1. In Grok Bot, create a new agent. A suggested name and description are at the top of [b10_SETUP-PROMPT.md](+skills/b10_youtube-sponsor-scout/b10_SETUP-PROMPT.md).
2. Paste the prompt from [b10_SETUP-PROMPT.md](+skills/b10_youtube-sponsor-scout/b10_SETUP-PROMPT.md) into the new agent's chat.
3. The agent clones this repo, saves each skill, installs the tool, and runs the setup checks. It walks you through anything that's missing.
4. If you don't have the accounts yet, follow [b10_SETUP.md](+skills/b10_youtube-sponsor-scout/b10_SETUP.md) first, or as the agent asks.

Updates are automatic: Step 0 of `b10_youtube-sponsor-scout` pulls this repo and recopies the tool files at the start of every run.

## Requirements

- Node.js 18 or newer (the Grok Bot box already has it).
- A free Google account with a Google Cloud project (no billing account needed).
- A free Hunter.io account.
- The Google Cloud CLI (`gcloud`); the setup skills install it if it's missing.

Free tiers have limits: YouTube's daily API quota and Hunter's monthly free credits. See [b10_SETUP.md](+skills/b10_youtube-sponsor-scout/b10_SETUP.md).

## Repo layout

```
+skills/
  b01_save-session/              SKILL.md, install.sh, launch.sh, scripts/
  b03_youtube-key/             SKILL.md
  b04_hunter-key/              SKILL.md
  b05_gmail-workspace-account/ SKILL.md, scripts/gws.mjs
  b06_sheets-service-account/  SKILL.md
  b10_youtube-sponsor-scout/   SKILL.md, b10_SETUP.md, b10_SETUP-PROMPT.md, package.json, scripts/ (cli.mjs, scout-lib.mjs, tests, send-pitch-template.html, results-page.canvas.tsx)
  b12_sponsor-sheet/           SKILL.md, scripts/sheet.mjs
  b21_stocks-viewer/             SKILL.md, install.sh, launch.sh, scripts/
  b30_lean-input/b30a_scraper-viewer/  SKILL.md, install.sh, launch.sh, scripts/
  b30-group_lean-input/b30.1_scraper-viewer/  SKILL.md, install.sh, launch.sh, scripts/
```

Your keys live only in `/workspace/agent-tools/youtube-sponsor-scout/.env` on your agent's box, which is never committed.

## License

MIT. See [LICENSE](LICENSE).
