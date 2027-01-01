// Drives headless Chromium through its DevTools protocol, for what
// --dump-dom cannot do: keep a page open while the play changes, lay it out
// as on a phone narrower than the 500 px window, follow a form to the page it
// leads to, and take a real screenshot. It waits on events, never on delays.
// Usage, from a script in the scratch folder:
//   const { openPage } = await import(`${process.cwd()}/.agents/skills/run-app/browser.js`);
//   const page = await openPage(url, folder);           // 360 × 740 by default
//   await page.evaluate('document.title');              // any expression, awaited
//   await page.evaluate(waitingExpression, { seconds: 60 }); // 30 s by default
//   await page.navigateBy(`document.forms[0].requestSubmit()`); // the next page loaded
//   await page.press('Tab'); await page.press('Tab', { shift: true }); // a key, as typed
//   await page.screenshot(`${folder}/page.png`);        // what is on the screen
//   await page.close();                                  // always, in a finally

import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

// The keys a keyboard user moves and acts with, and the codes the browser
// expects for them.
const KEYS = {
  Tab: { code: 'Tab', keyCode: 9 },
  Enter: { code: 'Enter', keyCode: 13, text: '\r' },
  ' ': { code: 'Space', keyCode: 32, text: ' ' },
  Escape: { code: 'Escape', keyCode: 27 },
  ArrowLeft: { code: 'ArrowLeft', keyCode: 37 },
  ArrowUp: { code: 'ArrowUp', keyCode: 38 },
  ArrowRight: { code: 'ArrowRight', keyCode: 39 },
  ArrowDown: { code: 'ArrowDown', keyCode: 40 },
};
const SHIFT = 8;

// A phone's screen, which the 500 px headless window cannot be.
export async function openPage(url, folder, { width = 360, height = 740 } = {}) {
  // Port 0: the browser picks a free port, and says which once it listens.
  const browser = spawn(
    'chromium-browser',
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--remote-debugging-port=0',
      // A profile of its own: a browser left by a stopped run cannot lock it.
      `--user-data-dir=${folder}/devtools-browser-${process.pid}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const browserAddress = await listeningAddressOf(browser);
  // Node cannot kill the snap Chromium (EACCES): it is asked to close, and
  // is gone once its connection closes. A script stopped by a signal (Ctrl-C,
  // timeout) closes it too.
  const close = async () => {
    const { call: callBrowser, closed } = await connect(browserAddress);
    callBrowser('Browser.close').catch(() => {});
    await closed;
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => close().finally(() => process.exit(1)));
  }
  const devtools = new URL(browserAddress);
  const target = await fetch(`http://${devtools.host}/json/new?about:blank`, {
    method: 'PUT',
  }).then((reply) => reply.json());
  const { call, nextEvent } = await connect(target.webSocketDebuggerUrl);
  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: true,
  });

  const evaluate = async (expression, { seconds = 30 } = {}) => {
    const { result, exceptionDetails } = await within(
      seconds,
      expression,
      call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
    );
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };
  // Asked for before the cause, so the event cannot be missed.
  const loadedBy = async (cause) => {
    const isLoaded = nextEvent('Page.loadEventFired');
    await cause();
    await within(30, 'the next page to load', isLoaded);
  };
  await loadedBy(() => call('Page.navigate', { url }));

  return {
    evaluate,
    // Runs an expression that leads to another page (a form sent, a link
    // followed), and waits until that page has loaded.
    navigateBy: (expression) => loadedBy(() => evaluate(expression)),
    // Presses and releases a key, as a keyboard would: focus moves, a radio
    // button is chosen, a summary opens. ' ' is the space bar.
    async press(key, { shift = false } = {}) {
      const known = KEYS[key];
      if (known === undefined) {
        throw new Error(`Unknown key ${key}: one of ${Object.keys(KEYS).join(', ')}`);
      }
      const { code, keyCode, text } = known;
      const event = { key, code, windowsVirtualKeyCode: keyCode, modifiers: shift ? SHIFT : 0 };
      await call('Input.dispatchKeyEvent', {
        ...event,
        type: text ? 'keyDown' : 'rawKeyDown',
        text,
      });
      await call('Input.dispatchKeyEvent', { ...event, type: 'keyUp' });
    },
    async screenshot(path) {
      const { data } = await call('Page.captureScreenshot', { format: 'png' });
      await writeFile(path, Buffer.from(data, 'base64'));
    },
    close,
  };
}

// Every wait has a limit, and says what it waited for when it runs out: a
// wait that never ends is a finding. A page once kept data-following after
// closing its stream, and a script waiting for the mark to go hung silently.
async function within(seconds, waitedFor, promise) {
  let timer;
  const outOfTime = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Still waiting after ${seconds} s for: ${waitedFor}`)),
      seconds * 1000,
    );
  });
  try {
    return await Promise.race([promise, outOfTime]);
  } finally {
    clearTimeout(timer);
  }
}

// Chromium writes "DevTools listening on ws://…" once it is ready.
function listeningAddressOf(browser) {
  return new Promise((resolve, reject) => {
    let output = '';
    browser.stderr.on('data', (chunk) => {
      output += chunk;
      const [, address] = /DevTools listening on (ws:\/\/\S+)/.exec(output) ?? [];
      if (address) {
        browser.stderr.removeAllListeners('data');
        browser.stderr.resume();
        resolve(address);
      }
    });
    browser.on('exit', () => reject(new Error(`Chromium stopped before listening:\n${output}`)));
  });
}

// Sends DevTools commands and waits for their results, or for an event.
async function connect(address) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve);
    socket.addEventListener('error', reject);
  });
  const pending = new Map();
  const waitingEvents = [];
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
    for (const waiting of waitingEvents.filter(({ method }) => method === message.method)) {
      waitingEvents.splice(waitingEvents.indexOf(waiting), 1);
      waiting.resolve(message.params);
    }
  });
  return {
    call: (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      }),
    nextEvent: (method) => new Promise((resolve) => waitingEvents.push({ method, resolve })),
    closed: new Promise((resolve) => socket.addEventListener('close', resolve)),
  };
}
