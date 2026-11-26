// Settings for s30a_scraper-viewer-api. Secrets belong in .env, not in this file.

export default {
  APP_VERSION: '1.00',

  HOST: '0.0.0.0',
  PORT: 50080,

// The skill's public entry point, relative to this folder: server3/s30a_scraper-viewer-api -> repo root -> +skills.
// Override with SKILL_LAUNCH in .env or the environment.
  SKILL_LAUNCH: '../../+skills/b30_lean-input/b30a_scraper-viewer/launch.sh',

// Words accepted for Data Types (the skill's --only option). "all" is every report.
  VALID_TYPES: ['page', 'seo', 'aeo', 'schema', 'product', 'all'],
  DEFAULT_TYPES: 'all',

// Only these files of a run can be fetched by the page.
  FILE_NAMES: ['page.json', 'seo.json', 'aeo.json', 'schema.json', 'product.json', 'product.csv', 'metrics.json'],

  MAX_URL_LENGTH: 2000,
  MAX_RUNS: 50,
// The first scrape on a computer also builds the Python environment, so allow time.
  SCRAPE_TIMEOUT_MS: 180 * 1000,
};
