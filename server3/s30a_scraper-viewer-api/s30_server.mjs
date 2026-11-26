import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import FVARS from './s30_config.js';
import { scrapeRouter } from './routes/s30_scrape.mjs';

const { HOST, PORT } = FVARS;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, process.env.CLIENT_DIR || '../../client3/c30a_scraper-viewer');
const port = Number(process.env.SERVER_PORT) || PORT;
const host = process.env.SERVER_HOST || HOST;

const app = express();

// Allow the page to be served from another origin (e.g. live-server on its own port).
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use((req, res, next) => {
  console.log(`  >> ${req.method} ${req.url}`);
  next();
});

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 's30a_scraper-viewer-api' });
});

app.use('/api', express.json({ limit: '10kb' }), scrapeRouter);

app.use(express.static(clientDir, { index: 'c30_index.html' }));

app.use((req, res) => {
  res.status(404).json({ error: 'not found' });
});

app.listen(port, host, () => {
  console.log(`  s30a_scraper-viewer-api listening on http://${host}:${port}`);
  console.log(`  Scraper Viewer page: http://localhost:${port}/`);
});
