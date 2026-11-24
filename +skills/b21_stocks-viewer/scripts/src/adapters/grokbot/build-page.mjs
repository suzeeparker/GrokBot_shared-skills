// Grok Bot adapter: build the Stock Watch Page source (.canvas.tsx) from fetch-quotes --json.
// Runs bash <skill>/launch.sh fetch-quotes <range> --json for 1D, 1W, 1M, 6M and 1Y, then fills
// stock-watch.tpl.tsx. It does not publish the Page; Grok Bot does that (see GROKBOT.md).
// Uses node: modules only.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_TICKERS, VALID_RANGES } from '../../../b21_config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(HERE, '..', '..', '..', '..');
const LAUNCH = path.join(SKILL_DIR, 'launch.sh');
const TEMPLATE = path.join(HERE, 'stock-watch.tpl.tsx');
const DEFAULT_OUT = path.join(os.homedir(), 'b21-stocks-page');
const PAGE_FILE = 'stock-watch.canvas.tsx';
const DATA_FILE = 'data.json';
const INTRADAY = new Set(['1D', '1W']);

class BuildError extends Error {}

const log = (msg = '') => console.log(msg ? `  ${msg}` : '');

function printHelp() {
  log('Usage: node build-page.mjs [--tickers A,B] [--out <folder>] [-h|--help]');
  log();
  log('Build the Stock Watch Page source for Grok Bot from b21 fetch-quotes.');
  log(`Runs fetch-quotes --json for ${VALID_RANGES.join(', ')} and writes ${PAGE_FILE}`);
  log(`and ${DATA_FILE} to the output folder. It does not publish the Page.`);
  log();
  log(`  --tickers A,B   Tickers to chart. Default: ${DEFAULT_TICKERS.join(',')}`);
  log(`  --out <folder>  Output folder, outside the skill. Default: ${DEFAULT_OUT}`);
  log();
  log('Example: node build-page.mjs --out /workspace/b21-stocks-page');
}

function parseTickers(value) {
  const list = String(value ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
  if (!list.length) throw new BuildError('--tickers needs a comma-separated list, for example TSLA,NVDA.');
  return list;
}

function parseArgs(argv) {
  const o = { tickers: [...DEFAULT_TICKERS], out: DEFAULT_OUT, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new BuildError(`${a} needs a value.`);
      i += 1;
      return argv[i];
    };
    if (a === '-h' || a === '--help') o.help = true;
    else if (a === '--tickers') o.tickers = parseTickers(next());
    else if (a.startsWith('--tickers=')) o.tickers = parseTickers(a.slice(10));
    else if (a === '--out') o.out = path.resolve(next());
    else if (a.startsWith('--out=')) o.out = path.resolve(a.slice(6));
    else throw new BuildError(`Unknown option: ${a}`);
  }
  return o;
}

// fetch-quotes prints pretty JSON starting with a line that is just "{". A first-run npm ci may
// print to stdout before it, so the JSON is taken from that line on.
function parseJson(stdout, range) {
  const lines = stdout.split(/\r?\n/);
  const start = lines.findIndex((line) => line === '{');
  if (start < 0) throw new BuildError(`fetch-quotes ${range} printed no JSON.`);
  try {
    return JSON.parse(lines.slice(start).join('\n'));
  } catch (err) {
    throw new BuildError(`fetch-quotes ${range} printed invalid JSON: ${err.message}`);
  }
}

function runFetch(range, tickers) {
  const r = spawnSync('bash', [LAUNCH, 'fetch-quotes', range, '--json', '--tickers', tickers.join(',')], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) throw new BuildError(`could not run bash: ${r.error.message}`);
  if (r.status !== 0) {
    const msg = (r.stderr || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
      .map((s) => s.replace(/^Error:\s*/, '')).pop() || `exit ${r.status}`;
    throw new BuildError(`fetch-quotes ${range} failed: ${msg}`);
  }
  return parseJson(r.stdout, range);
}

// "2026-11-16T10:15:00-05:00" -> "2026-11-16T10:15" (1D, 1W) or "2026-11-16" (1M, 6M, 1Y).
const trimTime = (t, range) => (INTRADAY.has(range) ? String(t).slice(0, 16) : String(t).slice(0, 10));

function toRangeData(json, range, tickers) {
  const byTicker = {};
  for (const q of json.quotes || []) byTicker[String(q.ticker).toUpperCase()] = q;
  const out = {};
  for (const t of tickers) {
    const q = byTicker[t];
    if (!q) throw new BuildError(`fetch-quotes ${range} returned no quote for ${t}.`);
    const points = (q.series || []).map((p) => [trimTime(p.t, range), p.c]);
    if (!points.length) throw new BuildError(`${t}: empty ${range} series.`);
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

function fill(template, values) {
  let tsx = template;
  for (const [key, value] of Object.entries(values)) {
    if (!tsx.includes(key)) throw new BuildError(`template is missing placeholder ${key}.`);
    tsx = tsx.split(key).join(JSON.stringify(value));
  }
  const left = tsx.match(/__[A-Z]+__/);
  if (left) throw new BuildError(`placeholder ${left[0]} was not filled.`);
  return tsx;
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) {
    printHelp();
    return;
  }
  if (path.resolve(o.out).startsWith(SKILL_DIR + path.sep) || path.resolve(o.out) === SKILL_DIR) {
    throw new BuildError(`--out must be outside the skill folder (${SKILL_DIR}).`);
  }
  const template = fs.readFileSync(TEMPLATE, 'utf8');

  log(`Stock Watch Page for ${o.tickers.join(', ')}`);
  const data = {};
  const asOfs = [];
  for (const range of VALID_RANGES) {
    const json = runFetch(range, o.tickers);
    data[range] = toRangeData(json, range, o.tickers);
    if (json.asOf) asOfs.push(json.asOf);
    const bars = o.tickers.map((t) => data[range][t].points.length).join('/');
    log(`OK ${range.padEnd(2)}  bars ${bars}`);
  }
  const asOf = asOfs.sort().pop() || '';
  const title = `Stock Watch: ${o.tickers.join(', ')}`;
  const tsx = fill(template, {
    __TITLE__: title,
    __TICKERS__: o.tickers,
    __ASOF__: asOf,
    __DATA__: data,
  });

  fs.mkdirSync(o.out, { recursive: true });
  const pagePath = path.join(o.out, PAGE_FILE);
  const dataPath = path.join(o.out, DATA_FILE);
  fs.writeFileSync(dataPath, JSON.stringify({ title, tickers: o.tickers, asOf, ranges: data }, null, 2) + '\n');
  fs.writeFileSync(pagePath, tsx);
  log(`As of: ${asOf}`);
  log(`Wrote ${pagePath} (${Buffer.byteLength(tsx)} bytes)`);
  log(`Wrote ${dataPath}`);
  log('Next: Grok Bot publishes the .tsx as a NEW Page (see GROKBOT.md).');
}

try {
  main();
} catch (err) {
  console.error(`  Error: ${err instanceof BuildError ? err.message : (err?.stack || err)}`);
  process.exit(1);
}
