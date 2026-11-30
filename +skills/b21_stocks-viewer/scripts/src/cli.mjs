import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_TICKERS, VALID_RANGES } from '../b21_config.mjs';

export class CliError extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
  }
}

export function scriptsDir() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
}

export function loadEnv() {
  const envPath = path.join(scriptsDir(), '.env');
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export function parseTickers(value) {
  if (value == null || String(value).trim() === '') {
    throw new CliError('Expected a comma-separated ticker list.');
  }
  const tickers = String(value)
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  if (tickers.length === 0) {
    throw new CliError('Expected a comma-separated ticker list.');
  }
  return tickers;
}

export function parseArgs(argv, { requireRange = false } = {}) {
  const args = argv.slice(2);
  let json = false;
  let tickersFromFlag = null;
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      return { help: true, json: false, range: null, tickers: [...DEFAULT_TICKERS] };
    }
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (arg === '--tickers') {
      if (i + 1 >= args.length) {
        throw new CliError('--tickers requires a comma-separated list.');
      }
      i += 1;
      tickersFromFlag = parseTickers(args[i]);
      continue;
    }
    if (arg.startsWith('--tickers=')) {
      tickersFromFlag = parseTickers(arg.slice('--tickers='.length));
      continue;
    }
    if (arg.startsWith('-')) {
      throw new CliError(`Unknown option: ${arg}`);
    }
    positional.push(arg);
  }

  let range = null;
  let tickersPositional = null;
  for (const item of positional) {
    const upper = item.toUpperCase();
    if (VALID_RANGES.includes(upper) && range == null) {
      range = upper;
    } else if (tickersPositional == null) {
      tickersPositional = parseTickers(item);
    } else {
      throw new CliError(`Unexpected argument: ${item}`);
    }
  }

  if (requireRange && !range) {
    if (positional.length) {
      throw new CliError(`Invalid range: ${positional[0]}. Use 1D, 1W, 1M, 6M, or 1Y.`);
    }
    throw new CliError('Range is required. Use 1D, 1W, 1M, 6M, or 1Y.');
  }

  return {
    help: false,
    json,
    range,
    tickers: tickersFromFlag || tickersPositional || [...DEFAULT_TICKERS],
  };
}

export function fail(err) {
  const message = err && err.message ? err.message : String(err);
  console.error(`  Error: ${message}`);
  if (err instanceof CliError) {   // a wrong argument: point to the command's own help
    const cmd = process.argv[1] ? process.argv[1].replace(/\\/g, '/').split('/').pop().replace(/\.mjs$/, '') : '';
    console.error(`  Run: ${process.env.SKILL_USAGE || 'launch.sh'} ${cmd} --help`);
  }
  process.exit(err instanceof CliError ? err.exitCode : 1);
}

export function printJson(data) {
  console.log(JSON.stringify(data, null, 2));
}

export function logLine(message = '') {
  if (message === '') {
    console.log('');
    return;
  }
  console.log(`  ${message}`);
}

export function fmtMoney(value) {
  if (value == null || Number.isNaN(Number(value))) return '';
  return Number(value).toFixed(2);
}

export function fmtSigned(value) {
  if (value == null || Number.isNaN(Number(value))) return '';
  const text = Number(value).toFixed(2);
  return Number(value) > 0 ? `+${text}` : text;
}

export function fmtPct(value) {
  if (value == null || Number.isNaN(Number(value))) return '';
  const text = `${Number(value).toFixed(2)}%`;
  return Number(value) > 0 ? `+${text}` : text;
}

export function printTable(rows, { right = [] } = {}) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const widths = {};
  for (const col of columns) {
    widths[col] = col.length;
    for (const row of rows) {
      const cell = String(row[col] ?? '');
      if (cell.length > widths[col]) widths[col] = cell.length;
    }
  }

  const formatRow = (row) => columns
    .map((col) => {
      const cell = String(row[col] ?? '');
      return right.includes(col) ? cell.padStart(widths[col]) : cell.padEnd(widths[col]);
    })
    .join('  ');

  const header = {};
  for (const col of columns) header[col] = col;
  logLine(formatRow(header));
  for (const row of rows) logLine(formatRow(row));
}

export function shortName(name, max = 28) {
  const text = String(name || '').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}
