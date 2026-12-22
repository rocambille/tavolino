// Prints what audit-page.js found, from the page the browser printed on
// standard input. Exits with 1 when something failed.
// Usage: chromium … --dump-dom <page> | node audit-report.js <label>

const label = process.argv[2] ?? '';
let dom = '';
process.stdin.on('data', (chunk) => {
  dom += chunk;
});
process.stdin.on('end', () => {
  const [, escapedJson] = /<pre id="audit-results">(.*?)<\/pre>/s.exec(dom) ?? [];
  if (escapedJson === undefined) {
    console.log(`${label}: no result (the page did not load, or axe did not finish)`);
    process.exit(1);
  }
  const json = escapedJson
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
  const violations = JSON.parse(json);
  console.log(`${label}: ${violations.length === 0 ? 'ok' : ''}`);
  for (const { impact, id, count, help, examples } of violations) {
    console.log(`  [${impact}] ${id} ×${count}: ${help}`);
    for (const example of examples) {
      console.log(`    ${example}`);
    }
  }
  process.exit(violations.length === 0 ? 0 : 1);
});
