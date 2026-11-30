// command: scrape --url <url> --only all  Fetch a page and write the JSON and CSV reports
import { runPython } from './pyenv.mjs';
import { DATA_DIR, DATA_FROM, dataEnv } from '../b30_config.mjs';

const USAGE = process.env.SKILL_USAGE || 'launch.sh';
const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  console.log(`  Usage: ${USAGE} scrape --url <url> [--only page,seo,aeo,schema,product|all] [--output <folder>] [--retain-html]
         ${USAGE} scrape --message-file <file>
         ${USAGE} scrape --version

  Fetches one public http(s) page and writes page.json, seo.json, aeo.json, schema.json, product.json,
  product.csv and metrics.json into one folder. --only all writes every report.
  Folder: --output if given, else DATA_DIR/<yymm.MonDD.HHMM>, plus an empty DATA_DIR/<yymm.MonDD.HHMM>/!_<slug>
  folder that names the URL. DATA_DIR comes from PROJ_DIR in scripts/.env, or else from the git clone the skill is in.
  DATA_DIR on this computer: ${DATA_DIR ? `${DATA_DIR} (from ${DATA_FROM})` : '(not set: give --output, or set PROJ_DIR in scripts/.env)'}
  Exit 0: reports written. Exit 1: fetch failed or site blocked a plain request. Exit 2: refused.`);
  process.exit(args.length === 0 ? 1 : 0);
}
const own = args.includes('--output') || args.includes('--version');
if (!own && args.includes('--url') && !DATA_DIR) {
  console.error(`  Error: no folder to save the run in. Set PROJ_DIR in scripts/.env (copy scripts/.env.example),
  or give --output <folder>. Run: ${USAGE} scrape --help`);
  process.exit(1);
}
process.exit(runPython('scrape.py', args, own ? {} : dataEnv()));
