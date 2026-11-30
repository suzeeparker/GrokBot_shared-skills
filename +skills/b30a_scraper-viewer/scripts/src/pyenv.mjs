// Shared by setup.mjs, scrape.mjs and view.mjs: find or build the Python virtual environment.
// The venv is scripts/.venv, like scripts/node_modules in an npm skill. launch.sh builds it before every command
// (and with launch.sh --install) from requirements.txt; this file checks it and builds it if it is still missing.
// The manifest, installs and publishing treat it as they treat node_modules.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..');
export const VENV = join(SCRIPTS, '.venv');
const STAMP = join(VENV, '.requirements-hash');
const REQ = join(SCRIPTS, 'requirements.txt');
const IS_WIN = process.platform === 'win32';
export const VENV_PY = IS_WIN ? join(VENV, 'Scripts', 'python.exe') : join(VENV, 'bin', 'python');
const PY_HINT = {
  win32: 'winget install Python.Python.3.12',
  darwin: 'brew install python',
  linux: 'sudo apt-get install -y python3 python3-venv',
}[process.platform] || 'install Python 3.10 or newer';

export function fail(msg) {
  console.error(`  Error: ${msg}`);
  process.exit(1);
}

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opts });

function reqHash() {
  const text = readFileSync(REQ).toString('latin1').replace(/\r\n/g, '\n');
  return createHash('sha256').update(text, 'latin1').digest('hex');
}

function venvReady() {
  if (!existsSync(VENV_PY)) return false;
  let saved = '';
  try { saved = readFileSync(STAMP, 'utf8'); } catch { return false; }
  if (saved !== reqHash()) return false;
  return run(VENV_PY, ['-c', 'import trafilatura, lxml']).status === 0;
}

// The first system Python 3.10+ that has venv and ssl.
function systemPython() {
  const candidates = IS_WIN ? [['py', '-3'], ['python'], ['python3']] : [['python3'], ['python']];
  for (const [cmd, ...pre] of candidates) {
    const r = run(cmd, [...pre, '-c', 'import sys,venv,ssl; sys.exit(0 if sys.version_info>=(3,10) else 1)']);
    if (r.status === 0) return { cmd, pre };
  }
  fail(`Python 3.10 or newer (with venv and ssl) is not installed or not in PATH. For example: ${PY_HINT}`);
}

// Returns the path of a venv interpreter that has the pinned packages, building the venv if needed.
export function ensureVenv() {
  if (venvReady()) return VENV_PY;
  const { cmd, pre } = systemPython();
  console.error(`  OK Python packages are being installed in scripts/.venv. It could take a few minutes.`);
  rmSync(VENV, { recursive: true, force: true });
  let r = run(cmd, [...pre, '-m', 'venv', VENV], { stdio: ['ignore', 2, 2] });
  if (r.status !== 0) fail('could not create the virtual environment (is the python venv package installed?).');
  r = run(VENV_PY, ['-m', 'pip', 'install', '--disable-pip-version-check', '-r', REQ], { stdio: ['ignore', 2, 2] });
  if (r.status !== 0) fail('pip install failed.');
  writeFileSync(STAMP, reqHash());
  return VENV_PY;
}

// Run a Python script from src/ with the venv interpreter and return its exit code.
export function runPython(script, args, extraEnv = {}) {
  const py = ensureVenv();
  const r = spawnSync(py, [join(SCRIPTS, 'src', script), ...args], {
    stdio: 'inherit',
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONIOENCODING: 'utf-8', ...extraEnv },
  });
  return r.status ?? 1;
}
