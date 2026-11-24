// Classic browser script (no import/export). Loaded before c21_client.js, which reads C21_CONFIG.
// API_PORT is s21's port. When the page is served by s21 itself the API is same-origin;
// from another server (e.g. VS Code Live Server) it is called on API_PORT.
const C21_API_PORT = '50071';
const C21_CONFIG = {
  API_BASE: location.port === C21_API_PORT ? '/api' : `http://${location.hostname || 'localhost'}:${C21_API_PORT}/api`,
  RANGES: ['1D', '1W', '1M', '6M', '1Y'],
  DEFAULT_RANGE: '6M',
  HEADINGS: {
    '1D': 'Intraday (5-minute)',
    '1W': 'Last week (30-minute)',
    '1M': 'Daily prices (1 month)',
    '6M': 'Daily prices (6 months)',
    '1Y': 'Weekly prices (1 year)',
  },
};
