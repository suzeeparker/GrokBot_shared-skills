// GET /api/stock-watch?tickers=A,B
// Runs the skill's `launch.sh fetch-quotes <range> --json` for each range and returns the
// same shape the Grok Bot adapter writes to data.json.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import FVARS from '../s21_config.js';

const {
  CACHE_TTL_MS, DEFAULT_TICKERS, FETCH_TIMEOUT_MS, INTRADAY_RANGES,
  MAX_TICKERS, SKILL_LAUNCH, TICKER_PATTERN, VALID_RANGES,
} = FVARS;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const launchPath = path.resolve(__dirname, '..', process.env.SKILL_LAUNCH || SKILL_LAUNCH);

class BadRequest extends Error {}

function parseTickers(value) {
  if (value == null || value === '') return [...DEFAULT_TICKERS];
  const list = [...new Set(String(value).split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))];
  if (!list.length) throw new BadRequest('tickers needs a comma-separated list, for example TSLA,NVDA.');
  if (list.length > MAX_TICKERS) throw new BadRequest(`At most ${MAX_TICKERS} tickers.`);
  const bad = list.find((t) => !TICKER_PATTERN.test(t));
  if (bad) throw new BadRequest(`Invalid ticker: ${bad}`);
  return list;
}

// fetch-quotes prints pretty JSON that starts on a line that is just "{". A first-run npm ci
// may print before it, so the JSON is taken from that line on.
function parseJson(stdout, range) {
  const lines = stdout.split(/\r?\n/);
  const start = lines.findIndex((line) => line === '{');
  if (start < 0) throw new Error(`fetch-quotes ${range} printed no JSON.`);
  return JSON.parse(lines.slice(start).join('\n'));
}

function runFetch(range, tickers) {
  return new Promise((resolve, reject) => {
    const args = [launchPath, 'fetch-quotes', range, '--json', '--tickers', tickers.join(',')];
    const child = spawn('bash', args, { timeout: FETCH_TIMEOUT_MS });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (err) => reject(new Error(`could not run bash: ${err.message}`)));
    child.on('close', (code) => {
      if (code !== 0) {
        const msg = stderr.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
          .map((s) => s.replace(/^Error:\s*/, '')).pop() || `exit ${code}`;
        return reject(new Error(`fetch-quotes ${range} failed: ${msg}`));
      }
      try {
        resolve(parseJson(stdout, range));
      } catch (err) {
        reject(new Error(`fetch-quotes ${range} printed invalid JSON: ${err.message}`));
      }
    });
  });
}

// "2026-11-16T10:15:00-05:00" -> "2026-11-16T10:15" (1D, 1W) or "2026-11-16" (others).
const trimTime = (t, range) => String(t).slice(0, INTRADAY_RANGES.includes(range) ? 16 : 10);

function toRangeData(json, range, tickers) {
  const byTicker = {};
  for (const q of json.quotes || []) byTicker[String(q.ticker).toUpperCase()] = q;
  const out = {};
  for (const t of tickers) {
    const q = byTicker[t];
    if (!q) throw new Error(`fetch-quotes ${range} returned no quote for ${t}.`);
    const points = (q.series || []).map((p) => [trimTime(p.t, range), p.c]);
    if (!points.length) throw new Error(`${t}: empty ${range} series.`);
    out[t] = {
      name: q.name || t,
      last: q.last,
      prevClose: q.prevClose,
      change: q.change,
      changePct: q.changePct,
      points,
    };
  }
  return out;
}

async function buildStockWatch(tickers) {
  // The first call runs alone: on a fresh clone launch.sh runs npm ci, and several npm ci runs
  // at once corrupt node_modules. The other ranges then run in parallel.
  const first = await runFetch(VALID_RANGES[0], tickers);
  const rest = await Promise.all(VALID_RANGES.slice(1).map((range) => runFetch(range, tickers)));
  const jsons = [first, ...rest];
  const ranges = {};
  const asOfs = [];
  VALID_RANGES.forEach((range, i) => {
    ranges[range] = toRangeData(jsons[i], range, tickers);
    if (jsons[i].asOf) asOfs.push(jsons[i].asOf);
  });
  return {
    title: `Stock Watch: ${tickers.join(', ')}`,
    tickers,
    asOf: asOfs.sort().pop() || '',
    ranges,
  };
}

// Cache by ticker list. Concurrent requests share one in-flight build.
const cache = new Map();

function getStockWatch(tickers) {
  const key = tickers.join(',');
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.promise;
  const promise = buildStockWatch(tickers);
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => { if (cache.get(key)?.promise === promise) cache.delete(key); });
  return promise;
}

export const stockWatchRouter = Router();

stockWatchRouter.get('/stock-watch', async (req, res) => {
  try {
    const tickers = parseTickers(req.query.tickers);
    res.json(await getStockWatch(tickers));
  } catch (err) {
    if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
    console.error(`  Error: ${err.message}`);
    res.status(502).json({ error: err.message });
  }
});
