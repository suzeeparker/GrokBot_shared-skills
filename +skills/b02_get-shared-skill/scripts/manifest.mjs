// Build or verify scripts/MANIFEST.json for the skill.
// Usage: node manifest.mjs <skillRoot> [--write]
// Hashes are SHA-256 of file content with CRLF folded to LF, so a Windows
// checkout with autocrlf matches a Linux checkout.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = process.argv[2];
const write = process.argv.includes('--write');
if (!root) { console.error('  Error: skill root is required.'); process.exit(2); }

const MANIFEST = join(root, 'scripts', 'MANIFEST.json');
const SKIP_DIRS = new Set(['node_modules', '.venv', '.git']);
const SKIP_FILES = new Set(['.env', 'publish.sh', 'publish.txt']);
const BACKUP = /_v\d/;   // backups (matches the repo .gitignore *_v[0-9]*): never published, so never listed

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !BACKUP.test(e.name)) walk(p, out); }
    else if (!SKIP_FILES.has(e.name) && !BACKUP.test(e.name)) out.push(p);
  }
  return out;
}

function hash(p) {
  const text = readFileSync(p).toString('latin1').replace(/\r\n/g, '\n');
  return createHash('sha256').update(text, 'latin1').digest('hex');
}

function skillMeta() {
  const md = readFileSync(join(root, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  const fm = md.match(/^---\n([\s\S]*?)\n---/);
  const get = (k) => fm && (fm[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim();
  // version lives in metadata, e.g. metadata: { version: "1.0.0" }
  const version = fm && (fm[1].match(/^metadata:.*\bversion:\s*"?([^"\s},]+)/m) || [])[1];
  return { name: get('name'), version };
}

const files = {};
for (const p of walk(root).sort()) {
  const rel = relative(root, p).split(sep).join('/');
  if (rel === 'scripts/MANIFEST.json') continue;
  files[rel] = hash(p);
}
const { name, version } = skillMeta();
if (!name || !version) { console.error('  Error: SKILL.md frontmatter needs name and metadata: { version: ... }.'); process.exit(2); }

if (write) {
  writeFileSync(MANIFEST, JSON.stringify({ name, version, files }, null, 2) + '\n');
  console.log(`  Wrote scripts/MANIFEST.json: ${name} v${version}, ${Object.keys(files).length} files`);
  process.exit(0);
}

if (!existsSync(MANIFEST)) { console.error('  FAIL scripts/MANIFEST.json is missing (run: skillr.sh verify <skill> --write)'); process.exit(1); }
const m = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const problems = [];
if (m.version !== version) problems.push(`version mismatch: SKILL.md ${version}, MANIFEST.json ${m.version}`);
for (const [f, h] of Object.entries(m.files)) {
  if (!(f in files)) problems.push(`missing: ${f}`);
  else if (files[f] !== h) problems.push(`changed: ${f}`);
}
for (const f of Object.keys(files)) if (!(f in m.files)) problems.push(`unlisted: ${f}`);

if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  console.error(`  ${problems.length} problem(s). ${name} v${version} does not match its manifest.`);
  console.error(`  If the change was intended, bump metadata.version in SKILL.md, then in the master run: skillr.sh verify ${name} --write`);
  process.exit(1);
}
console.log(`  OK ${name} v${version}: ${Object.keys(files).length} files match MANIFEST.json`);
