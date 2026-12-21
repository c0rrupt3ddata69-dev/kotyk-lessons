import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const ALLOWED_FILES = new Set([
  'index.html',
  'style.css',
  'db.js',
  'sw.js',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache');
  next();
});

app.use('/js', express.static(path.join(__dirname, 'js'), {
  index: false,
  dotfiles: 'ignore',
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (MIME_TYPES[ext]) res.setHeader('Content-Type', MIME_TYPES[ext]);
  },
}));

app.use('/fonts', express.static(path.join(__dirname, 'fonts'), {
  index: false,
  dotfiles: 'ignore',
  setHeaders(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (MIME_TYPES[ext]) res.setHeader('Content-Type', MIME_TYPES[ext]);
  },
}));

app.get('/', (_req, res) => {
  res.setHeader('Content-Type', MIME_TYPES['.html']);
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/:file', (req, res, next) => {
  const name = req.params.file;
  if (!ALLOWED_FILES.has(name)) return next();
  const fullPath = path.join(__dirname, name);
  if (!fs.existsSync(fullPath)) return next();
  const ext = path.extname(name).toLowerCase();
  if (MIME_TYPES[ext]) res.setHeader('Content-Type', MIME_TYPES[ext]);
  res.sendFile(fullPath);
});

app.use((req, res) => {
  if (req.method === 'GET' && req.accepts('html')) {
    res.setHeader('Content-Type', MIME_TYPES['.html']);
    return res.sendFile(path.join(__dirname, 'index.html'));
  }
  res.status(404).end();
});

app.listen(PORT, HOST, () => {
  console.log(`Kotyk Lessons server running at http://${HOST}:${PORT}`);
});
