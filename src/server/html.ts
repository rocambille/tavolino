// The HTML every page shares, and the escaping that keeps texts from being
// read as HTML.

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function renderLayout(title: string, body: string): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/app.css">
<script src="/app.js" defer></script>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;
}

export function renderLink(link: string, shareLabel: string): string {
  return `<input class="link-text" value="${escapeHtml(link)}" readonly aria-label="Lien">
  <button data-share="${escapeHtml(link)}">${escapeHtml(shareLabel)}</button>`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
