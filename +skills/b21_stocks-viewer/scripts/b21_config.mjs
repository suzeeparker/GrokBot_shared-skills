// Hosts, tickers and timeouts for the b21 Stocks Viewer scripts.
// Secrets belong in ../.env, not in this file.

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_TICKERS = ['TSLA', 'SPCX', 'NVDA', 'AAPL'];

export const YAHOO_HOST = 'query2.finance.yahoo.com';
export const YAHOO_HOST_FALLBACK = 'query1.finance.yahoo.com';

export const REQUEST_TIMEOUT_MS = 25000;

export const MARKET_TZ = 'America/New_York';

export const VALID_RANGES = ['1D', '1W', '1M', '6M', '1Y'];

// lookbackMs is how far back to ask Yahoo. 1D uses a few calendar days
// so a Monday or holiday still returns the last session, then the
// series is trimmed to that session.
export const RANGES = {
  '1D': { interval: '5m', lookbackMs: 5 * DAY_MS, baseline: 'previousClose' },
  '1W': { interval: '30m', lookbackMs: 8 * DAY_MS, baseline: 'rangeStart' },
  '1M': { interval: '1d', lookbackMs: 32 * DAY_MS, baseline: 'rangeStart' },
  '6M': { interval: '1d', lookbackMs: 186 * DAY_MS, baseline: 'rangeStart' },
  '1Y': { interval: '1wk', lookbackMs: 380 * DAY_MS, baseline: 'rangeStart' },
};
