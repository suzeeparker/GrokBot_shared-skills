// command: fetch-quotes <range> [tickers]  Quotes and price series for one range (1D, 1W, 1M, 6M, 1Y)
import { fail, fmtMoney, fmtPct, fmtSigned, loadEnv, logLine, parseArgs, printJson, printTable, shortName } from './cli.mjs';
import { fetchQuotes } from './yahoo.mjs';

loadEnv();

function printHelp() {
  logLine(`Usage: ${process.env.SKILL_USAGE || 'launch.sh'} fetch-quotes <range> [tickers] [--json] [--tickers A,B] [-h|--help]`);
  logLine();
  logLine('Fetch Yahoo Finance quotes and a price series for one range.');
  logLine('Range is 1D, 1W, 1M, 6M or 1Y. Tickers default to TSLA,SPCX,NVDA,AAPL.');
  logLine('Intervals: 1D 5m, 1W 30m, 1M 1d, 6M 1d, 1Y 1wk. Change is measured against');
  logLine('the start of the range (for 1D, the previous close).');
}

function printQuotesTable(data) {
  logLine(`Range: ${data.range}`);
  logLine(`As of: ${data.asOf}`);
  logLine();
  const rows = data.quotes.map((quote) => ({
    Ticker: quote.ticker,
    Name: shortName(quote.name),
    Last: fmtMoney(quote.last),
    PrevClose: fmtMoney(quote.prevClose),
    Change: fmtSigned(quote.change),
    'Change%': fmtPct(quote.changePct),
    Currency: quote.currency || '',
    Bars: String(quote.series?.length ?? 0),
  }));
  printTable(rows, { right: ['Last', 'PrevClose', 'Change', 'Change%', 'Bars'] });
}

try {
  const args = parseArgs(process.argv, { requireRange: true });
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  const data = await fetchQuotes(args.range, args.tickers);
  if (args.json) printJson(data);
  else printQuotesTable(data);
} catch (err) {
  fail(err);
}
