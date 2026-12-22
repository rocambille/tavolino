// Runs in the audited page: axe-core's WCAG 2.2 A and AA rules and its best
// practices, plus checks axe does not make: a page wider than the screen,
// and what the scene menu, which stays on screen, may hide.
// The results go into the page, which the browser then prints.

axe
  .run(document, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
  })
  .then(async (result) => {
    const violations = result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      count: violation.nodes.length,
      examples: violation.nodes
        .slice(0, 2)
        .map((node) => `${node.target.join(' ')}: ${node.failureSummary.split('\n')[1] ?? ''}`),
    }));
    const overflow = document.documentElement.scrollWidth - innerWidth;
    if (overflow > 0) {
      const wideElements = [...document.querySelectorAll('main *')].filter(
        (element) => element.getBoundingClientRect().right > innerWidth + 1,
      );
      violations.push({
        id: 'reflow',
        impact: 'serious',
        help: `The page scrolls sideways by ${overflow} px`,
        count: wideElements.length,
        examples: wideElements
          .slice(-2)
          .map((element) => `${element.tagName}.${element.className}`),
      });
    }
    violations.push(...(await menuViolations()));
    const output = document.createElement('pre');
    output.id = 'audit-results';
    output.textContent = JSON.stringify(violations);
    document.body.append(output);
  });

// With the menu at its tallest (the update notice shown), a scene chosen in
// it must not end up under it (WCAG 2.4.11), and reaching the menu's own
// summary with the keyboard must not scroll the page.
async function menuViolations() {
  const contents = document.querySelector('.contents');
  if (!contents) {
    return [];
  }
  await new Promise((resolve) =>
    document.readyState === 'complete' ? resolve() : addEventListener('load', resolve),
  );
  window.showUpdateTime?.();
  await nextFrames();
  const violations = [];
  const links = [...contents.querySelectorAll('a[data-place]')].filter(
    (link) => document.getElementById(link.hash.slice(1))?.getClientRects().length > 0,
  );
  const link = links[Math.floor(links.length / 2)];
  if (link) {
    contents.querySelector('details').open = true;
    link.click();
    await nextFrames();
    const target = document.getElementById(link.hash.slice(1));
    const title = target.querySelector('h2, h3') ?? target;
    const hidden = contents.getBoundingClientRect().bottom - title.getBoundingClientRect().top;
    if (hidden > 1) {
      violations.push({
        id: 'hidden-under-menu',
        impact: 'serious',
        help: `A scene chosen in the menu has its title ${Math.round(hidden)} px under the menu`,
        count: 1,
        examples: [link.dataset.place],
      });
    }
  }
  // From where the jump left the page: at its top, nothing could scroll.
  const scrollBefore = scrollY;
  contents.querySelector('summary').focus();
  await nextFrames();
  if (Math.abs(scrollY - scrollBefore) > 1) {
    violations.push({
      id: 'menu-focus-scrolls',
      impact: 'moderate',
      help: `Reaching the menu's summary scrolls the page by ${Math.round(scrollY - scrollBefore)} px`,
      count: 1,
      examples: [],
    });
  }
  return violations;
}

// Time for the page to be drawn again. --dump-dom draws no animation
// frames: requestAnimationFrame would never answer.
function nextFrames() {
  return new Promise((resolve) => setTimeout(resolve, 200));
}
