---
name: run-app
description: Run Tavolino's web app on a throwaway database that can never cost money, drive it with curl and headless Chromium to see a change working end to end (screenshots at a phone's size, pages kept open while the play changes), and audit every screen's accessibility (RGAA/WCAG) with axe-core. Use before saying a change to the server, its pages, its style sheet or its browser script is done, and when asked to run, try, check or audit the app.
---

# Run the app without paying

`npm run check` proves the code; this skill shows the app working, with the
whole book if needed. Every run stays free: never point it at
`data/tavolino.sqlite`, never give the server real credentials.

## Start

```bash
.agents/skills/run-app/start.sh <scratch folder>/run-1 [port]   # port 3990 by default
```

The script refuses a folder that is not empty and a port that is taken. It:

- creates a database in the folder, and a creation link;
- seeds it with the pages `npm run convert` already read (`output/page-cache/`),
  for the photos of `test/fixtures/*/` and `input/*/`: those photos are read
  from the cache, at no cost;
- starts the server with a fake key, so any other photo fails with a 401 in
  `server.log`, for free. To test a failed reading, send a fixture photo
  with one byte changed near its end: it is no longer in the cache.

Shell variables don't last between commands: begin each later command with
`source <folder>/env.sh`, which sets `PUBLIC_URL`, `CREATION_LINK`,
`APP_FOLDER` and `DATABASE_PATH`.

## Drive it with curl

A POST answers 303 with the next address; `-w '%{redirect_url}'` gives it.

```bash
# A play from a text (the whole book: output/moliere-et-ses-masques/play.md)
T=$(curl -s -o /dev/null -w '%{redirect_url}' --form-string "title=Essai" \
  -F "play=@output/moliere-et-ses-masques/play.md" "$CREATION_LINK/plays")
TR=$(curl -s "$T" | grep -o "$PUBLIC_URL/troupe/[A-Za-z0-9_-]*" | head -1)

# A play from photos: no play file, then photos sent as "photos" fields
P=$(curl -s -o /dev/null -w '%{redirect_url}' --form-string "title=Photos" "$CREATION_LINK/plays" | sed 's/#.*//')
curl -s -o /dev/null -F "photos=@test/fixtures/act-change/page-01.jpeg" "$P/photos"
# Readings send no live update: ask until none is waiting, 10 s at most
for _ in $(seq 100); do
  progress=$(curl -s "$P" | grep -o 'class="progress">[^<]*')
  [[ $progress != *'en attente'* ]] && break
  sleep 0.1
done; echo "$progress"

# A member, and the cookie that makes this "device" theirs
curl -s -o /dev/null --data-urlencode $'firstNames=Marie\nPaul' "$T/members"
ID=$(curl -s "$TR" | grep -o 'members/[0-9]*/identity' | head -1 | grep -o '[0-9]*')
C=$(curl -s -D - -o /dev/null -X POST "$TR/members/$ID/identity" | grep -i '^set-cookie' | sed 's/^[^:]*: //; s/;.*//')
curl -s -H "Cookie: $C" "$TR" | grep -c 'Noter'
```

Ids in paths (`/cuts/4`, `/passages/4/notes`) are those of the `id="p4"` anchors in
the pages: read them from the page rather than guessing, since a scene and its
first speech have different ids. `curl -s "$T" | grep -n -A3 'id="p4"'` shows
what an id is.

More checks:

- Weight: `-w '%{size_download}'` with `-H 'Accept-Encoding: br'`, then without
  the header, gives the compressed and the plain size.
- Reading progress: `curl -s "$P" | grep -o 'class="progress">[^<]*'`, after
  a second or two for photos found in the cache.
- Status codes: `-o /dev/null -w '%{http_code} %{redirect_url}'` on each POST.
- Every address the pages give, shown by shape, to compare with the routes
  in `src/server/request-handler.ts` (a form shows only once its state does:
  `cuts/:id/deletion` after a cut, `notes/:id` after a note):

```bash
for page in "$T" "$T/casting" "$TR" "$TR/votes"; do curl -s -H "Cookie: $C" "$page"; done \
  | grep -o '\(href\|action\|src\)="[^"#]*' | sed 's/^[a-z]*="//; s|^http://[^/]*||;
    s|/[A-Za-z0-9_-]\{22\}|/:secret|; s|/[0-9]\+|/:id|g' | sort | uniq -c
```

A form's fields sit on lines of their own: `grep -o` across a form finds
nothing, so read it with `grep -A`.

## Check the browser script

The script in `src/server/public/app.js` runs in headless Chromium. Keep a
profile in the folder, so storage lasts from one page to the next, and read
the DOM:

```bash
B="chromium-browser --headless=new --no-sandbox --disable-gpu \
  --user-data-dir=$APP_FOLDER/browser --virtual-time-budget=3000 --dump-dom"
$B "$T" >/dev/null 2>&1
$B "$PUBLIC_URL/" 2>/dev/null | grep -o '<ul class="opened-links".*</ul>'
```

With `--dump-dom`, `--screenshot` gives a blank image on this machine, and
the window is never narrower than 500 px, whatever `--window-size` says.
To see the screen at a phone's size, use `browser.js` below.

## Watch a page while it changes, and see it

`browser.js` drives headless Chromium through its DevTools protocol (Node's
own WebSocket, nothing to install). It lays the page out on a phone's
screen, 360 × 740 by default, keeps it open while curl changes the play,
follows a form to the page it leads to, and takes real screenshots, which
you can then look at. Write a script in the scratch folder, and run it from
the project's folder with the run's folder alone
(`node <script> <scratch folder>/run-1`):

```js
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { openPage } = await import(`${process.cwd()}/.agents/skills/run-app/browser.js`);

// The addresses come from screens.txt: the script runs again with the
// folder alone, even once the line that started it is lost.
const [folder] = process.argv.slice(2);
const screens = new Map(
  readFileSync(`${folder}/screens.txt`, 'utf8')
    .trim()
    .split('\n')
    .map((line) => line.split('|')),
);
const page = await openPage(screens.get('troupe'), folder); // { width, height } to change
try {
  await page.screenshot(`${folder}/before.png`);
  // Ready to see the change before making it: events, not delays. The page
  // marks <html data-following> once its stream of changes is open.
  await page.evaluate(`new Promise((resolve) => {
    const isFollowing = () => 'following' in document.documentElement.dataset && resolve();
    new MutationObserver(isFollowing).observe(document.documentElement, { attributes: true });
    isFollowing();
  })`);
  await page.evaluate(`window.updated = new Promise((resolve) =>
    new MutationObserver((changes, observer) => {
      const notice = document.getElementById('live-update');
      if (notice) {
        observer.disconnect();
        resolve(notice.textContent);
      }
    }).observe(document.body, { childList: true, subtree: true })); 'watching'`);
  execFileSync('curl', ['-s', '-o', '/dev/null', '-X', 'POST', `${screens.get('teacher')}/cuts/332`]);
  console.log(await page.evaluate('window.updated'));
} finally {
  await page.close(); // Node cannot kill the snap Chromium: it is asked to close
}
```

- Make what happens over time happen during the run (a cut, a restart)
  rather than loading the page afterwards: a live redraw that put the
  reader 1,330 px off only showed this way.
- `evaluate` takes any expression, awaited; a thrown error comes back as an
  error. An expression whose value is a promise waits for it: to set a wait
  up for later, end the expression with another value (`'watching'` above).
  Measure positions with `getBoundingClientRect()`.
- Every wait has a limit, 30 s unless `evaluate(expression, { seconds })`
  says otherwise, and fails naming what it waited for. A wait that runs out
  is a finding: look at the page before the script. A page once kept
  `data-following` after closing its stream, and a script waiting for the
  mark to go hung two minutes without a word.
- `navigateBy(expression)` runs an expression that leads to another page
  (`form.requestSubmit()`, a link clicked) and waits until it has loaded:
  that is how a refused form shows what its reply really looks like. A
  link to a section of the same page loads nothing, and `navigateBy` waits
  30 s for nothing: click it with `evaluate`, then read `location.hash`.
- `press(key, { shift })` types a key as a keyboard does: `Tab`, `Enter`,
  `' '` (the space bar), `Escape` and the arrows. That is how to walk the
  keyboard path: Tab until `document.activeElement` is the control, then
  act on it. It showed the link tabs reached by Tab and switched by the
  arrows, which no click shows.
- To see a page as a member, give it the cookie `screens.txt` lists for
  that screen (its third field), then load it again:
  `await page.evaluate(\`document.cookie = '${cookie}; path=/'; 'set'\`)`,
  then `await page.navigateBy('location.reload()')`.
- Two devices: call `openPage` twice with different folders. Each gets its
  own profile, so its own cookies.
- Pick a form by its `action` (`form[action$="/aliases"]`), never by its
  position: a script that took the first form of the aliases section
  pressed "Annuler" and undid the alias. After a submission that may have
  succeeded, check what it changed, and undo it before measuring anything.
- To see a page reconnect, call `restart.sh` from the script, then change
  the play.

## Reach a state the pages can't

Some states take a day or a hundred photos: write them into the run's
database with the app's own store functions, while the server runs. Run the
script from the repository, which it imports from.

```js
// state.mjs: node <scratch folder>/state.mjs "$DATABASE_PATH" "$TEACHER"
import { DatabaseSync } from 'node:sqlite';
const [databasePath, teacherLink] = process.argv.slice(2);
const adapter = (name) => import(`${process.cwd()}/src/adapters/${name}.ts`);
const { findPlayByTeacherSecret } = await adapter('play-store');
const { saveReadingTime } = await adapter('photo-store');
const { READING_LIMIT } = await adapter('photo-reader');
const { savePlayOpening } = await adapter('dormant-plays');
const database = new DatabaseSync(databasePath);
const play = findPlayByTeacherSecret(database, teacherLink.split('/').at(-1));
// The reading limit reached: the next new photo fails.
for (let count = 0; count < READING_LIMIT; count++) saveReadingTime(database, Date.now());
// Nobody opened the play for a year: restart.sh erases its troupe.
savePlayOpening(database, play.id, '2000-01-01');
```

Keep every link you make: the database holds only a hash of most secrets,
and a play's address can't be found again from it. What the server does
when it starts, such as erasing the troupes of dormant plays, needs
`restart.sh`.

## Compare versions of a screen

To choose between versions of a screen, put each in the page the app really
draws, and measure them side by side, without changing the app:

```bash
V=<scratch folder>/versions; mkdir -p "$V"
curl -s -H "Cookie: $C" "$TR" > "$V/page.html"   # the page as the app draws it
cp src/server/public/app.css src/server/public/app.js "$V/"
# Write each version as $V/<name>.html: page.html with its part replaced.
coproc versions { exec node .agents/skills/run-app/audit-server.js "$V" 3998; }
read -r -t 10 _ <&"${versions[0]}"   # waits until it listens
node <scratch folder>/measure.mjs "$V"; kill $versions_PID
```

```js
// measure.mjs: each version gets a folder of its own, and a screenshot.
const [folder] = process.argv.slice(2);
const { openPage } = await import(`${process.cwd()}/.agents/skills/run-app/browser.js`);
for (const name of ['a', 'b']) {
  const page = await openPage(`http://localhost:3998/${name}.html`, `${folder}/${name}`);
  console.log(name, await page.evaluate(`[...document.querySelectorAll('nav button')]
    .map((button) => { const { width, height } = button.getBoundingClientRect();
      return Math.round(width) + '×' + Math.round(height); }).join(' ')`));
  await page.screenshot(`${folder}/${name}.png`);
  await page.close();
}
```

Implausible sizes (21 px buttons) mean the style sheet did not load. A play
page there says « Mise à jour en direct indisponible »: the versions server
has no stream of changes. It is not a fault of either version.

Show the user the versions side by side, in one image they can open, each
under its file name (ImageMagick is not installed here):

```bash
node .agents/skills/run-app/sheet.js "$V/compare.png" "$V"/a.png "$V"/b.png
```

Compare what a screen reader hears too, not only what shows: a link placed
inside the « Scènes » navigation looked right, and was announced as one of
the scenes. In `measure.mjs`, list each landmark with its controls:

```js
console.log(name, await page.evaluate(`[...document.querySelectorAll('header, nav, main, aside, footer')]
  .map((landmark) => landmark.tagName.toLowerCase() + ' «' + (landmark.getAttribute('aria-label') ?? '') + '» : '
    + [...landmark.querySelectorAll('a, button, input, summary, select, textarea')].slice(0, 4)
      .map((control) => (control.getAttribute('aria-label') ?? control.labels?.[0]?.textContent ?? control.textContent).trim())
      .join(' | ')).join('\\n')`));
```

## Audit accessibility

After a change to a page or the style sheet, audit every screen against
WCAG 2.2 A and AA (what RGAA 4.1 checks), free:

```bash
.agents/skills/run-app/start.sh <scratch folder>/run-1
.agents/skills/run-app/states.sh <scratch folder>/run-1   # every state, listed in screens.txt
.agents/skills/run-app/audit.sh <scratch folder>/run-1    # exits with 1 if a screen fails
```

- `states.sh` makes a play with members, a vote, a casting, an alias, cuts
  and notes, one with closed votes, and one in preparation with a failed
  photo. It lists every screen, form errors and the personal link included.
  A new screen or state goes in its list.
- `audit.sh` runs axe-core 4.14.1 (fetched once with `npm pack` into the
  folder, never added to the project) on each screen, in light and dark
  mode. A zoom lays each page out as on a screen 320 px wide, where it also
  fails a page that scrolls sideways. On a page with the scene menu,
  `menu-check.js` then shows the update notice (the menu at its tallest),
  and fails a scene chosen in the menu whose title lands under it, and a
  focus on the menu's summary that scrolls the page: axe checks neither,
  and both slipped through once.
- Axe skips what a page hides until asked: `audit-page.js` runs it again
  with the fold-outs of the content open and every link shown by QR code,
  and names what fails only then « (when shown) ». The audit once passed
  every screen twice with every QR code hidden. Something new that a page
  hides (a tab, a fold-out outside the content) is shown there too.
- In the page, wait on events, never on a delay: `--dump-dom` draws frames
  only now and then (a second resize was seen in one run of three), so a
  check that needs the page drawn again runs through `browser.js`, where a
  ResizeObserver or a `hashchange` says when it is done.
- Before trusting a clean result, look at a page it saved
  (`<folder>/audit/pages/`): an address with a wrong id audits a 404 page.
  A count lower than a fresh run's means screens went missing.
  A dark-mode contrast failure against `#ffffff` means the page lost its
  own background (`html { background: Canvas }`), not that a colour is
  wrong.
- A script that deletes or replaces something (a play, a link) runs on a
  run of its own, and the audit on a fresh one: after a script deleted the
  main play, the audit said « 45 of 45 screens pass » where a fresh run
  had 53.
- What axe cannot judge is listed in `docs/accessibilite.md`: screen
  readers, the whole keyboard path, enlarged text. Say so in the report.

## Stop, or restart after a change

```bash
source <folder>/env.sh; kill "$(cat "$APP_FOLDER/server.pid")"
```

The server reads its code, `app.css` and `app.js` once, when it starts: a
check once ran against the old `app.js`. After changing any of them, start
it again on the same database, which keeps the plays already made (also
the way to see open pages reconnect):

```bash
.agents/skills/run-app/restart.sh <folder>
```

## What a run cannot show

Say so in the report rather than implying it was checked:

- a real phone: touch, its own browser and fonts, sending real photos from
  it (`browser.js` shows a phone's width, not a phone);
- WhatsApp's own browser (cookies, storage);
- a real reading by Claude: it costs money, so ask the user first, and run it
  with real credentials on a database of its own.
