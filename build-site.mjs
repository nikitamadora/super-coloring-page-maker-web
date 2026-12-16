// Writes the public version of the site to site/: `npm run build:site`
// It is plain files with no server, so the gallery is left out and nobody can post to it.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = import.meta.dirname;
const SITE = path.join(ROOT, 'site');
const LIB = ['main.js', 'artboard.js', 'paint-tools.js', 'regions.js', 'popop.js'];
const CSS = ['base.css', 'canvas.css', 'maker.css', 'pages.css'];

const GALLERY_LINES = /^.*(?:href='\/gallery'|id='collection-btn'|<li>Add it to the <strong>Gallery).*\n/gm;

const writePage = async (view, folder, up) => {
  const html = await readFile(path.join(ROOT, 'views', view), 'utf8');
  const page = html
    .replace(GALLERY_LINES, '')
    .replaceAll("href='/about'", `href='${up}about/'`)
    .replaceAll("href='/'", `href='${up}'`)
    .replace(/(href|src)='\/(css|lib|images)\//g, `$1='${up}$2/`);
  if (/gallery/i.test(page) || /(?:href|src)='\//.test(page)) throw new Error(`${view} still has a gallery or root link`);
  await mkdir(path.join(SITE, folder), { recursive: true });
  await writeFile(path.join(SITE, folder, 'index.html'), page);
};

await rm(SITE, { recursive: true, force: true });
await writePage('index.html', '', './');
await writePage('about.html', 'about', '../');
for (const file of LIB) await cp(path.join(ROOT, 'dist/lib', file), path.join(SITE, 'lib', file));
for (const file of CSS) await cp(path.join(ROOT, 'dist/css', file), path.join(SITE, 'css', file));
await cp(path.join(ROOT, 'dist/images'), path.join(SITE, 'images'), { recursive: true });
await writeFile(path.join(SITE, '.nojekyll'), '');
console.log('Public site written to site/');
