---
name: b10_youtube-sponsor-scout
description: >-
  Use when the user gives a YouTube URL or a topic and wants to find the videos'
  sponsors, look up sponsor decision-maker contacts on Hunter.io, draft
  3-sentence sponsor pitches, or log sponsors to their Google Sheet.
---
# b10_youtube-sponsor-scout

Finds the sponsors in YouTube videos, either for a single URL or for the top N videos on a topic. It then looks up a decision-maker contact on Hunter.io, drafts a 3-sentence outreach pitch, and appends every run's rows to the user's Google Sheet. Every API call goes through one CLI that prints JSON. Grok Bot reviews that JSON, checks the sponsor, and writes the pitch. Don't call the APIs any other way.

## Step 0: Update (every run)
Run `git -C /workspace/GrokBot_shared-skills pull --ff-only` (clone https://github.com/suzeeparker/GrokBot_shared-skills.git there first if it's missing). Then recopy this skill's tool files from `/workspace/GrokBot_shared-skills/+skills/b10_youtube-sponsor-scout/` to `/workspace/agent-tools/youtube-sponsor-scout/` (`package.json`, `README.md`, `scripts/`), never `.env`. If `package.json` changed, run `npm install`. If the pull fails, say so in one line and go on with the files as they are.

## Step 1: Setup check (every run)
```
cd /workspace/agent-tools/youtube-sponsor-scout
test -f .env || echo "MISSING .env"
test -d node_modules || npm install
```
- If `package.json` changed in the PULL, run `npm install` as well.
- Then make sure every key is in `.env` by running these setup skills in this order, each with `TOOL=/workspace/agent-tools/youtube-sponsor-scout`. Each one checks `.env` first and only asks the user for something when an entry is missing or broken. When everything is already set, this is five quick checks with no questions. A missing `.env` is fine, since the first skill that saves a value creates it (chmod 600).
  1. `b03_youtube-key`: `YOUTUBE_API_KEY` (the CLI falls back to `GEMINI_API_KEY` or `GOOGLE_API_KEY` when it's missing)
  2. `b04_hunter-key`: `HUNTER_API_KEY`
  3. `b05_gmail-workspace-account`: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN` (the user's own Google sign-in, used by b12 to create the sheet in their Drive)
  4. `b06_sheets-service-account` with `SA_NAME=sponsor-scout` and `SHEET_BY_CALLER` set: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` (what the CLI uses to write rows)
  5. `b12_sponsor-sheet`: `GOOGLE_SHEETS_SPREADSHEET_ID` (creates the sheet with the Sponsors tab and headers, shared with the service account, or checks the existing one)

  Optional `.env` setting: `MAX_BATCHES` (default 2, and 2 is the hard maximum; 1 is allowed), the most search batches per topic run; it's not a secret and needs no setup skill.
  If a setup skill can't finish, report what it said and stop the run. Items 3 to 5 only matter for logging to the sheet; if the user wants results without the sheet this time, skip them and Step 8.
- Never print, quote, or copy any `.env` value. The CLI loads `.env` from its own folder, so the cwd doesn't matter.

Below, `CLI` means `node /workspace/agent-tools/youtube-sponsor-scout/scripts/cli.mjs`. Every command prints JSON. On success, `search`, `detect`, and `enrich` print their result with no `ok` field, while `sheet-check` and `append` include `"ok": true`. On failure every command prints `{"ok": false, "error": ...}` and exits non-zero (exit 2 means bad arguments). If you get an error, report it word for word and stop that step. Don't retry with changed inputs.

## Step 2: Inputs (ask only for what's missing)
- Mode: a single `<url>`, or a `<topic>` with a count `N` (default 5, max 50) and an order (`relevance` by default; also `viewCount`, `date`, `rating`).
- Count: in topic mode, if the user didn't give a count, ask in one plain chat line: `No count given. Is the default of 5 OK, or enter a different number?` Ask it in the same message as the channel-name line below, so it is one message with two lines (count line first). A reply of "ok" or "yes" (or one that only answers the channel line) means 5; a number from 1 to 50 is the new count. Don't ask in URL mode or when they gave a count.
- For pitches: the user's channel name, saved in `/workspace/agent-tools/youtube-sponsor-scout/channel.json` as `{"channelName": "", "updatedAt": ""}`. Ask exactly once per run, as one plain chat line (no card, widget or form): `Channel name: <saved name>. Reply with a new name, or "ok" to keep it.` If none is saved, use `Channel name: (none yet). Reply with your channel name, or "ok" to leave it blank.` A reply of "ok" keeps the saved value; any other reply is the new name. Save it to `channel.json` (create it if missing) with `updatedAt` set to now in America/New_York, and use it in sentence 2. Never copy `channel.json` into the repo; it is the user's own data. Don't ask for niche or audience numbers: write sentence 2 about the channel and its audience in general terms, with no bracketed placeholders and no numbers; never make numbers up. If the name is blank, say "my channel".

## Step 3: Search in batches until N sponsors have a valid email (topic mode)
Goal: `N` kept sponsored videos (Step 4) whose sponsor has a valid contact email from Hunter (Step 5), in at most 2 batches. Only those count toward `N`, one per video (see Counting below). Every sponsored video is still kept and logged to the Sheet and the Page, with or without an email; nothing found is dropped. Pitches are written only for videos whose sponsor has a valid email, one per video (Step 6).

Example, looking for 8: batch 1 searched 50 videos, 20 had sponsors, 10 verified sponsors went to Hunter.io, 5 had valid emails; batch 2 searched 50 more, 13 had sponsors, 4 went to Hunter, 2 had valid emails. After each batch the chat line is `Found 5 valid emails for 10 sponsors in 20 YouTube videos`, then `Found 2 valid emails for 4 sponsors in 13 YouTube videos` (Z is the videos that matched, not the 50 searched). The run stops at the 2-batch cap with 7/8: 14 videos go to the Sheet and the Page, and 7 pitches are written. Never write to the Sheet in this step. Each search costs 100 YouTube quota units whatever it returns (the daily quota is 10,000), so never search one video at a time.

The CLI keeps the run's state in `$DIR/run.json` (the run ledger): the batches, the seen `videoId`s, every video's verdict, and every Hunter result. Set `DIR` first (Step 7.3) and pass `--dir $DIR` to every command below.

1. Start the run: `CLI run-init --dir $DIR --topic "<topic>" --count <N> --order <order>`. The batch cap is `MAX_BATCHES` from the tool's `.env` (default 2; 2 is a hard maximum, the CLI refuses anything higher; about 50 videos and 100 search units per batch). Pass `--max-batches 1` only when the user asks for a single batch.
2. Get a batch: `CLI next-batch --dir $DIR`. It searches about 50 videos: the next page of the current query (via `nextPageToken`), and after two pages, or when a query runs out, the next query variant (`<topic> sponsored`, a different order, `<topic> review`, `<topic> tutorial`, and so on). It already drops videos seen in earlier batches. If it returns `"stop": true`, go to step 5. If batch 1 already reached `N`, there is no batch 2.
3. Go down `videos` in order, one at a time (never in chunks): `CLI detect "<url>"`, then verify (Step 4), then record the verdict:
   - no sponsor in the video: `CLI record --dir $DIR --video <url> --result no-sponsor`
   - flagged but rejected in Step 4: `CLI record --dir $DIR --video <url> --result rejected --reason "<one line>"`
   - verified sponsor: first `CLI enrich <domain> --dir $DIR` (Step 5), then `CLI record --dir $DIR --video <url> --result kept --domain <domain> --sponsor "<name>" --reason "<one line>"`. Keep it whether or not Hunter found an email.
   Each `record` returns `validEmailSponsors` and `targetReached`. Stop going through videos as soon as `targetReached` is true.
4. After every batch, including the last one (when `targetReached` turned true, or the batch was the last before the cap), run `CLI run-status --dir $DIR` and post its `latestSummaryLine` (the newest `summaryLines` entry) in the chat as one line, exactly as given, for example `Found 5 valid emails for 10 sponsors in 20 YouTube videos`. X is the kept videos in that batch whose sponsor has a valid email (the same brand in 3 videos counts 3), Y the sponsored videos verified (sent to Hunter) in that batch, and Z the videos in that batch that matched the search criteria: the ones `detect` flagged as possible sponsorships (`hasSponsor: true`) and you checked in Step 4, both `kept` and `rejected`, not `no-sponsor` and not the total searched (that stays in `detailLines`). Don't reword it or add to it. Then, if `targetReached` is still false, go back to step 2.
5. Finish: `CLI run-status --dir $DIR`. Its `stopReason` says why the loop ended: `target reached`, `batch cap reached (MAX_BATCHES=2): found 7/8 sponsors with valid emails`, `no more search results`, `Hunter.io limit reached (...)`, or the reason given to `run-stop`. If it stopped short of `N`, tell the user `found X/N` and that the 2-batch cap was reached (or the other reason). Never search past the cap, even if the user's N isn't met. `run-status` also returns `sponsors` (every kept video, the rows for `rows.json`), `needsPitch` per sponsor, and `pitchesToWrite`.

Counting: `N` counts kept videos whose sponsor has a valid email, not distinct brands. The same brand in 3 different videos (usually on different channels) counts 3 and gets 3 pitches, because each pitch refers to its own video, channel and quote; all 3 videos are logged. A Hunter lookup still happens at most once per domain per run: `enrich --dir` returns the saved result with `"cached": true` for a repeat, and that cached contact and email apply to every video of that brand. `run-status` also reports `validEmailDomains` (distinct brands) for information only.

URL mode: skip the ledger and the loop. Run `CLI detect "<url>"` once, verify, and `CLI enrich <domain>`. If there is no verified sponsor, say so and stop. If Hunter finds no email, still log and show the sponsor with empty contact fields, and write no pitch.

Do **not** use `pipeline-topic` or `pipeline-url` for the main path; they can write to the Sheet or spend Hunter credits unless both `--no-sheet` and `--no-enrich` are set, and they don't loop. If you do call a pipeline, always pass both `--no-sheet` and `--no-enrich`.

## Step 4: Verify each sponsor (Grok Bot does this)
The CLI's sponsor detection is a heuristic and often gets it wrong. Check every `detect` result with `"hasSponsor": true` yourself against the returned `description`, `chapters`, `extractedQuote`, and `transcriptExcerpt`. Captions often come back empty, so the description is the main evidence.
- Keep a result only when there's an explicit paid integration, such as "sponsored by", "#sponsored", "thanks to X for sponsoring", or a sponsor chapter, together with that brand's link.
- Reject:
  - the creator's own products, courses, newsletters, or company links (for example, IBM Technology linking to ibm.biz);
  - plain affiliate or gear lists;
  - social links;
  - YouTube's programmatic pre-roll ads;
  - marketplace or platform domains that aren't the sponsor's own site (for example `wordpress.org` for a WordPress plugin, `chrome.google.com` for an extension). Use the sponsor's own domain if the description gives one; otherwise reject it with that reason.
- Fix the sponsor name (for example `Gohighlevel` becomes `GoHighLevel`) and the root domain: strip the protocol, `www.`, the path, and the query. If there's a sponsor chapter, use its time range; otherwise put `unknown`. Don't keep the CLI's default `00:00 - 01:30`.
- Record a one-line reason for every keep or reject.

## Step 5: Enrich (automatic, no approval; runs inside the Step 3 loop)
For each verified sponsor domain, call `CLI enrich <domain> --dir $DIR` as soon as the sponsor is verified in Step 3 (in URL mode, without `--dir`). Never ask before enriching, whatever the number of domains. The ledger makes sure Hunter is called at most once per domain per run. Don't limit or ration Hunter lookups. Only if Hunter itself returns a limit or quota error (HTTP 429, usage limit, quota, or plan limit), `enrich --dir` answers `"hunterLimitReached": true` with the error, stops all further Hunter calls, and ends the loop (`stopReason` starts `Hunter.io limit reached`). Record that sponsor as `kept` (no email), finish the run with what was found, and tell the user Hunter's limit was reached, quoting its error. Any other enrich error is reported word for word as usual.
- The CLI already ranks contacts, putting titles that mention partnerships, influencer, creator, brand, growth, or CMO first. Use `primaryDecisionMaker` (its `fullName`, `position`, `email`, `confidence`), which is the top-ranked contact. List up to four runners-up from `alternativeContacts` only in the chat reply, not in the Sheet.
- `validEmail` in the `enrich` output says whether `primaryDecisionMaker.email` is a real address. If it's false (no contact, or no email), the sponsor is still kept, logged, and shown with empty contact fields ("none found" on the Page); it just doesn't count toward `N` and gets no pitch.
- Never guess an email address from `emailPattern`.

## Step 6: Write the pitch (Grok Bot writes it; exactly 3 sentences)
Write one pitch for every kept video whose sponsor has a valid email (`needsPitch: true` per video in `run-status`; `pitchesToWrite` is the total). When the same brand appears in several videos, write a separate pitch for each video: each one names that video's channel (`channelTitle`) and points to that video's own quote (`extractedQuote`) or angle, so no two pitches are copies. The contact and email are the brand's cached Hunter result in every one. Videos whose sponsor has no valid email get `pitch: ""` in `rows.json`; they are still logged and shown.
1. Acknowledge the recent integration in this video, naming its channel and pointing to this video's specific quote or angle, and compliment how the brand positions itself.
2. Tie the product's value to the demographics and engagement of the user's channel.
3. End with an easy call to action: a 5-minute chat, or an offer to send the media kit.

Rules:
- No sales clichés and no filler adjectives.
- Use the contact's first name, or "Hi there" if there's none.
- Only use facts from the JSON or from the user.
- Write a subject line that names the sponsor, such as "A sponsorship idea for HeyGen". Never put the user's channel or any placeholder in it.
- Pitches are never emailed. Offer them as draft cards only if the user asks.

## Step 7: Present and save
1. Build `rows.json`, an array with one object per verified sponsor, that is, every video recorded `kept` in `run.json`, with or without an email, in the order they were found:
   - keys: `searchedFor`, `resultNo`, `videoTitle`, `channelTitle`, `viewCount`, `videoUrl`, `sponsorName`, `brandDomain`, `timestamp`, `extractedQuote`, `contactName`, `contactEmail`, `contactTitle`, `pitch`;
   - `searchedFor` is the topic exactly as the user typed it (in URL mode, the video URL); `resultNo` is the sponsor's number in this run, 1 upward in `rows.json` order (it can go past N when some sponsors have no email); `viewCount` is a number;
   - optional key: `status` (defaults to `Scouted - Ready to Pitch`);
   - for missing values, use `""`.
2. Don't post the summary table or the pitches in the chat. They go on the Youtube Sponsor Scout page (Step 9). In the chat, keep it to a few short lines: the per-batch lines `Found X valid emails for Y sponsors in Z YouTube videos` (the `summaryLines` from `run-status`, in batch order, exactly as given; they were also posted after each batch in Step 3.4), `found X/N` sponsors with valid emails and the `stopReason` (say the 2-batch cap was reached when it was), how many videos were logged and how many pitches were written, the contact per sponsor, one line naming the sponsors logged without an email, and up to four `alternativeContacts` runners-up.
3. Save working files only (no `sponsors.md`, no `sponsors.csv`):
   - Topic: `DIR=/workspace/youtube-sponsors/<topic_slug>_<yymmdd>/`
   - URL: `DIR=/workspace/youtube-sponsors/url_<videoId>_<yymmdd>/`
   - `topic_slug` is the topic in lowercase with each run of non-alphanumerics turned into a single `-`; `yymmdd` is today's date in America/New_York.
   - Create `DIR` before Step 3; `run.json` (the ledger) and `rows.json` both live there. Do **not** run `CLI export`.

## Step 8: Google Sheet (every run, automatic)
The user wants every run's rows in the Sheet; don't ask first. Rows are added after the rows already there; never clear, overwrite, or reorder existing rows.
1. Run `CLI sheet-check` (read-only). It must return `"auth": "ok"`, a `url`, and `"headerMatches": true`; if not, report the error (or the `header` it found next to `expectedHeader`) and stop this step. The Sheet has 16 columns A:P: Searched For, No., Video URL, Views, Video Timestamp, Brand Domain, Sponsor Name, Decision Maker Name, Job Title, Contact Email, Extracted Quote, Outreach Pitch, Channel, Logged At, Status, Video Title.
2. Append all rows in `rows.json` (every verified sponsor, with or without a contact): `CLI append --json $DIR/rows.json`.
3. Append once per run. Never append the same `rows.json` twice; after a successful append, write `$DIR/appended.txt` with the time and `updatedRange`, and skip the append if that file already exists.
4. Report `appended`, each `updatedRange`, and the Sheet link from `sheet-check` as a Markdown link labeled **Sponsors sheet** (use the `url` field). Never invent the link.
5. If the append fails, report the error word for word and stop; don't retry on your own.

## Step 9: Youtube Sponsor Scout page (every run, automatic)
The user wants a Page at the end of every run; don't ask first, and don't wait for them to ask. Load the Cursor-managed `canvas` skill with Skill first, then:
1. Read `/workspace/agent-tools/youtube-sponsor-scout/scripts/results-page.canvas.tsx`. Copy it as is and replace **only** the block between `// ==== DATA (replace per run) ====` and `// ==== END DATA ====`. Never change the layout below it; if it needs a change, change the template file and test it.
   - `TITLE`: `Youtube Sponsor Scout: <topic>`, or `Youtube Sponsor Scout: <video title>` in URL mode.
   - `SUMMARY`: one sentence: found X/N sponsored videos with valid emails (X pitches, one per video, even when a brand repeats), how many more sponsored videos logged without one, for which topic or video, and the date (America/New_York).
   - `SHEET_URL`: the `url` from `CLI sheet-check`, and `LOGGED_AT`: the append time with an EDT/EST label. Both `""` if Step 8 was skipped or failed.
   - `WHAT_HAPPENED`: 3 to 9 plain one-line bullets: one per batch, in batch order, each exactly the `run-status` `summaryLines` entry (for example `Found 5 valid emails for 10 sponsors in 20 YouTube videos`), why the loop stopped (`stopReason`), the main reasons videos were rejected, which sponsors have no email, and the sheet rows appended (from `updatedRange`) or why the sheet was skipped. Only facts from this run.
   - `SPONSORS`: one object per row in `rows.json`, in the same order, plus `confidence` (Hunter's `confidence` as a string, `""` if no contact) and `sheetRow` (its row number from `updatedRange`, `""` if not logged). `viewCount` is a number. `pitch` is the full pitch starting `Subject: ...`, then a blank line, then the 3 sentences, or `""` for a sponsor without a valid email.
2. Call `WriteCanvas` with the full source and `title` set to the same `TITLE`. A new run makes a new Page; only overwrite an existing one (by `canvas_id`) when the user asks to redo that run's Page. If the write reports type errors, fix only the DATA block with `EditCanvas` on the draft id.
3. End the run with a message starting `Done:`, the short chat summary from Step 7, the **Sponsors sheet** link, and the Page as a Markdown link labeled with its title, using exactly the `url` that `WriteCanvas` returned.

The Page's Send button only opens the reader's own mail app with the pitch filled in (a `mailto:` link, the same as `scripts/send-pitch-template.html`); this skill never sends the pitch itself.

## Other commands
- `CLI search "<topic>" [--count N] [--order O] [--page-token T]`: lists videos only, with sponsor hints, and returns `nextPageToken` for the next batch.
- `CLI detect "<url>"`: full metadata for one video.
- `CLI enrich <domain> [--dir D]`, `CLI sheet-check`, `CLI append --json <file>`.
- `run-status` also returns `detailLines`, the longer per-batch breakdown including the searched count (`Batch 1 - searched 50 videos (...), found 20 with sponsors, ... running total 5/8`); use it only when the user asks for detail.
- Run ledger (Step 3): `CLI run-init --dir D --topic T --count N [--order O] [--max-batches K]`, `CLI next-batch --dir D`, `CLI record --dir D --video <url|id> --result no-sponsor|rejected|kept [--domain d] [--sponsor name] [--reason r]`, `CLI run-status --dir D`, `CLI run-stop --dir D --reason r`.
- Tests (no network): `npm test` in the tool folder.
- `CLI row-preview --json <file>`: dry run that prints the 16-cell Sheet row for each object in `rows.json` without writing anything.
- `CLI export` exists but this skill must not use it.
