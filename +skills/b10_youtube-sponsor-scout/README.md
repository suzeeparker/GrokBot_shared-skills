# youtube-sponsor-scout (b10 tool)

JSON CLI used by the `b10_youtube-sponsor-scout` skill: `node scripts/cli.mjs <command>`.
Keys live in `.env` next to `package.json` (never synced or printed).

## Topic mode: search until N sponsors have a valid email
The run ledger (`scripts/run-ledger.mjs`, state in `<dir>/run.json`) drives a batch loop:

1. `run-init --dir D --topic T --count N [--order O] [--max-batches K]`
2. `next-batch --dir D` - searches ~50 videos (100 YouTube quota units): the next page of the
   current query via `nextPageToken`, switching to a new query variant after 2 pages or when a
   query runs out. Videos already seen in this run are dropped.
3. Per video: `detect <url>`, Grok Bot verifies, then
   `record --dir D --video <url> --result no-sponsor|rejected|kept [--domain d] [--sponsor name]`.
   A `kept` sponsor must be enriched first with `enrich <domain> --dir D`
   (Hunter is called at most once per domain per run; repeats return `"cached": true`).
4. `run-status --dir D` - `summaryLines`, one chat line per batch in exactly this form:
   `Found X valid emails for Y sponsors in Z YouTube videos` (X = kept videos whose sponsor has a
   valid email in that batch, Y = sponsors verified and sent to Hunter in that batch, Z = videos in that batch that
   matched, i.e. flagged as possible sponsorships and checked: kept + rejected, not no-sponsor); `latestSummaryLine` is the newest one. `detailLines` has the longer per-batch breakdown
   (`Batch 1 - searched 50 videos (...), ... running total 5/8`). Also `done` and `stopReason`.
5. `run-stop --dir D --reason r` - ends the loop early (e.g. Hunter usage limit).

Each kept video whose sponsor has a valid Hunter email counts toward N (the same brand
in 3 videos counts 3 and gets 3 pitches, one per video; Hunter is still called once per domain
and the cached email applies to every video of that brand). Every sponsored
video is still logged to the Sheet and the Page, with or without an email; pitches are
written only for videos whose sponsor has a valid email (`needsPitch` per video /
`pitchesToWrite` in `run-status`).

The loop stops at N (after batch 1 if N is already met), at the batch cap, when the
results run out, or when Hunter itself returns a limit/quota error (lookups then stop).
Cap: `MAX_BATCHES` in `.env`, default 2 and a hard maximum of 2 (`--max-batches 1` allowed),
so a run searches at most ~100 videos (~200 of the 10,000/day YouTube search units).
When it stops short it reports e.g. `batch cap reached (MAX_BATCHES=2): found 7/8 ...`.

Example (N=8): batch 1 - 50 searched, 20 with sponsors, 10 sent to Hunter, 5 valid;
batch 2 - 50 searched, 13 with sponsors, 4 sent to Hunter, 2 valid -> 7/8, cap reached,
14 rows logged, 7 pitches.
Batch lines: `Found 5 valid emails for 10 sponsors in 20 YouTube videos`, then
`Found 2 valid emails for 4 sponsors in 13 YouTube videos`.

## Other commands
`search`, `detect`, `enrich`, `sheet-check`, `append --json`, `row-preview --json`,
`export`, `pipeline-topic`, `pipeline-url` (see `node scripts/cli.mjs` usage).

## Tests
`npm test` (no network; YouTube and Hunter are mocked).
