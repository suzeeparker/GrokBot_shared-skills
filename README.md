# GrokBot Shared Skills

Skills shared by the Grok Bot team. Grok Bot bots and AI coders (Kiro CLI, Antigravity, Copilot, Codex, Cursor,
Claude Code and others) install the skills from this repo.

Each skill is one folder in `+skills/`, named `b##_<name>` or `b##[a-z]_<name>`. The prefix is for finding the skill
here. A skill is installed into an AI coder's or Grok Bot's skills folder without the prefix, as `<name>`.

## The skills

| Skill | What it does |
|---|---|
| `b00b_get-shared-skill` | Install a skill from the GrokBot_shared-skills GitHub repository onto this computer. |
| `b01_save-session` | Export and save the current AI coder conversation (Kiro CLI, Antigravity, or GitHub Copilot in VS Code) as a formatted, collapsible Markdown transcript with <details><summary> turn blocks. |
| `b02_get-shared-skill` | Install a skill from the GrokBot_shared-skills GitHub repository onto this computer. |
| `b12_sponsor-sheet` | Use when the YouTube Sponsor Scout (youtube-sponsor-scout) tool needs a Google Sheet to log sponsors, or the user asks to create or check the Sponsors sheet: makes sure GOOGLE_SHEETS_SPREADSHEET_ID in the tool's .env poi |
| `b21_stocks-viewer` | Fetch live stock prices from Yahoo Finance for TSLA, SPCX (SpaceX), NVDA and AAPL (or any tickers) over 1D, 1W, 1M, 6M or 1Y, and check that the price feed is healthy. |
| `b30a_scraper-viewer` | Extracts one public web page into JSON reports (page text, SEO, AEO checklist, schema.org data) and a product spec CSV, then builds a single-file HTML viewer with PAGE, SEO, AEO, SCHEMA and CSV tabs. |

## Repo layout

```
+skills/
  b00b_get-shared-skill/         SKILL.md, scripts/
  b01_save-session/              SKILL.md, launch.sh, scripts/
  b02_get-shared-skill/          SKILL.md, boot-skill-prompts/, scripts/
  b12_sponsor-sheet/             SKILL.md, scripts/
  b21_stocks-viewer/             SKILL.md, launch.sh, scripts/
  b30a_scraper-viewer/           SKILL.md, launch.sh, scripts/
```
