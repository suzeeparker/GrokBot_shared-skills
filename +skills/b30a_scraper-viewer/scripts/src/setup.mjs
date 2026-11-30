// command: setup  Create the Python environment in scripts/.venv
import { spawnSync } from 'node:child_process';
import { VENV_PY, ensureVenv } from './pyenv.mjs';
import { DATA_DIR, DATA_FROM } from '../b30_config.mjs';

if (process.argv.includes('-h') || process.argv.includes('--help')) {
  console.log(`  Usage: ${process.env.SKILL_USAGE || 'launch.sh'} setup

  Makes sure scripts/.venv has the pinned packages from scripts/requirements.txt, and reports the Python
  version and where runs are saved. launch.sh builds scripts/.venv before every command, so running
  setup is optional.`);
  process.exit(0);
}

ensureVenv();
const py = spawnSync(VENV_PY, ['--version'], { encoding: 'utf8' });
const tf = spawnSync(VENV_PY, ['-c', 'import trafilatura; print(trafilatura.__version__)'], { encoding: 'utf8' });
console.log(`  OK ${(py.stdout || py.stderr).trim()} in ${VENV_PY}`);
console.log(`  OK trafilatura ${tf.stdout.trim()}`);
console.log(`  Runs are saved in: ${DATA_DIR ? `${DATA_DIR} (from ${DATA_FROM})` : '(not set: set PROJ_DIR in scripts/.env, or give scrape --output)'}`);
