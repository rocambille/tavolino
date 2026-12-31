// Lays screenshots side by side in one image, each under its file name, for
// the user to compare versions of a screen at a glance. ImageMagick is not
// installed here: Chromium draws the sheet, in a blank page with the images
// inline, since the snap Chromium cannot read files in /tmp.
// Usage: node .agents/skills/run-app/sheet.js <sheet.png> <screenshot.png>...

import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { openPage } from './browser.js';

const GAP = 12;
const CAPTION_HEIGHT = 40;

const [sheet, ...screenshots] = process.argv.slice(2).map((path) => resolve(path));
if (sheet === undefined || screenshots.length === 0) {
  console.error('Usage: node sheet.js <sheet.png> <screenshot.png>...');
  process.exit(1);
}

// A PNG gives its size in its first chunk.
function sizeOf(path) {
  const header = readFileSync(path).subarray(16, 24);
  return { width: header.readUInt32BE(0), height: header.readUInt32BE(4) };
}

const sizes = screenshots.map(sizeOf);
const width = sizes.reduce((total, size) => total + size.width + GAP, GAP);
const height = Math.max(...sizes.map((size) => size.height)) + CAPTION_HEIGHT + 2 * GAP;
const figures = screenshots
  .map(
    (path) =>
      `<figure><figcaption>${basename(path, '.png')}</figcaption><img src="data:image/png;base64,${readFileSync(path).toString('base64')}"></figure>`,
  )
  .join('');
const html = `<style>
body { margin: 0; display: flex; gap: ${GAP}px; padding: ${GAP}px; background: #888; font: bold 20px sans-serif; }
figure { margin: 0; } figcaption { height: ${CAPTION_HEIGHT}px; color: #fff; } img { display: block; }
</style>${figures}`;

const page = await openPage('about:blank', `${dirname(sheet)}/sheet-browser`, { width, height });
try {
  await page.evaluate(`document.body.outerHTML = ${JSON.stringify(`<body>${html}</body>`)};
    Promise.all([...document.images].map((image) => image.decode())).then(() => document.images.length)`);
  const drawn = await page.evaluate('document.images.length');
  if (drawn !== screenshots.length) {
    throw new Error(`${drawn} of ${screenshots.length} screenshots drawn`);
  }
  await page.screenshot(sheet);
} finally {
  await page.close();
}
console.log(`${screenshots.length} screenshots side by side in ${sheet}`);
