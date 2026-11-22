import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { newLedger, nextBatch, enrichOnce, recordVideo, status, resolveMaxBatches, saveLedger, loadLedger, queryVariants } from "./run-ledger.mjs";

// Fake YouTube: every search returns 50 unique videos and a nextPageToken.
function fakeSearch() {
  let n = 0; const calls = [];
  const fn = async (q, count, order, pageToken) => {
    calls.push({ q, order, pageToken });
    const videos = Array.from({ length: count }, () => { const id = `vid${String(n++).padStart(8, "0")}`; return { videoId: id, videoUrl: `https://www.youtube.com/watch?v=${id}`, title: id, channelTitle: "c", viewCount: 1 }; });
    return { videos, nextPageToken: `tok${calls.length}` };
  };
  return { fn, calls };
}
// Fake Hunter: domains starting with "ok" have a valid email.
function fakeHunter() {
  const calls = [];
  const fn = async ({ domain }) => { calls.push(domain); return { domain, primaryDecisionMaker: domain.startsWith("ok") ? { fullName: "A B", email: `a@${domain}` } : null, alternativeContacts: [] }; };
  return { fn, calls };
}
// Grok Bot's per-batch work: `flagged` videos have sponsors, `kept` verified, `valid` of those with emails.
async function workBatch(L, b, { flagged, kept, valid }, H, tag) {
  let k = 0;
  for (const [i, v] of b.videos.entries()) {
    if (status(L).targetReached) break;
    if (i >= flagged) { recordVideo(L, { video: v.videoUrl, result: "no-sponsor" }); continue; }
    if (k >= kept) { recordVideo(L, { video: v.videoId, result: "rejected", reason: "affiliate list" }); continue; }
    const domain = (k < valid ? "ok-" : "none-") + `${tag}-${k}.com`;
    await enrichOnce(L, domain, H.fn);
    recordVideo(L, { video: v.videoId, result: "kept", domain, sponsorName: domain });
    k++;
  }
}

test("The user's corrected example: N=8, 5 + 2 valid, stops at the 2-batch cap with 7/8, 14 logged, 7 pitched", async () => {
  const S = fakeSearch(), H = fakeHunter();
  const L = newLedger({ topic: "ai tools", count: 8, maxBatches: resolveMaxBatches(undefined, {}) });
  assert.equal(L.maxBatches, 2);
  const b1 = await nextBatch(L, S.fn);
  assert.equal(b1.stop, false); assert.equal(b1.videos.length, 50);
  await workBatch(L, b1, { flagged: 20, kept: 10, valid: 5 }, H, "b1");
  let st = status(L);
  assert.equal(st.validEmailSponsors, 5); assert.equal(st.sponsorsLogged, 10); assert.equal(st.done, false);
  const b2 = await nextBatch(L, S.fn);
  assert.equal(S.calls[1].pageToken, "tok1"); // batch 2 uses nextPageToken
  await workBatch(L, b2, { flagged: 13, kept: 4, valid: 2 }, H, "b2");
  assert.deepEqual(status(L).summaryLines, [
    "Found 5 valid emails for 10 sponsors in 20 YouTube videos",
    "Found 2 valid emails for 4 sponsors in 13 YouTube videos"
  ]);
  assert.equal(status(L).latestSummaryLine, "Found 2 valid emails for 4 sponsors in 13 YouTube videos");
  assert.match(status(L).detailLines[0], /Batch 1 - searched 50 videos .*found 20 with sponsors, 10 sponsors sent to Hunter.io .*5 valid emails; running total 5\/8/);
  assert.match(status(L).detailLines[1], /Batch 2 - searched 50 videos .*found 13 with sponsors, 4 sponsors sent to Hunter.io .*2 valid emails; running total 7\/8/);
  const b3 = await nextBatch(L, S.fn);
  assert.equal(b3.stop, true); assert.match(b3.reason, /batch cap reached \(MAX_BATCHES=2\): found 7\/8/);
  assert.equal(S.calls.length, 2); // never a third search
  st = status(L);
  assert.equal(st.targetReached, false); assert.equal(st.done, true);
  assert.equal(st.sponsors.length, 14);        // 14 rows to the Sheet and Page
  assert.equal(st.sponsorsWithoutEmail, 7);
  assert.equal(st.pitchesToWrite, 7);          // pitches only for valid emails
  assert.equal(st.sponsors.filter((x) => x.needsPitch).every((x) => x.validEmail), true);
});

test("stops after batch 1 when N is already met", async () => {
  const S = fakeSearch(), H = fakeHunter();
  const L = newLedger({ topic: "ai tools", count: 5, maxBatches: 2 });
  const b1 = await nextBatch(L, S.fn);
  await workBatch(L, b1, { flagged: 20, kept: 10, valid: 5 }, H, "b1");
  const st = status(L);
  assert.equal(st.targetReached, true); assert.equal(st.pitchesToWrite, 5);
  // the last batch still gets its chat line; Z counts only the flagged videos checked before N was reached
  assert.deepEqual(st.summaryLines, ["Found 5 valid emails for 5 sponsors in 5 YouTube videos"]);
  assert.equal(st.batches[0].videosSearched, 50);
  const r = await nextBatch(L, S.fn);
  assert.equal(r.stop, true); assert.match(r.reason, /target reached \(5\/5/);
  assert.equal(S.calls.length, 1);
});

test("a Hunter limit error stops lookups and says so; other errors are thrown", async () => {
  const S = fakeSearch();
  const L = newLedger({ topic: "t", count: 3 });
  const b = await nextBatch(L, S.fn);
  let calls = 0;
  const limited = async () => { calls++; throw new Error("Hunter.io API error (429): You have reached your usage limit"); };
  const r = await enrichOnce(L, "ok-a.com", limited);
  assert.equal(r.hunterLimitReached, true); assert.equal(r.validEmail, false);
  recordVideo(L, { video: b.videos[0].videoId, result: "kept", domain: "ok-a.com" }); // still logged, no email
  const r2 = await enrichOnce(L, "ok-b.com", limited);
  assert.equal(r2.hunterLimitReached, true); assert.equal(calls, 1); // no more Hunter calls
  const st = status(L);
  assert.match(st.stopReason, /Hunter.io limit reached/); assert.equal(st.sponsorsLogged, 1); assert.equal(st.pitchesToWrite, 0);
  assert.equal((await nextBatch(L, S.fn)).stop, true);
  const L2 = newLedger({ topic: "t", count: 3 });
  await assert.rejects(enrichOnce(L2, "x.com", async () => { throw new Error("Hunter.io API error (400): bad domain"); }), /bad domain/);
});

test("Hunter is called once per domain; each video of that brand counts toward N and gets its own pitch", async () => {
  const S = fakeSearch(), H = fakeHunter();
  const L = newLedger({ topic: "x", count: 5 });
  const b = await nextBatch(L, S.fn);
  for (const v of b.videos.slice(0, 3)) { await enrichOnce(L, "https://www.OK-same.com/path", H.fn); recordVideo(L, { video: v.videoId, result: "kept", domain: "ok-same.com" }); }
  assert.deepEqual(H.calls, ["ok-same.com"]);
  const st = status(L);
  assert.equal(st.validEmailSponsors, 3); // same brand in 3 videos counts 3 toward N
  assert.equal(st.validEmailDomains, 1);
  assert.equal(st.sponsorsLogged, 3);
  assert.equal(st.batches[0].hunterLookups, 1);
  assert.equal(st.summaryLines[0], "Found 3 valid emails for 3 sponsors in 3 YouTube videos");
  assert.equal(st.pitchesToWrite, 3); // one pitch per video
  assert.deepEqual(st.sponsors.map((x) => [x.needsPitch, x.contactEmail]), Array(3).fill([true, "a@ok-same.com"])); // cached email applies to every video
  assert.equal(new Set(st.sponsors.map((x) => x.videoId)).size, 3);
});

test("batch cap stops the loop and says why", async () => {
  const S = fakeSearch();
  const L = newLedger({ topic: "dry topic", count: 5, maxBatches: 2 });
  for (let i = 0; i < 2; i++) assert.equal((await nextBatch(L, S.fn)).stop, false);
  const r = await nextBatch(L, S.fn);
  assert.equal(r.stop, true); assert.match(r.reason, /batch cap reached \(MAX_BATCHES=2\): found 0\/5/);
  assert.equal(S.calls.length, 2);
  assert.deepEqual(S.calls.map((c) => c.q), ["dry topic", "dry topic"]);
});

test("no more results stops with a reason; overlapping videos are skipped", async () => {
  const L = newLedger({ topic: "t", count: 5 });
  const same = async () => ({ videos: [{ videoId: "aaaaaaaaaaa", videoUrl: "u" }], nextPageToken: null });
  const r1 = await nextBatch(L, same);
  assert.equal(r1.newVideos, 1);
  const r2 = await nextBatch(L, same); // the next page repeats the same video and uses the last batch
  assert.equal(r2.stop, false); assert.equal(r2.newVideos, 0);
  assert.equal(L.batches.length, 2);
  const r3 = await nextBatch(L, same);
  assert.equal(r3.stop, true); assert.match(r3.reason, /batch cap/);
  const L2 = newLedger({ topic: "t", count: 5, maxBatches: 2 });
  L2.queries = L2.queries.slice(0, 1);
  const empty = async () => ({ videos: [], nextPageToken: null });
  const e = await nextBatch(L2, empty);
  assert.equal(e.stop, true); assert.match(e.reason, /no more search results/);
});

test("kept needs an enrich first; MAX_BATCHES env and option", async () => {
  const L = newLedger({ topic: "t", count: 1 });
  await nextBatch(L, fakeSearch().fn);
  assert.throws(() => recordVideo(L, { video: L.seen[0], result: "kept", domain: "a.com" }), /enrich/);
  assert.equal(resolveMaxBatches(undefined, {}), 2);
  assert.equal(resolveMaxBatches(undefined, { MAX_BATCHES: "1" }), 1);
  assert.equal(resolveMaxBatches("2", { MAX_BATCHES: "1" }), 2);
  assert.throws(() => resolveMaxBatches("3", {}), /1-2/); // 2 is a hard maximum
  assert.throws(() => resolveMaxBatches(undefined, { MAX_BATCHES: "6" }));
  assert.throws(() => resolveMaxBatches("0", {}));
  assert.ok(queryVariants("t", "relevance").length >= 6);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "b10-")); saveLedger(dir, L);
  assert.equal(loadLedger(dir).topic, "t");
});
