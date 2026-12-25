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
const PAGES = { '/': 'index.html', '/gallery': 'gallery.html', '/about': 'about.html', '/view': 'printView.html' };

// Drawings saved the old way ({ _id, canvasData }) are read as the new shape.
const loadGallery = async () => {
  try {
    const saved = JSON.parse(await readFile(GALLERY, 'utf8'));
    return saved.map((d, i) => (d.data ? d : { id: d._id, data: d.canvasData, createdAt: i + 1 }));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};
const saveGallery = (gallery) => writeFile(GALLERY, JSON.stringify(gallery));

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
    // The same gallery doors as nikitamadora.com (/api/color/drawings), minus the
    // locks: on this computer everyone is Kita, so every drawing can be changed.
    const api = url.match(/^\/api\/color\/drawings\/?([^/]*)$/);
    if (api) {
      const gallery = await loadGallery();
      const [, id] = api;
      const found = gallery.find((d) => d.id === id);
      if (!id && req.method === 'GET') {
        return json(res, { drawings: gallery.toReversed(), next: null, admin: true });
      }
      if (!id && req.method === 'POST') {
        const drawing = { id: randomUUID(), data: JSON.parse(await readBody(req)).canvasData, createdAt: Date.now() };
        await saveGallery([...gallery, drawing]);
        return json(res, { id: drawing.id }, 201);
      }
      if (!found) return json(res, { error: 'That drawing is not in the gallery.' }, 404);
      if (req.method === 'GET') return json(res, { ...found, admin: true });
      if (req.method === 'PATCH') {
        const { hidden, canvasData } = JSON.parse(await readBody(req));
        if (typeof hidden === 'boolean') found.hidden = hidden || undefined;
        if (canvasData) found.data = canvasData;
        await saveGallery(gallery);
        return json(res, { ok: true });
      }
      if (req.method === 'DELETE') {
        await saveGallery(gallery.filter((d) => d !== found));
        return json(res, { ok: true });
      }
    }
    if (PAGES[url]) return await sendFile(res, path.join(ROOT, 'views', PAGES[url]));

    const file = path.join(DIST, url);
    if (!file.startsWith(DIST + path.sep)) return json(res, { error: 'Not found' }, 404);
    await sendFile(res, file);
  } catch (error) {
    const missing = ['ENOENT', 'EISDIR'].includes(error.code);
    if (!missing) console.error(error);
    json(res, { error: missing ? 'Not found' : 'Something went wrong' }, missing ? 404 : 500);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Coloring pages at http://localhost:${PORT}`));
