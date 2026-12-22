// Serves the audited pages and axe-core to the browser over HTTP: the
// Chromium on this machine is a snap, which cannot open files in /tmp.
// Usage: node audit-server.js <folder> <port>

import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, normalize } from 'node:path';

const [folder = '.', port = '3991'] = process.argv.slice(2);

createServer(async (request, response) => {
  const path = normalize(join(folder, new URL(request.url ?? '/', 'http://localhost').pathname));
  const contentType = path.endsWith('.js')
    ? 'text/javascript'
    : path.endsWith('.css')
      ? 'text/css'
      : 'text/html; charset=utf-8';
  try {
    if (!path.startsWith(normalize(folder))) {
      throw new Error('Outside the folder.');
    }
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type': contentType }).end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(port), '127.0.0.1', () => console.log(`Listening on ${port}`));
