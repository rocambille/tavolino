// Runs in the audited page: axe-core's WCAG 2.2 A and AA rules and its best
// practices, plus a check axe does not make, a page wider than the screen.
// Axe skips what the page hides until asked: it runs again with the
// fold-outs of the content open and every link shown by QR code, and names
// what fails only then « (when shown) ». The results go into the page, which
// the browser then prints.

const RULES = {
  runOnly: {
    type: 'tag',
    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
  },
};

function violationsOf(result) {
  return result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    count: violation.nodes.length,
    examples: violation.nodes
      .slice(0, 2)
      .map((node) => `${node.target.join(' ')}: ${node.failureSummary.split('\n')[1] ?? ''}`),
  }));
}

// Returns how many things it showed.
function showHidden() {
  const foldOuts = [...document.querySelectorAll('main details:not([open])')];
  const qrCodeTabs = [
    ...document.querySelectorAll('.link-tabs input[value="qr-code"]:not(:checked)'),
  ];
  for (const foldOut of foldOuts) {
    foldOut.open = true;
  }
  for (const tab of qrCodeTabs) {
    tab.checked = true;
  }
  return foldOuts.length + qrCodeTabs.length;
}

function reflowViolations() {
  const overflow = document.documentElement.scrollWidth - innerWidth;
  if (overflow <= 0) {
    return [];
  }
  const wideElements = [...document.querySelectorAll('main *')].filter(
    (element) => element.getBoundingClientRect().right > innerWidth + 1,
  );
  return [
    {
      id: 'reflow',
      impact: 'serious',
      help: `The page scrolls sideways by ${overflow} px`,
      count: wideElements.length,
      examples: wideElements.slice(-2).map((element) => `${element.tagName}.${element.className}`),
    },
  ];
}

async function audit() {
  const violations = violationsOf(await axe.run(document, RULES));
  if (showHidden() > 0) {
    const seen = new Set(violations.map(({ id }) => id));
    const whenShown = violationsOf(await axe.run(document, RULES));
    for (const violation of whenShown.filter(({ id }) => !seen.has(id))) {
      violations.push({ ...violation, id: `${violation.id} (when shown)` });
    }
  }
  violations.push(...reflowViolations());
  const output = document.createElement('pre');
  output.id = 'audit-results';
  output.textContent = JSON.stringify(violations);
  document.body.append(output);
}

audit();
