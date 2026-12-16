// Runs the Super Coloring Page Maker on this computer: `node local.mjs`
// Serves the original pages untouched. The gallery is kept in local-gallery.json
// instead of MongoDB. For local use only; server.js is still the hosted version.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

const ROOT = import.meta.dirname;
const DIST = path.join(ROOT, 'dist');
const GALLERY = path.join(ROOT, 'local-gallery.json');
const PORT = process.env.PORT || 4001;
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html; charset=utf-8' };
const PAGES = { '/': 'index.html', '/gallery': 'gallery.html', '/about': 'about.html' };

const loadGallery = async () => {
  try {
    return JSON.parse(await readFile(GALLERY, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

const readBody = async (req) => {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 5_000_000) throw new Error('Drawing is too large');
  }
  return body;
};

const json = (res, data, status = 200) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

const sendFile = async (res, file) => {
  const data = await readFile(file);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  res.end(data);
};

createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const api = url.match(/^\/api\/v1\/artboard\/?([^/]*)$/);

    if (api && req.method === 'POST') {
      const canvasData = new URLSearchParams(await readBody(req)).get('canvasData');
      const artboard = { _id: randomUUID(), canvasData };
      await writeFile(GALLERY, JSON.stringify([...(await loadGallery()), artboard]));
      return json(res, artboard);
    }
    if (api) {
      const gallery = await loadGallery();
      return json(res, api[1] ? gallery.find((a) => a._id === api[1]) ?? null : gallery);
    }
    if (PAGES[url]) return await sendFile(res, path.join(ROOT, 'views', PAGES[url]));
    if (url.startsWith('/view/')) return await sendFile(res, path.join(ROOT, 'views/printView.html'));

    const file = path.join(DIST, url);
    if (!file.startsWith(DIST + path.sep)) return json(res, { error: 'Not found' }, 404);
    await sendFile(res, file);
  } catch (error) {
    const missing = ['ENOENT', 'EISDIR'].includes(error.code);
    if (!missing) console.error(error);
    json(res, { error: missing ? 'Not found' : 'Something went wrong' }, missing ? 404 : 500);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Coloring pages at http://localhost:${PORT}`));
