// command: health  Check that Yahoo is reachable and each ticker has a price and a series
import { fail, fmtMoney, loadEnv, logLine, parseArgs, printJson } from './cli.mjs';
import { fetchQuotes, getLastHostUsed, pingYahoo } from './yahoo.mjs';

loadEnv();

function printHelp() {
  logLine(`Usage: ${process.env.SKILL_USAGE || 'launch.sh'} health [--json] [--tickers A,B] [-h|--help]`);
  logLine();
  logLine('Check that Yahoo is reachable and that each ticker has a numeric last price and a non-empty 1D series.');
  logLine('Prints OK or FAIL lines. Exits non-zero on any failure.');
}

try {
  const args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const yahoo = await pingYahoo();
  const checks = [];
  let quotesData = null;

  if (yahoo.ok) {
    try {
      quotesData = await fetchQuotes('1D', args.tickers);
      for (const ticker of args.tickers) {
        const quote = quotesData.quotes.find((item) => item.ticker === ticker);
        const lastOk = Number.isFinite(quote?.last);
        const seriesOk = Array.isArray(quote?.series) && quote.series.length > 0;
        const ok = Boolean(quote) && lastOk && seriesOk;
        let reason = null;
        if (!quote) reason = 'no quote returned';
        else if (!lastOk) reason = 'last price is missing or not numeric';
        else if (!seriesOk) reason = 'empty series';
        checks.push({
          ticker,
          ok,
          last: quote?.last ?? null,
          bars: quote?.series?.length ?? 0,
          reason,
        });
      }
    } catch (err) {
      for (const ticker of args.tickers) {
        checks.push({
          ticker,
          ok: false,
          last: null,
          bars: 0,
          reason: err.message,
        });
      }
    }
  } else {
    for (const ticker of args.tickers) {
      checks.push({
        ticker,
        ok: false,
        last: null,
        bars: 0,
        reason: `Yahoo unreachable: ${yahoo.error}`,
      });
    }
  }

  const ok = yahoo.ok && checks.every((item) => item.ok);
  const result = {
    ok,
    asOf: quotesData?.asOf || null,
    yahoo: {
      ok: yahoo.ok,
      host: yahoo.host || getLastHostUsed(),
      error: yahoo.error || null,
    },
    checks,
  };

  if (args.json) {
    printJson(result);
  } else if (yahoo.ok) {
    logLine(`OK    Yahoo reachable (${result.yahoo.host})`);
  } else {
    logLine(`FAIL  Yahoo unreachable (${result.yahoo.host}): ${yahoo.error}`);
  }

  if (!args.json) {
    for (const check of checks) {
      if (check.ok) {
        logLine(`OK    ${check.ticker}  last=${fmtMoney(check.last)}  bars=${check.bars}`);
      } else {
        logLine(`FAIL  ${check.ticker}  ${check.reason}`);
      }
    }
    const failed = checks.filter((item) => !item.ok).length;
    if (ok) logLine(`OK    ${checks.length} of ${checks.length} checks passed`);
    else logLine(`FAIL  ${failed} of ${checks.length} checks failed`);
  }

  process.exit(ok ? 0 : 1);
} catch (err) {
  fail(err);
}
