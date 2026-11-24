// c21 Stock Watch page. Fetches /api/stock-watch from s21_stocks-viewer-api and draws it.
// Formatting and axis logic are ported from the Grok Bot template (stock-watch.tpl.tsx).
// Classic script: needs c21_config.js loaded first (defines C21_CONFIG).
const { API_BASE, DEFAULT_RANGE, HEADINGS, RANGES } = C21_CONFIG;

const $ = (id) => document.getElementById(id);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtDate(iso, withYear) {
  const [y, m, dd] = iso.slice(0, 10).split('-');
  const base = MONTHS[Number(m) - 1] + ' ' + Number(dd);
  return withYear ? base + " '" + y.slice(2) : base;
}

function fmtTime(hm) {
  const [hh, mm] = hm.split(':');
  const hour = Number(hh);
  return (hour % 12 || 12) + ':' + mm + ' ' + (hour >= 12 ? 'PM' : 'AM');
}

function fmtTick(iso, range) {
  if (iso.includes('T')) {
    const [d, t] = iso.split('T');
    return range === '1D' ? fmtTime(t) : fmtDate(d, false);
  }
  return fmtDate(iso, range === '1Y');
}

function fmtStart(iso, range) {
  if (iso.includes('T')) {
    const [d, t] = iso.split('T');
    return range === '1D' ? fmtTime(t) : fmtTime(t) + ' ' + fmtDate(d, true);
  }
  return fmtDate(iso, true);
}

function fmtAsOf(iso) {
  if (!iso || !iso.includes('T')) return iso || '';
  const [d, t] = iso.split('T');
  return fmtTime(t.slice(0, 5)) + ' ET, ' + fmtDate(d, true);
}

const usd = (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctText = (p) => (p == null ? '' : (p >= 0 ? '+' : '') + p.toFixed(2) + '%');

function tickIndexes(rows, range) {
  const n = rows.length;
  const ticks = new Set();
  if (n <= 1) return ticks.add(0);
  if (range === '1W') {
    let lastDay = '';
    rows.forEach(([iso], i) => {
      const day = iso.slice(0, 10);
      if (day !== lastDay) { ticks.add(i); lastDay = day; }
    });
    ticks.add(n - 1);
    return ticks;
  }
  const count = range === '1D' ? 5 : 6;
  for (let i = 0; i < count; i++) ticks.add(Math.round((i * (n - 1)) / (count - 1)));
  return ticks;
}

function axisStep(lo, hi) {
  const span = Math.max(hi - lo, 0.5);
  if (span > 80) return 50;
  if (span > 40) return 25;
  if (span > 15) return 10;
  if (span > 6) return 5;
  if (span > 2) return 2;
  return 1;
}

// One chart as an SVG string. Points are evenly spaced by index, like the Grok Bot LineChart.
function chartSvg(s) {
  const W = 560, H = 240, L = 52, R = 12, T = 10, B = 24;
  const n = s.rows.length;
  const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + ((s.ceiling - v) / (s.ceiling - s.floor)) * (H - T - B);
  let out = '';
  const step = axisStep(s.lo, s.hi);
  for (let v = s.floor; v <= s.ceiling + 1e-9; v += step) {
    out += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`
      + `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">$${v.toLocaleString('en-US')}</text>`;
  }
  s.ticks.forEach((i) => {
    const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
    out += `<text x="${x(i)}" y="${H - 6}" text-anchor="${anchor}">${esc(fmtTick(s.rows[i][0], s.range))}</text>`;
  });
  const path = s.rows.map(([, v], i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const color = (s.pct ?? 0) >= 0 ? '#1a7f37' : '#cf222e';
  out += `<path d="${path}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.ticker)} price chart">${out}</svg>`;
}

function seriesFor(data, range) {
  return data.tickers.map((ticker) => {
    const q = data.ranges[range][ticker];
    const rows = q.points;
    const vals = rows.map((r) => r[1]);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const step = axisStep(lo, hi);
    const floor = Math.floor(lo / step) * step;
    let ceiling = Math.ceil(hi / step) * step;
    if (floor === ceiling) ceiling = floor + step;
    const start = range === '1D'
      ? usd(q.prevClose) + ' previous close'
      : usd(rows[0][1]) + ' on ' + fmtStart(rows[0][0], range);
    return { ticker, range, name: q.name, last: q.last, pct: q.changePct, rows, ticks: tickIndexes(rows, range), floor, ceiling, lo, hi, start };
  });
}

function render(data, range) {
  const series = seriesFor(data, range);
  $('heading').textContent = HEADINGS[range];
  $('sumHeading').textContent = 'Summary (' + range + ')';
  $('ranges').innerHTML = RANGES.map((r) => `<button type="button" data-r="${r}"${r === range ? ' class="on"' : ''}>${r}</button>`).join('');
  $('grid').innerHTML = series.map((s) => `<div class="card"><h3>${esc(s.name)} (${esc(s.ticker)})</h3>`
    + `<div class="cap">${usd(s.last)} · ${pctText(s.pct)}</div>${chartSvg(s)}</div>`).join('');
  const head = ['Stock', 'Last', 'Start of period', 'Change', 'Low', 'High'];
  $('table').innerHTML = '<tr>' + head.map((h) => `<th>${h}</th>`).join('') + '</tr>'
    + series.map((s) => `<tr><td>${esc(s.name)} (${esc(s.ticker)})</td><td>${usd(s.last)}</td><td>${esc(s.start)}</td>`
      + `<td class="${(s.pct ?? 0) >= 0 ? 'up' : 'down'}">${pctText(s.pct)}</td><td>${usd(s.lo)}</td><td>${usd(s.hi)}</td></tr>`).join('');
  $('ranges').onclick = (e) => {
    const r = e.target.dataset?.r;
    if (r) render(data, r);
  };
}

async function main() {
  try {
    const res = await fetch(API_BASE + '/stock-watch' + location.search, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
    document.title = data.title;
    $('title').textContent = data.title;
    $('summary').textContent = 'Prices from Yahoo Finance as of ' + fmtAsOf(data.asOf) + '.';
    $('content').hidden = false;
    render(data, DEFAULT_RANGE);
  } catch (err) {
    $('summary').textContent = '';
    $('err').textContent = 'Error: ' + err.message;
  }
}

main();
