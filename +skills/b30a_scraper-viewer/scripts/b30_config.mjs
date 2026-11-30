// Settings for scraper-viewer: where runs are saved. Nothing is saved in the user's home folder.
//   REPO_DIR  the git clone that holds this skill (the folder with .git), found with git rev-parse
//   PROJ_DIR  set in scripts/.env (never published; see scripts/.env.example), else REPO_DIR's parent folder
//   DATA_DIR  set in scripts/.env, else PROJ_DIR/+data/DBMSs/JSONs/b30a-01. A run is saved in
//             DATA_DIR/<DATA_TS>/ (page.json, seo.json, ...), with an empty DATA_DIR/<DATA_TS>/!_<slug> folder
//             that names the URL.
//   DATA_TS   made from the clock: 2611.Nov25.2141
// A real environment variable of the same name overrides scripts/.env. With no PROJ_DIR (no .env and not in a
// git clone), DATA_DIR is empty and scrape needs --output <folder>.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENV_FILE = join(HERE, '.env');
if (existsSync(ENV_FILE)) {   // KEY=value lines; blank lines and # comments are ignored
  for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && m[2] !== '' && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const trim = (p) => (p || '').replace(/\\/g, '/').replace(/\/+$/, '');

const git = spawnSync('git', ['-C', HERE, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
export const REPO_DIR = git.status === 0 ? trim(git.stdout.trim()) : '';
export const PROJ_DIR = trim(process.env.PROJ_DIR) || (REPO_DIR ? trim(dirname(REPO_DIR)) : '');
export const DATA_DIR = trim(process.env.DATA_DIR) || (PROJ_DIR ? `${PROJ_DIR}/+data/DBMSs/JSONs/b30a-01` : '');
// Where the folders came from, for messages: "scripts/.env", "the git clone" or "".
export const DATA_FROM = process.env.DATA_DIR || process.env.PROJ_DIR ? 'scripts/.env' : (REPO_DIR ? `the git clone ${REPO_DIR}` : '');

export function dataTs(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}.${MONTHS[d.getMonth()]}${p(d.getDate())}.${p(d.getHours())}${p(d.getMinutes())}`;
}

// Environment for scrape.py: { SCRAPER_DATA_DIR, SCRAPER_DATA_TS }, or {} when DATA_DIR is empty.
export function dataEnv() {
  return DATA_DIR ? { SCRAPER_DATA_DIR: resolve(DATA_DIR), SCRAPER_DATA_TS: dataTs() } : {};
}
