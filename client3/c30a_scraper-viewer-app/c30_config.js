// Classic browser script (no import/export). Loaded before c30_client.js, which reads C30_CONFIG.
// API_PORT is s30's port. When the page is served by s30 itself the API is same-origin;
// from another server (e.g. live-server) it is called on API_PORT.
const C30_API_PORT = '50080';
const C30_CONFIG = {
  API_BASE: location.port === C30_API_PORT ? '/api' : `http://${location.hostname || 'localhost'}:${C30_API_PORT}/api`,
  DEFAULT_TYPES: 'all',
  DEFAULT_URL: '',
};
