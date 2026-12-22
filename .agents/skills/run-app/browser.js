// Drives headless Chromium through its DevTools protocol, for what
// --dump-dom cannot do: keep a page open while the play changes, lay it out
// as on a phone narrower than the 500 px window, and take a real screenshot.
// Usage, from a script in the scratch folder:
//   import { openPage } from '<repo>/.agents/skills/run-app/browser.js';
//   const page = await openPage(url, folder);           // 360 × 740 by default
//   await page.evaluate('document.title');              // any expression, awaited
//   await page.screenshot(`${folder}/page.png`);        // what is on the screen
//   await page.close();                                  // always, in a finally

import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

// A phone's screen, which the 500 px headless window cannot be.
export async function openPage(url, folder, { width = 360, height = 740, port = 9333 } = {}) {
  const devtools = `http://127.0.0.1:${port}`;
  if (await answers(devtools)) {
    throw new Error(`Port ${port} is taken: close the other browser or give another port.`);
  }
  spawn(
    'chromium-browser',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${folder}/devtools-browser`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const target = await retry(() =>
    fetch(`${devtools}/json/new?about:blank`, { method: 'PUT' }).then((reply) => reply.json()),
  );
  const call = await connect(target.webSocketDebuggerUrl);
  await call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await call('Page.navigate', { url });

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };
  await retry(async () => {
    const isLoaded = await evaluate(
      `location.href !== 'about:blank' && document.readyState === 'complete'`,
    );
    if (!isLoaded) {
      throw new Error('The page is still loading.');
    }
  });

  return {
    evaluate,
    async screenshot(path) {
      const { data } = await call('Page.captureScreenshot', { format: 'png' });
      await writeFile(path, Buffer.from(data, 'base64'));
    },
    // Node cannot kill the snap Chromium (EACCES): it is asked to close.
    async close() {
      const version = await fetch(`${devtools}/json/version`).then((reply) => reply.json());
      const browserCall = await connect(version.webSocketDebuggerUrl);
      browserCall('Browser.close').catch(() => {});
      await retry(async () => {
        if (await answers(devtools)) {
          throw new Error('The browser is still open.');
        }
      });
    },
  };
}

// Sends a DevTools command and waits for its result.
async function connect(address) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve);
    socket.addEventListener('error', reject);
  });
  const pending = new Map();
  let nextId = 1;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const reply = pending.get(message.id);
    if (reply) {
      pending.delete(message.id);
      if (message.error) {
        reply.reject(new Error(message.error.message));
      } else {
        reply.resolve(message.result);
      }
    }
  });
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
}

function answers(address) {
  return fetch(`${address}/json/version`).then(
    () => true,
    () => false,
  );
}

// Ten seconds at most.
async function retry(attempt) {
  for (let count = 1; ; count++) {
    try {
      return await attempt();
    } catch (error) {
      if (count === 50) {
        throw error;
      }
      await wait(200);
    }
  }
}
