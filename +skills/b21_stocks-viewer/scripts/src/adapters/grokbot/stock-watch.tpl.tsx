import { Page, Section, Grid, LineChart, Segmented, Table, useState, useMemo } from "grok/canvas";

// Filled in by build-page.mjs. Do not edit the generated .canvas.tsx by hand.
const TITLE: string = __TITLE__;
const TICKERS: string[] = __TICKERS__;
const ASOF: string = __ASOF__;

type Range = "1D" | "1W" | "1M" | "6M" | "1Y";
type Quote = {
  name: string;
  last: number;
  prevClose: number;
  change: number;
  changePct: number | null;
  points: [string, number][];
};
const DATA: Record<Range, Record<string, Quote>> = __DATA__;

const RANGES: Range[] = ["1D", "1W", "1M", "6M", "1Y"];
const HEADINGS: Record<Range, string> = {
  "1D": "Intraday (5-minute)",
  "1W": "Last week (30-minute)",
  "1M": "Daily prices (1 month)",
  "6M": "Daily prices (6 months)",
  "1Y": "Weekly prices (1 year)",
};

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtDate(iso: string, withYear: boolean) {
  const [y, m, dd] = iso.slice(0, 10).split("-");
  const base = MONTHS[Number(m) - 1] + " " + Number(dd);
  return withYear ? base + " '" + y.slice(2) : base;
}

function fmtTime(hm: string) {
  const [hh, mm] = hm.split(":");
  const hour = Number(hh);
  const ampm = hour >= 12 ? "PM" : "AM";
  return (hour % 12 || 12) + ":" + mm + " " + ampm;
}

function fmtTick(iso: string, range: Range) {
  if (iso.includes("T")) {
    const [d, t] = iso.split("T");
    return range === "1D" ? fmtTime(t) : fmtDate(d, false);
  }
  return fmtDate(iso, range === "1Y");
}

function fmtStart(iso: string, range: Range) {
  if (iso.includes("T")) {
    const [d, t] = iso.split("T");
    if (range === "1D") return fmtTime(t);
    return fmtTime(t) + " " + fmtDate(d, true);
  }
  return fmtDate(iso, true);
}

function fmtAsOf(iso: string) {
  if (!iso || !iso.includes("T")) return iso || "";
  const [d, t] = iso.split("T");
  return fmtTime(t.slice(0, 5)) + " ET, " + fmtDate(d, true);
}

const usd = (v: number) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctText = (p: number | null) => (p == null ? "" : (p >= 0 ? "+" : "") + p.toFixed(2) + "%");

function tickIndexes(rows: [string, number][], range: Range) {
  const n = rows.length;
  const ticks = new Set<number>();
  if (n <= 1) {
    ticks.add(0);
    return ticks;
  }
  if (range === "1W") {
    let lastDay = "";
    rows.forEach(([iso], i) => {
      const day = iso.slice(0, 10);
      if (day !== lastDay) {
        ticks.add(i);
        lastDay = day;
      }
    });
    ticks.add(n - 1);
    return ticks;
  }
  const count = range === "1D" ? 5 : 6;
  for (let i = 0; i < count; i++) ticks.add(Math.round((i * (n - 1)) / (count - 1)));
  return ticks;
}

function axisStep(lo: number, hi: number) {
  const span = Math.max(hi - lo, 0.5);
  if (span > 80) return 50;
  if (span > 40) return 25;
  if (span > 15) return 10;
  if (span > 6) return 5;
  if (span > 2) return 2;
  return 1;
}

export default function StockWatch() {
  const [range, setRange] = useState<Range>("6M");
  const series = useMemo(() => TICKERS.map((ticker) => {
    const q = DATA[range][ticker];
    const rows = q.points;
    const ticks = tickIndexes(rows, range);
    const points = rows.map(([iso, v], i) => ({ label: ticks.has(i) ? fmtTick(iso, range) : "", value: v }));
    const vals = rows.map((r) => r[1]);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const step = axisStep(lo, hi);
    const floor = Math.floor(lo / step) * step;
    let ceiling = Math.ceil(hi / step) * step;
    if (floor === ceiling) ceiling = floor + step;
    const start = range === "1D"
      ? usd(q.prevClose) + " previous close"
      : usd(rows[0][1]) + " on " + fmtStart(rows[0][0], range);
    return { ticker, name: q.name, last: q.last, pct: q.changePct, points, floor, ceiling, lo, hi, start };
  }), [range]);

  return (
    <Page
      title={TITLE}
      summary={"Prices from Yahoo Finance as of " + fmtAsOf(ASOF) + "."}
      width="wide"
      sources={TICKERS.map((t) => "https://finance.yahoo.com/quote/" + t + "/")}
    >
      <Section
        heading={HEADINGS[range]}
        caption={"Change is measured from the start of the range (for 1D, from the previous close)."}
        actions={<Segmented<Range> options={RANGES} value={range} onChange={setRange} />}
      >
        <Grid columns={2}>
          {series.map((s) => (
            <Section key={s.ticker} heading={s.name + " (" + s.ticker + ")"}
              caption={usd(s.last) + " · " + pctText(s.pct)}>
              <LineChart points={s.points} floor={s.floor} ceiling={s.ceiling}
                format={(v) => "$" + v.toLocaleString("en-US")} labels={[s.ticker]} legend={false} />
            </Section>
          ))}
        </Grid>
      </Section>

      <Section heading={"Summary (" + range + ")"}>
        <Table
          columns={["Stock", "Last", "Start of period", "Change", "Low", "High"]}
          align={["start", "end", "end", "end", "end", "end"]}
          rows={series.map((s) => [
            s.name + " (" + s.ticker + ")",
            usd(s.last),
            s.start,
            { text: pctText(s.pct), tone: (s.pct ?? 0) >= 0 ? "success" : "danger" },
            usd(s.lo),
            usd(s.hi),
          ])}
        />
      </Section>
    </Page>
  );
}
