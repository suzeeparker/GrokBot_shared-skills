// Run ledger for b10 topic mode: batch loop until N sponsors have a valid Hunter email.
// State lives in <dir>/run.json so every CLI call (one per step) shares it.
// Pure logic takes injected searchFn / enrichFn, so tests can mock YouTube and Hunter.
import fs from "node:fs";
import path from "node:path";

export const DEFAULT_MAX_BATCHES = 2; // also the hard maximum (the user: never more than 2 batches)
export const HARD_MAX_BATCHES = 2;
export const BATCH_SIZE = 50;
export const PAGES_PER_QUERY = 2; // pages of one query before switching to the next query variant
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (v) => typeof v === "string" && EMAIL_RE.test(v.trim());
export const cleanDomain = (d) => String(d || "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].trim().toLowerCase();

// Query variants tried in order once a query runs out of pages (or used PAGES_PER_QUERY pages).
export function queryVariants(topic, order = "relevance") {
  const t = String(topic).trim();
  const list = [
    { q: t, order },
    { q: `${t} sponsored`, order },
    { q: t, order: order === "viewCount" ? "date" : "viewCount" },
    { q: `${t} review`, order },
    { q: `${t} tutorial`, order },
    { q: t, order: order === "date" ? "relevance" : "date" },
    { q: `best ${t}`, order },
    { q: `${t} explained`, order }
  ];
  const seen = new Set();
  return list.filter((v) => { const k = `${v.q}|${v.order}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

export function resolveMaxBatches(opt, env = process.env) {
  const raw = opt ?? env.MAX_BATCHES;
  if (raw === undefined || raw === "") return DEFAULT_MAX_BATCHES;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > HARD_MAX_BATCHES) throw new Error(`MAX_BATCHES / --max-batches must be an integer 1-${HARD_MAX_BATCHES}`);
  return n;
}

const ledgerPath = (dir) => path.join(path.resolve(dir), "run.json");
export function loadLedger(dir) {
  const p = ledgerPath(dir);
  if (!fs.existsSync(p)) throw new Error(`no run ledger at ${p}; run 'run-init' first`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
}
export function saveLedger(dir, L) {
  fs.mkdirSync(path.resolve(dir), { recursive: true });
  const p = ledgerPath(dir), tmp = p + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(L, null, 2));
  fs.renameSync(tmp, p);
}

export function newLedger({ topic, count, order = "relevance", maxBatches = DEFAULT_MAX_BATCHES, now = new Date() }) {
  if (!topic || !String(topic).trim()) throw new Error("topic is required");
  return {
    topic: String(topic).trim(), target: count, order, maxBatches, batchSize: BATCH_SIZE,
    createdAt: now.toISOString(), queries: queryVariants(topic, order), queryIndex: 0, pagesOnQuery: 0, pageToken: "",
    seen: [], batches: [], videos: {}, hunter: {}, hunterLimit: "", stopped: false, stopReason: ""
  };
}

// Kept videos whose sponsor has a valid Hunter email (what counts toward N). The same brand in
// several videos counts once per video, since each video gets its own pitch.
export function validVideos(L) {
  return Object.values(L.videos).filter((v) => v.result === "kept" && v.validEmail);
}
// Distinct sponsor domains with a valid email (informational only).
export function validDomains(L) {
  return [...new Set(validVideos(L).map((v) => v.brandDomain))];
}

export function batchSummary(L, b) {
  const vids = Object.values(L.videos).filter((v) => v.batch === b.no);
  const flagged = vids.filter((v) => v.result === "kept" || v.result === "rejected").length;
  const kept = vids.filter((v) => v.result === "kept");
  const valid = kept.filter((v) => v.validEmail).length;
  return {
    batch: b.no, query: b.query, order: b.order, videosSearched: b.returned, newVideos: b.newVideos,
    videosChecked: vids.length, videosWithSponsors: flagged, sponsorsSentToHunter: kept.length,
    hunterLookups: b.hunterLookups || 0, validEmails: valid, validEmailSponsors: valid, runningTotal: b.runningTotalAfter ?? null
  };
}

export function batchChatLine(s) {
  return `Found ${s.validEmailSponsors} valid emails for ${s.sponsorsSentToHunter} sponsors in ${s.videosWithSponsors} YouTube videos`;
}

export function status(L) {
  const valid = validVideos(L).length;
  const kept = Object.values(L.videos).filter((v) => v.result === "kept");
  let running = 0;
  const batches = L.batches.map((b) => {
    for (const v of Object.values(L.videos)) {
      if (v.batch === b.no && v.result === "kept" && v.validEmail) running++;
    }
    const s = batchSummary(L, { ...b, runningTotalAfter: running });
    // The exact chat line the user wants after every batch: X kept videos with a valid email, Y verified sponsors sent to
    // Hunter, Z videos that matched (flagged as possible sponsorships: kept + rejected, not no-sponsor).
    s.line = batchChatLine(s);
    s.detail = `Batch ${s.batch} - searched ${s.videosSearched} videos ("${s.query}", ${s.order}; ${s.newVideos} new), ` +
      `found ${s.videosWithSponsors} with sponsors, ${s.sponsorsSentToHunter} sponsors sent to Hunter.io ` +
      `(${s.hunterLookups} new lookups), ${s.validEmails} valid emails; running total ${running}/${L.target}`;
    return s;
  });
  const targetReached = valid >= L.target;
  const sponsors = kept.map((v) => {
    const needsPitch = !!v.validEmail; // one pitch per kept video with a valid email
    return { videoId: v.videoId, videoUrl: v.videoUrl, videoTitle: v.title, channelTitle: v.channelTitle, viewCount: v.viewCount,
      sponsorName: v.sponsorName, brandDomain: v.brandDomain, contactEmail: v.contactEmail || "", validEmail: !!v.validEmail, needsPitch, batch: v.batch };
  });
  return {
    topic: L.topic, target: L.target, maxBatches: L.maxBatches, batchesUsed: L.batches.length,
    validEmailSponsors: valid, validEmailDomains: validDomains(L).length, sponsorsLogged: kept.length, sponsorsWithoutEmail: kept.filter((v) => !v.validEmail).length,
    hunterLookups: Object.keys(L.hunter).length, hunterLimit: L.hunterLimit || "", targetReached,
    pitchesToWrite: sponsors.filter((x) => x.needsPitch).length, sponsors,
    done: targetReached || L.stopped, stopReason: targetReached ? `target reached (${valid}/${L.target} sponsors with valid emails)` : L.stopReason,
    batches, summaryLines: batches.map((b) => b.line), latestSummaryLine: batches.length ? batches[batches.length - 1].line : "",
    detailLines: batches.map((b) => b.detail)
  };
}

// Runs the next search batch, or returns { stop: true } with the reason.
export async function nextBatch(L, searchFn) {
  const st = status(L);
  if (st.targetReached) return { stop: true, reason: st.stopReason, status: st };
  if (L.stopped) return { stop: true, reason: L.stopReason, status: st };
  if (L.batches.length >= L.maxBatches) {
    L.stopped = true;
    L.stopReason = `batch cap reached (MAX_BATCHES=${L.maxBatches}): found ${st.validEmailSponsors}/${L.target} sponsors with valid emails`;
    return { stop: true, reason: L.stopReason, status: status(L) };
  }
  const seen = new Set(L.seen);
  while (L.queryIndex < L.queries.length) {
    const q = L.queries[L.queryIndex];
    const res = await searchFn(q.q, L.batchSize, q.order, L.pageToken || "");
    const fresh = (res.videos || []).filter((v) => v.videoId && !seen.has(v.videoId));
    const no = L.batches.length + 1;
    L.batches.push({ no, query: q.q, order: q.order, pageToken: L.pageToken || "", returned: res.videos?.length || 0, newVideos: fresh.length, hunterLookups: 0 });
    L.pagesOnQuery += 1;
    if (res.nextPageToken && L.pagesOnQuery < PAGES_PER_QUERY) L.pageToken = res.nextPageToken;
    else { L.queryIndex += 1; L.pagesOnQuery = 0; L.pageToken = ""; }
    for (const v of fresh) {
      L.seen.push(v.videoId);
      L.videos[v.videoId] = { batch: no, videoId: v.videoId, videoUrl: v.videoUrl, title: v.title, channelTitle: v.channelTitle,
        viewCount: v.viewCount, hasSponsorHint: !!v.hasSponsorHint, result: "pending" };
    }
    if (fresh.length > 0 || L.batches.length >= L.maxBatches) {
      return { stop: false, batch: no, query: q.q, order: q.order, videosSearched: res.videos?.length || 0, newVideos: fresh.length,
        videos: fresh.map((v) => ({ videoId: v.videoId, videoUrl: v.videoUrl, title: v.title, channelTitle: v.channelTitle, viewCount: v.viewCount, hasSponsorHint: !!v.hasSponsorHint })) };
    }
    // a page with nothing new still used a batch; loop to the next query/page within the cap
  }
  L.stopped = true;
  L.stopReason = `no more search results (all ${L.queries.length} query variants used) with ${st.validEmailSponsors}/${L.target} sponsors with valid emails`;
  return { stop: true, reason: L.stopReason, status: status(L) };
}

// Only a real Hunter limit/quota answer stops lookups; anything else is reported as an error.
export const isHunterLimitError = (msg) => /\b429\b|\(402\)|\(403\)|rate.?limit|usage limit|quota|plan.*(limit|reached)|too many requests|no more (requests|searches|credits)/i.test(String(msg));

// Hunter lookup, at most once per domain per run.
export async function enrichOnce(L, domain, enrichFn) {
  const d = cleanDomain(domain);
  if (!d) throw new Error("domain is required");
  if (L.hunter[d]) return { ...L.hunter[d].result, cached: true, validEmail: L.hunter[d].validEmail };
  const none = { domain: d, primaryDecisionMaker: null, alternativeContacts: [] };
  if (L.hunterLimit) { L.hunter[d] = { at: new Date().toISOString(), validEmail: false, result: none, skipped: true }; return { ...none, cached: false, validEmail: false, hunterLimitReached: true, hunterError: L.hunterLimit }; }
  let result;
  try { result = await enrichFn({ domain: d }); }
  catch (e) {
    const msg = String(e?.message || e);
    if (!isHunterLimitError(msg)) throw e;
    L.hunterLimit = msg; L.stopped = true; L.stopReason = `Hunter.io limit reached (${msg}); Hunter lookups stopped`;
    L.hunter[d] = { at: new Date().toISOString(), validEmail: false, result: none, skipped: true };
    return { ...none, cached: false, validEmail: false, hunterLimitReached: true, hunterError: msg };
  }
  const validEmail = isValidEmail(result?.primaryDecisionMaker?.email);
  L.hunter[d] = { at: new Date().toISOString(), validEmail, result };
  const cur = L.batches[L.batches.length - 1];
  if (cur) cur.hunterLookups = (cur.hunterLookups || 0) + 1;
  return { ...result, cached: false, validEmail };
}

// Records Grok Bot's verdict for one video: no-sponsor | rejected | kept (kept needs a domain already enriched).
export function recordVideo(L, { video, result, domain, sponsorName, reason = "" }) {
  const id = Object.keys(L.videos).find((k) => k === video || L.videos[k].videoUrl === video) ||
    (String(video).match(/[?&]v=([\w-]{11})/) || [])[1];
  if (!id || !L.videos[id]) throw new Error(`video ${video} is not in this run's batches`);
  if (!["no-sponsor", "rejected", "kept"].includes(result)) throw new Error("--result must be no-sponsor|rejected|kept");
  const v = L.videos[id];
  v.result = result; v.reason = reason;
  if (result === "kept") {
    const d = cleanDomain(domain);
    if (!d) throw new Error("--domain is required for a kept sponsor");
    if (!L.hunter[d]) throw new Error(`run 'enrich ${d} --dir ...' before recording it as kept`);
    v.brandDomain = d; v.sponsorName = sponsorName || d; v.validEmail = L.hunter[d].validEmail;
    v.contactEmail = L.hunter[d].validEmail ? L.hunter[d].result.primaryDecisionMaker.email : "";
  }
  const st = status(L);
  return { video: id, result, validEmail: !!v.validEmail, validEmailSponsors: st.validEmailSponsors, target: L.target, targetReached: st.targetReached };
}
