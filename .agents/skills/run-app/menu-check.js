// Checks what the scene menu, which stays on screen, may hide (WCAG 2.4.11):
// with the menu at its tallest (the update notice shown), a scene chosen in
// it must not end up under it, and reaching the menu's summary must not
// scroll the page. It runs in a browser that draws every frame: --dump-dom
// draws them only now and then, so the menu's new height may never be
// measured there. Exits with 1 when something failed.
// Usage: node menu-check.js <page url> <folder> <label>

import { openPage } from './browser.js';

const [url, folder, label] = process.argv.slice(2);
// The audit's window, which the saved page zooms to a screen 320 px wide.
const page = await openPage(url, folder, { width: 500, height: 1250 });
let problems;
try {
  problems = await page.evaluate(`(${menuProblems})()`);
} finally {
  await page.close();
}
console.log(`${label} (menu): ${problems.length === 0 ? 'ok' : ''}`);
for (const problem of problems) {
  console.log(`  ${problem}`);
}
process.exit(problems.length === 0 ? 0 : 1);

// Runs in the page, and waits on events, not on time. The app's
// ResizeObserver records the menu's height; one made after it is told after
// it, in the same frame. A jump to a scene, and the scroll a focus makes,
// are done when the call returns.
async function menuProblems() {
  const contents = document.querySelector('.contents');
  const isResized = new Promise((resolve) => {
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(contents);
  });
  window.showLiveUpdateNotice('Texte mis à jour à 20 h 41');
  await isResized;
  const problems = [];

  const links = [...contents.querySelectorAll('a[data-place]')].filter(
    (link) => document.getElementById(link.hash.slice(1))?.getClientRects().length > 0,
  );
  const link = links[Math.floor(links.length / 2)];
  contents.querySelector('details').open = true;
  link.click();
  const target = document.getElementById(link.hash.slice(1));
  const title = target.querySelector('h2, h3') ?? target;
  const hidden = contents.getBoundingClientRect().bottom - title.getBoundingClientRect().top;
  if (hidden > 1) {
    problems.push(`${link.dataset.place}: its title is ${Math.round(hidden)} px under the menu`);
  }

  // From where the jump left the page: at its top, nothing could scroll.
  const scrollBefore = scrollY;
  contents.querySelector('summary').focus();
  const scrolled = Math.round(scrollY - scrollBefore);
  if (scrolled !== 0) {
    problems.push(`reaching the menu's summary scrolls the page by ${scrolled} px`);
  }
  return problems;
}
