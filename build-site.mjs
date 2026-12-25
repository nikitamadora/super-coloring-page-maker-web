// Writes the public version of the site as plain files with no server.
// The gallery is left out, so nobody can post to it.
//
//   npm run build:site                        site/, for GitHub Pages (relative links)
//   node build-site.mjs /color <out> <fonts>  for nikitamadora.com/color: links start
//                                             with /color, and the fonts come from that
//                                             site's own files, because its security
//                                             rules block Google Fonts
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [, , base, out, fonts] = process.argv;
const ROOT = import.meta.dirname;
const SITE = out ? path.resolve(out) : path.join(ROOT, 'site');
const LIB = ['main.js', 'artboard.js', 'paint-tools.js', 'color-picker.js', 'regions.js', 'popop.js'];
const CSS = ['base.css', 'canvas.css', 'maker.css', 'pages.css'];
const FONTS = ['Fraunces-Variable.ttf', 'Fraunces-OFL.txt', 'DMSans-Variable.ttf', 'DMSans-OFL.txt'];
const FONTS_CSS = `@font-face { font-family: Fraunces; src: url('../fonts/Fraunces-Variable.ttf'); font-weight: 100 900; font-display: swap; }
@font-face { font-family: 'DM Sans'; src: url('../fonts/DMSans-Variable.ttf'); font-weight: 100 1000; font-display: swap; }
`;

const GALLERY_LINES = /^.*(?:href='\/gallery'|id='collection-btn'|<li>Add it to the <strong>Gallery).*\n/gm;
const GOOGLE_LINES = /^.*href='https:\/\/fonts\..*\n/gm;

if (base && !(out && fonts)) throw new Error('Usage: node build-site.mjs /color <out> <fonts folder>');

const writePage = async (view, folder, up) => {
  const home = base ?? up;
  const about = base ? `${base}/about` : `${up}about/`;
  const files = base ? `${base}/` : up;
  let page = (await readFile(path.join(ROOT, 'views', view), 'utf8'))
    .replace(GALLERY_LINES, '')
    .replace(/(href|src)='\/(css|lib|images)\//g, `$1='${files}$2/`)
    .replaceAll("href='/about'", `href='${about}'`)
    .replaceAll("href='/'", `href='${home}'`);
  if (base) page = page.replace(GOOGLE_LINES, '').replace("    <link rel='stylesheet'", `    <link rel='stylesheet' href='${files}css/fonts.css'>\n    <link rel='stylesheet'`);
  const rootLinks = page.match(/(?:href|src)='\/[^']*/g) ?? [];
  if (/gallery/i.test(page) || rootLinks.some((link) => !base || !link.includes(`'${base}`))) throw new Error(`${view} still has a gallery or root link`);
  await mkdir(path.join(SITE, folder), { recursive: true });
  await writeFile(path.join(SITE, folder, 'index.html'), page);
};

await rm(SITE, { recursive: true, force: true });
await writePage('index.html', '', './');
await writePage('about.html', 'about', '../');
for (const file of LIB) await cp(path.join(ROOT, 'dist/lib', file), path.join(SITE, 'lib', file));
for (const file of CSS) await cp(path.join(ROOT, 'dist/css', file), path.join(SITE, 'css', file));
await cp(path.join(ROOT, 'dist/images'), path.join(SITE, 'images'), { recursive: true });
if (base) {
  for (const file of FONTS) await cp(path.join(fonts, file), path.join(SITE, 'fonts', file));
  await writeFile(path.join(SITE, 'css/fonts.css'), FONTS_CSS);
} else {
  await writeFile(path.join(SITE, '.nojekyll'), '');
}
console.log(`Public site written to ${SITE}`);
