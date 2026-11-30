// command: view <run> [label] [out.html]  Build the HTML viewer from a scrape's files
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fail, runPython } from './pyenv.mjs';
import { DATA_DIR } from '../b30_config.mjs';

const USAGE = process.env.SKILL_USAGE || 'launch.sh';
const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  console.log(`  Usage: ${USAGE} view <run> [label] [out.html]

  Builds one HTML file with PAGE, SEO, AEO, SCHEMA and CSV tabs from a scrape's files, and prints the page's URL
  and where the file was saved. A report file the run doesn't have is listed as Missing, and gets no tab.

  <run>       the scrape's run folder, which holds page.json, seo.json, aeo.json, schema.json and product.csv
              (whichever exist). The scrape command prints it. Give either:
                - the run name, for example 2611.Nov29.1408, which is looked for in DATA_DIR, or
                - a full or relative path to the folder.
              DATA_DIR on this computer: ${DATA_DIR || '(not set; give a path)'}
  [label]     a short name shown in the HTML title as "<label> scrape viewer". Default: the page's slug,
              from the run's !_<slug> folder, or else the run name.
  [out.html]  the HTML file to write. Default: <run folder>/viewer.html

  Examples:
    ${USAGE} view 2611.Nov29.1408
    ${USAGE} view 2611.Nov29.1408 ikea-groenfink /tmp/ikea-viewer.html`);
  process.exit(0);
}
const hint = `Run: ${USAGE} view --help`;
if (args.length < 1 || args.length > 3) fail(`view needs <run>, and optionally [label] and [out.html]; got ${args.length} arguments.\n  ${hint}`);

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
let folder = args[0];
if (!isDir(folder)) {
  const inData = DATA_DIR ? join(DATA_DIR, folder) : '';
  if (!inData || !isDir(inData)) {
    fail(`run folder not found: ${folder}${DATA_DIR ? ` (not a path, and not in ${resolve(DATA_DIR)})` : ''}\n  ${hint}`);
  }
  folder = inData;
}
folder = resolve(folder);
const slug = readdirSync(folder).find((n) => n.startsWith('!_') && isDir(join(folder, n)));
const label = args[1] || (slug ? slug.slice(2) : basename(folder));
const out = args[2] || join(folder, 'viewer.html');
process.exit(runPython('make_viewer.py', [folder, label, out]));
