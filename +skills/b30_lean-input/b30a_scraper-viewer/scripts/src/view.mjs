// launch.sh view: build the single-file HTML viewer from a scrape's output files.
import { fail, runPython } from './pyenv.mjs';

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  console.log(`  Usage: launch.sh view <folder> <label> <out.html>

  <folder> is a scrape's run folder, for example <DATA_DIR>/2611.Nov25.2141.
  Uses whichever of page.json, seo.json, aeo.json, schema.json and product.csv exist and builds one
  HTML file with PAGE, SEO, AEO, SCHEMA and CSV tabs. Prints the output path and the tabs built.`);
  process.exit(0);
}
if (args.length !== 3) fail('usage: launch.sh view <folder> <label> <out.html>');
process.exit(runPython('make_viewer.py', args));
