import YahooFinance from 'yahoo-finance2';
import {
  MARKET_TZ,
  RANGES,
  REQUEST_TIMEOUT_MS,
  YAHOO_HOST,
  YAHOO_HOST_FALLBACK,
} from '../b21_config.mjs';
import { CliError } from './cli.mjs';

let primaryClient = null;
let fallbackClient = null;
let lastHostUsed = YAHOO_HOST;

function moduleOpts() {
  return {
    fetchOptions: { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
  };
}

function logToStderr(...args) {
  const text = args.map((item) => (typeof item === 'string' ? item : String(item))).join(' ');
  if (text.includes('Unsupported environment')) return;
  console.error(text.startsWith('  ') ? text : `  ${text}`);
}

const quietLogger = {
  info: logToStderr,
  warn: logToStderr,
  error: logToStderr,
  debug: () => {},
  dir: (obj) => logToStderr(typeof obj === 'string' ? obj : JSON.stringify(obj)),
};

function createClient(host) {
  return new YahooFinance({
    YF_QUERY_HOST: host,
    suppressNotices: ['yahooSurvey', 'ripHistorical'],
    versionCheck: false,
    validation: {
      logErrors: false,
      logOptionsErrors: false,
      allowAdditionalProps: true,
    },
    logger: quietLogger,
  });
}

function clients() {
  if (!primaryClient) primaryClient = createClient(YAHOO_HOST);
  if (!fallbackClient) fallbackClient = createClient(YAHOO_HOST_FALLBACK);
  return { primaryClient, fallbackClient };
}

async function withRetry(fn) {
  const { primaryClient, fallbackClient } = clients();
  try {
    const result = await fn(primaryClient);
    lastHostUsed = YAHOO_HOST;
    return result;
  } catch (first) {
    if (YAHOO_HOST === YAHOO_HOST_FALLBACK) throw first;
    try {
      const result = await fn(fallbackClient);
      lastHostUsed = YAHOO_HOST_FALLBACK;
      return result;
    } catch {
      throw first;
    }
  }
}

export function getLastHostUsed() {
  return lastHostUsed;
}

export function toEtIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MARKET_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  });
  const parts = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const match = String(parts.timeZoneName || 'GMT-5').match(/([+-])(\d{1,2})(?::?(\d{2}))?/);
  const sign = match ? match[1] : '-';
  const hours = match ? String(match[2]).padStart(2, '0') : '05';
  const minutes = match && match[3] ? match[3] : '00';
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${sign}${hours}:${minutes}`;
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function round4(value) {
  return Math.round(Number(value) * 10000) / 10000;
}

function lastSession(series) {
  if (series.length === 0) return series;
  const lastDate = series[series.length - 1].t.slice(0, 10);
  return series.filter((point) => point.t.slice(0, 10) === lastDate);
}

function lookupQuote(quoteMap, ticker) {
  if (!quoteMap) return null;
  if (quoteMap[ticker]) return quoteMap[ticker];
  const upper = ticker.toUpperCase();
  if (quoteMap[upper]) return quoteMap[upper];
  const values = Array.isArray(quoteMap) ? quoteMap : Object.values(quoteMap);
  return values.find((item) => item && String(item.symbol || '').toUpperCase() === upper) || null;
}

function buildQuote(range, ticker, quote, chart, spec) {
  const meta = chart?.meta || {};
  const rawBars = Array.isArray(chart?.quotes) ? chart.quotes : [];
  let series = rawBars
    .filter((bar) => bar && bar.close != null && Number.isFinite(Number(bar.close)))
    .map((bar) => ({
      t: toEtIso(bar.date),
      c: round4(Number(bar.close)),
    }))
    .filter((point) => point.t);

  if (range === '1D') series = lastSession(series);

  if (series.length === 0) {
    throw new CliError(`${ticker}: no price series returned for ${range}.`);
  }

  const last = asNumber(quote?.regularMarketPrice) ?? series[series.length - 1].c;
  if (!Number.isFinite(last)) {
    throw new CliError(`${ticker}: last price is missing or not numeric.`);
  }

  let prevClose;
  if (spec.baseline === 'previousClose') {
    prevClose = asNumber(quote?.regularMarketPreviousClose)
      ?? asNumber(meta.previousClose)
      ?? asNumber(meta.chartPreviousClose);
  } else {
    prevClose = series[0].c;
  }

  if (!Number.isFinite(prevClose)) {
    throw new CliError(`${ticker}: baseline price is missing or not numeric.`);
  }

  const change = last - prevClose;
  const changePct = prevClose === 0 ? null : (change / prevClose) * 100;
  const marketTime = quote?.regularMarketTime ?? meta.regularMarketTime;
  const asOf = marketTime ? toEtIso(marketTime) : series[series.length - 1].t;
  const name = quote?.shortName || quote?.longName || quote?.displayName || meta.shortName || ticker;

  return {
    ticker,
    name: String(name).trim(),
    last: round4(last),
    prevClose: round4(prevClose),
    change: round4(change),
    changePct: changePct == null ? null : round4(changePct),
    currency: quote?.currency || meta.currency || 'USD',
    series,
    asOf,
  };
}

export async function fetchQuotes(range, tickers) {
  const spec = RANGES[range];
  if (!spec) throw new CliError(`Invalid range: ${range}. Use 1D, 1W, 1M, 6M, or 1Y.`);
  if (!tickers || tickers.length === 0) {
    throw new CliError('At least one ticker is required.');
  }

  const period1 = new Date(Date.now() - spec.lookbackMs);
  let quoteMap;
  try {
    quoteMap = await withRetry((yf) => yf.quote(tickers, { return: 'object' }, moduleOpts()));
  } catch (err) {
    throw new CliError(`Yahoo quote request failed: ${err.message}`);
  }

  const quotes = [];
  for (const ticker of tickers) {
    const quote = lookupQuote(quoteMap, ticker);
    let chart;
    try {
      chart = await withRetry((yf) => yf.chart(ticker, {
        period1,
        interval: spec.interval,
        includePrePost: false,
      }, moduleOpts()));
    } catch (err) {
      throw new CliError(`${ticker}: Yahoo chart request failed: ${err.message}`);
    }
    quotes.push(buildQuote(range, ticker, quote, chart, spec));
  }

  const asOfTimes = quotes.map((item) => item.asOf).filter(Boolean).sort();
  const asOf = asOfTimes.length ? asOfTimes[asOfTimes.length - 1] : toEtIso(new Date());

  return {
    range,
    asOf,
    quotes: quotes.map((item) => {
      const { asOf: _ignored, ...rest } = item;
      return rest;
    }),
  };
}

export async function pingYahoo() {
  try {
    await withRetry((yf) => yf.quote('AAPL', {}, moduleOpts()));
    return { ok: true, host: lastHostUsed };
  } catch (err) {
    return { ok: false, host: YAHOO_HOST, error: err.message };
  }
}
