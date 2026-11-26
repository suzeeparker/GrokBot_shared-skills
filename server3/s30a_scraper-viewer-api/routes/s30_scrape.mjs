// POST /api/scrape {types, url}   runs the skill's `launch.sh scrape --url <url> --only <types>`
// GET  /api/runs/:id/files/:name  returns one output file of a run
// The skill is run through its launch.sh, as an AI coder would. Its code is not imported.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import FVARS from '../s30_config.js';

const {
  DEFAULT_TYPES, FILE_NAMES, MAX_RUNS, MAX_URL_LENGTH, SCRAPE_TIMEOUT_MS, SKILL_LAUNCH, VALID_TYPES,
} = FVARS;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const launchPath = path.resolve(__dirname, '..', process.env.SKILL_LAUNCH || SKILL_LAUNCH);

class BadRequest extends Error {}

function parseTypes(value) {
  if (value == null || String(value).trim() === '') return DEFAULT_TYPES;
  const list = [...new Set(String(value).toLowerCase().split(/[\s,]+/).filter(Boolean))];
  const bad = list.find((t) => !VALID_TYPES.includes(t));
  if (bad) throw new BadRequest(`Invalid data type: ${bad}. Use ${VALID_TYPES.join(', ')}.`);
  return list.join(',');
}

function parseUrl(value) {
  const url = String(value ?? '').trim();
  if (!url) throw new BadRequest('url is required.');
  if (url.length > MAX_URL_LENGTH) throw new BadRequest('url is too long.');
  if (/\s/.test(url) || url.startsWith('-')) throw new BadRequest('Invalid url.');
  return url;
}

// The summary printed by scrape.py has a "files:" block of "  key: path" lines.
function parseFiles(stdout) {
  const files = [];
  const lines = stdout.split(/\r?\n/);
  const start = lines.findIndex((l) => l === 'files:');
  if (start < 0) return files;
  for (const line of lines.slice(start + 1)) {
    const m = line.match(/^ {2}(\w+): (.+)$/);
    if (!m) break;
    const name = path.basename(m[2].trim().replace(/\\/g, '/'));
    if (FILE_NAMES.includes(name)) files.push({ key: m[1], name, path: m[2].trim() });
  }
  return files;
}

function runScrape(url, types) {
  return new Promise((resolve, reject) => {
    // An argument array and no shell: the url is never interpreted by a shell.
    const child = spawn('bash', [launchPath, 'scrape', '--url', url, '--only', types], { timeout: SCRAPE_TIMEOUT_MS });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (err) => reject(new Error(`could not run bash: ${err.message}`)));
    child.on('close', (code) => {
      if (code !== 0) {
        const msg = stderr.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
          .map((s) => s.replace(/^(Error|error):\s*/, '')).pop() || `exit ${code}`;
        const err = new Error(msg);
        err.refused = code === 2;
        return reject(err);
      }
      resolve(stdout);
    });
  });
}

const runs = new Map();   // id -> { files }; the newest MAX_RUNS are kept

export const scrapeRouter = Router();

scrapeRouter.post('/scrape', async (req, res) => {
  try {
    const types = parseTypes(req.body?.types);
    const url = parseUrl(req.body?.url);
    const stdout = await runScrape(url, types);
    const files = parseFiles(stdout);
    if (!files.length) throw new Error('The scraper wrote no files.');
    const id = randomUUID();
    runs.set(id, { files });
    if (runs.size > MAX_RUNS) runs.delete(runs.keys().next().value);
    res.json({
      id, url, types,
      folder: path.dirname(files[0].path),
      files: files.map(({ key, name }) => ({ key, name })),
      summary: stdout.split(/\r?\n/).filter((l) => !/^ {2}\w+: /.test(l) && l !== 'files:').join('\n').trim(),
    });
  } catch (err) {
    if (err instanceof BadRequest) return res.status(400).json({ error: err.message });
    console.error(`  Error: ${err.message}`);
    res.status(err.refused ? 422 : 502).json({ error: err.message });
  }
});

scrapeRouter.get('/runs/:id/files/:name', (req, res) => {
  const file = runs.get(req.params.id)?.files.find((f) => f.name === req.params.name);
  if (!file || !existsSync(file.path)) return res.status(404).json({ error: 'file not found' });
  res.type(file.name.endsWith('.csv') ? 'text/csv' : 'application/json');
  res.sendFile(path.resolve(file.path));
});
