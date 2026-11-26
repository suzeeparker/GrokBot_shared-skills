// c30-01 Scraper Viewer page. Posts Data Types and URL to s30a_scraper-viewer-api, then shows a chosen output file.
// Classic script: needs c30_config.js loaded first (defines C30_CONFIG).
const { API_BASE, DEFAULT_TYPES, DEFAULT_URL } = C30_CONFIG;

const $ = (id) => document.getElementById(id);
let runId = null;

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// Pretty-printed JSON with colors for keys, strings, numbers, booleans and null.
function colorJson(value) {
  const text = esc(JSON.stringify(value, null, 2));
  return text.replace(/("(?:\\.|[^\\"])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    (m, str, colon, bool) => {
      if (str) return colon ? `<span class="k">${str}</span>${colon}` : `<span class="s">${str}</span>`;
      if (bool) return `<span class="b">${m}</span>`;
      return m === 'null' ? `<span class="nul">${m}</span>` : `<span class="n">${m}</span>`;
    });
}

function setStatus(text, isError) {
  $('status').textContent = text;
  $('status').className = isError ? 'err' : '';
}

async function showFile(name) {
  $('out').hidden = false;
  $('out').textContent = 'Loading...';
  try {
    const res = await fetch(`${API_BASE}/runs/${runId}/files/${encodeURIComponent(name)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'HTTP ' + res.status);
    const text = await res.text();
    if (name.endsWith('.json')) $('out').innerHTML = colorJson(JSON.parse(text));
    else $('out').textContent = text;
  } catch (err) {
    $('out').textContent = 'Error: ' + err.message;
  }
}

async function scrape(e) {
  e.preventDefault();
  $('go').disabled = true;
  $('pick').hidden = $('out').hidden = $('summary').hidden = true;
  setStatus('Scraping... the first run on a computer also builds the Python environment, which takes a minute.');
  try {
    const res = await fetch(`${API_BASE}/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ types: $('types').value, url: $('url').value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
    runId = data.id;
    setStatus('Saved to ' + data.folder);
    $('summary').textContent = data.summary;
    $('summary').hidden = false;
    $('files').innerHTML = data.files.map((f) => `<option value="${esc(f.name)}">${esc(f.name)}</option>`).join('');
    $('pick').hidden = false;
    showFile($('files').value);
  } catch (err) {
    setStatus('Error: ' + err.message, true);
  } finally {
    $('go').disabled = false;
  }
}

$('types').value = DEFAULT_TYPES;
$('url').value = new URLSearchParams(location.search).get('url') || DEFAULT_URL;
$('form').addEventListener('submit', scrape);
$('files').addEventListener('change', (e) => showFile(e.target.value));
