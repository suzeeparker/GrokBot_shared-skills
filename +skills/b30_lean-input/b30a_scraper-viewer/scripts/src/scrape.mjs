// launch.sh scrape: run scrape.py (the page extractor) in the Python environment.
import { TOOL_HOME, runPython } from './pyenv.mjs';
import { dataEnv } from '../b30_config.mjs';

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  console.log(`  Usage: launch.sh scrape --url <url> [--only page,seo,aeo,schema,product|all] [--output <folder>] [--retain-html]
         launch.sh scrape --message-file <file>
         launch.sh scrape --version

  Fetches one public http(s) page and writes page.json, seo.json, aeo.json, schema.json, product.json,
  product.csv and metrics.json into one folder. --only all writes every report.
  Folder: --output if given, else DATA_DIR/<yymm.MonDD.HHMM> from scripts/b30_config.mjs,
  plus an empty DATA_DIR/<yymm.MonDD.HHMM>/!_<slug> folder that names the URL. Else ${TOOL_HOME}/output/<slug>-<timestamp>.
  Exit 0: reports written. Exit 1: fetch failed or site blocked a plain request. Exit 2: refused.`);
  process.exit(args.length === 0 ? 1 : 0);
}
const env = args.includes('--output') || args.includes('--version') ? {} : dataEnv();
process.exit(runPython('scrape.py', args, env));
