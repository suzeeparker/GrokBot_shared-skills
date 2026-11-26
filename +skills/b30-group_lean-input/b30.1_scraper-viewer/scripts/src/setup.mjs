// launch.sh setup: create the Python environment (one time per computer) and report what it found.
import { spawnSync } from 'node:child_process';
import { TOOL_HOME, VENV_PY, ensureVenv } from './pyenv.mjs';

if (process.argv.includes('-h') || process.argv.includes('--help')) {
  console.log(`  Usage: launch.sh setup

  Creates ${TOOL_HOME}/.venv and installs the pinned packages from scripts/requirements.txt
  if they are missing or out of date. Safe to repeat. The scrape and view commands do this on
  first use, so running it is optional.`);
  process.exit(0);
}

ensureVenv();
const py = spawnSync(VENV_PY, ['--version'], { encoding: 'utf8' });
const tf = spawnSync(VENV_PY, ['-c', 'import trafilatura; print(trafilatura.__version__)'], { encoding: 'utf8' });
console.log(`  OK ${(py.stdout || py.stderr).trim()} in ${VENV_PY}`);
console.log(`  OK trafilatura ${tf.stdout.trim()}`);
console.log(`  Output folder: ${TOOL_HOME}/output`);
