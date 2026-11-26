// Settings for scraper-viewer (not secrets; secrets go in scripts/.env). Edit the folders for each OS here.
// A real environment variable of the same name overrides a value.
//   DATA_DIR  where runs are saved. A run is saved in DATA_DIR/<DATA_TS>/ (page.json, seo.json, ...), and the
//             scraper also creates the empty folder DATA_DIR/<DATA_TS>/!_<slug>, which names the URL.
//   DATA_TS   made from the clock: 2611.Nov25.2141
// With no DATA_DIR (an OS left empty below), runs go to ~/Tools/scraper-viewer/output/<slug>-<timestamp>/.
import { resolve } from 'node:path';

const OS = { win32: 'windows', darwin: 'mac' }[process.platform] ?? 'linux';
const FOLDERS = {
  windows: { PROJ_DIR: 'E:/Repos/Robin/GrokBot_/', REPO_DIR: 'E:/Repos/Robin/GrokBot_/dev01-robin' },
  mac: {},
  linux: {},
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const PROJ_DIR = process.env.PROJ_DIR ?? FOLDERS[OS].PROJ_DIR ?? '';
export const REPO_DIR = process.env.REPO_DIR ?? FOLDERS[OS].REPO_DIR ?? '';
export const DATA_DIR = process.env.DATA_DIR ?? (PROJ_DIR ? `${PROJ_DIR}/+data/DBMSs/JSONs/b30.1-01` : '');

export function dataTs(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getFullYear() % 100)}${p(d.getMonth() + 1)}.${MONTHS[d.getMonth()]}${p(d.getDate())}.${p(d.getHours())}${p(d.getMinutes())}`;
}

// Environment for scrape.py: { SCRAPER_DATA_DIR, SCRAPER_DATA_TS }, or {} when DATA_DIR is empty.
export function dataEnv() {
  return DATA_DIR ? { SCRAPER_DATA_DIR: resolve(DATA_DIR), SCRAPER_DATA_TS: dataTs() } : {};
}
