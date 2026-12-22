// Runs in the audited page: axe-core's WCAG 2.2 A and AA rules and its best
// practices, plus a check axe does not make, a page wider than the screen.
// The results go into the page, which the browser then prints.

axe
  .run(document, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    },
  })
  .then((result) => {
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
    const output = document.createElement('pre');
    output.id = 'audit-results';
    output.textContent = JSON.stringify(violations);
    document.body.append(output);
  });
