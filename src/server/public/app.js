// Shares a link through the phone's share menu (WhatsApp included), or copies
// it where there is no such menu, and says so on its button; copies the text for Imparato; asks before
// replacing a link; sends photos one at a time, made smaller; shows in the
// list of scenes the one being read; and draws the play again when it
// changes.
//
// The play's text can be drawn again: its buttons and forms are listened to
// from the document, not one by one.

// The plays opened on this device, for the home page. They stay in the
// browser: the server never gets the list.
const OPENED_LINKS_KEY = 'tavolino-opened-links';
const LINK_KIND_LABELS = {
  teacherLink: 'lien du professeur',
  troupeLink: 'lien de la troupe',
};

// The size of the WhatsApp photos the reading was tested on.
const PHOTO_LONG_SIDE = 1600;
const PHOTO_QUALITY = 0.85;

labelShareButtons(document);

document.addEventListener('click', (event) => {
  const shareButton = event.target.closest('[data-share]');
  if (shareButton) {
    shareLink(shareButton);
  }
  const copyButton = event.target.closest('[data-copy]');
  if (copyButton) {
    copyText(copyButton);
  }
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.matches('[data-confirm]') && !window.confirm(form.dataset.confirm)) {
    event.preventDefault();
  }
});

const contents = document.querySelector('.contents');
if (contents) {
  // The list of scenes closes once a scene is chosen, to show it.
  contents.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      contents.querySelector('details').removeAttribute('open');
    }
  });
  followReading(contents);
  keepClearOf(contents);
}

for (const placeSwitch of document.querySelectorAll('#show-cuts, #hide-cast')) {
  keepPlaceOnSwitch(placeSwitch);
}

// On the document: the play drawn again draws the buttons again.
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-speech-step]');
  if (button) {
    goToOwnSpeech(button.dataset.speechStep, button.closest('nav'));
  }
});
// "No speech after" is about where the reader was: scrolling away clears it.
// Only away: the scroll of the jump before can be told after the message.
addEventListener(
  'scroll',
  () => {
    const status = document.querySelector('.speech-navigation-status');
    if (status && status.dataset.scrollY !== String(scrollY)) {
      status.replaceChildren();
    }
  },
  { passive: true },
);

const changesMark = document.querySelector('[data-changes]');
if (changesMark && window.EventSource) {
  followChanges(changesMark.dataset.changes);
}

const openedLinkMark = document.querySelector('[data-opened-link]');
if (openedLinkMark) {
  keepOpenedLink(openedLinkMark);
}

// A deleted play, or a link that leads nowhere, leaves the device's list.
const deletedPlayMark = document.querySelector('[data-deleted-play]');
if (deletedPlayMark) {
  const { deletedPlay } = deletedPlayMark.dataset;
  saveOpenedLinks(openedLinks().filter((link) => link.playId !== deletedPlay));
}
if (document.querySelector('[data-unknown-link]')) {
  const path = window.location.pathname;
  saveOpenedLinks(openedLinks().filter((link) => link.path !== path));
}

const openedLinksList = document.querySelector('[data-opened-links]');
if (openedLinksList) {
  listOpenedLinks(openedLinksList);
}

for (const form of document.querySelectorAll('form[data-photos]')) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sendPhotos(form);
  });
}

// Without a share menu, a share button copies the link: its label says so.
function labelShareButtons(root) {
  if (navigator.share) {
    return;
  }
  for (const button of root.querySelectorAll('[data-copy-label]')) {
    button.textContent = button.dataset.copyLabel;
  }
}

// Sharing and copying need HTTPS. Without it, the link is selected, ready to
// be copied by hand.
async function shareLink(button) {
  const url = button.dataset.share;
  if (navigator.share) {
    try {
      await navigator.share({ url });
    } catch (error) {
      // Closing the share menu without choosing is not an error.
      if (error.name !== 'AbortError') {
        throw error;
      }
    }
  } else if (navigator.clipboard) {
    await navigator.clipboard.writeText(url);
    button.textContent = 'Lien copié';
    announce('Lien copié');
  } else {
    button.previousElementSibling.select();
  }
}

// The clipboard needs HTTPS. Without it, the old copy command still works on
// selected text.
async function copyText(button) {
  const textArea = document.getElementById(button.dataset.copy);
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(textArea.value);
  } else {
    textArea.select();
    document.execCommand('copy');
  }
  button.textContent = 'Texte copié';
  announce('Texte copié');
}

// A button that changes its own text is not always read out: a status line
// is.
function announce(message) {
  let status = document.getElementById('announcement');
  if (!status) {
    status = document.createElement('p');
    status.id = 'announcement';
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    document.body.append(status);
  }
  status.textContent = message;
}

// One request per photo: a phone on a weak network sends a whole book this
// way. The page reloads at the end, to show the photos being read.
async function sendPhotos(form) {
  const input = form.querySelector('input[type="file"]');
  const button = form.querySelector('button');
  const status = form.querySelector('.upload-status');
  const files = [...input.files];
  const failedNames = [];
  // Why the server refused a photo, such as a play that has all its photos:
  // sending it again would not help.
  let refusal;
  button.disabled = true;
  for (const [index, file] of files.entries()) {
    status.textContent = `Envoi de la photo ${index + 1} sur ${files.length}…`;
    const body = new FormData();
    body.append(input.name, await smallerPhoto(file), file.name);
    const reply = await fetch(form.action, { method: 'POST', body }).catch(() => undefined);
    if (!reply?.ok) {
      failedNames.push(file.name);
      refusal = reply === undefined ? refusal : await refusalOf(reply);
    }
  }
  if (failedNames.length === 0) {
    window.location.reload();
  } else {
    status.textContent = `Ces photos n’ont pas pu être envoyées : ${failedNames.join(', ')}. ${refusal ?? 'Envoyez-les à nouveau.'}`;
    button.disabled = false;
  }
}

// The message of the page the server answered with.
async function refusalOf(reply) {
  const page = new DOMParser().parseFromString(await reply.text(), 'text/html');
  return page.querySelector('.message')?.textContent ?? undefined;
}

// Drawing the photo again turns it the right way up, removes its metadata
// (such as where it was taken) and makes it lighter. A photo the browser
// cannot draw is sent as it is.
async function smallerPhoto(file) {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PHOTO_LONG_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

// One entry per play and per kind of link: opening a replaced link takes the
// place of the old one.
function keepOpenedLink(mark) {
  const { openedLink: kind, playId, title } = mark.dataset;
  const otherLinks = openedLinks().filter(
    (link) => !(link.kind === kind && link.playId === playId),
  );
  const link = { kind, playId, title, path: window.location.pathname, openedAt: Date.now() };
  saveOpenedLinks([link, ...otherLinks]);
}

// The most recently opened first. Texts go in as text, never as HTML. Not
// toSorted: Safari before iOS 16 lacks it, and the list then stayed empty
// on an iPhone 7.
function listOpenedLinks(list) {
  const links = openedLinks().sort((first, second) => second.openedAt - first.openedAt);
  list.replaceChildren(
    ...links.map((link) => {
      const item = document.createElement('li');
      const anchor = document.createElement('a');
      anchor.href = link.path;
      anchor.textContent = link.title;
      const kind = document.createElement('span');
      kind.textContent = ` · ${LINK_KIND_LABELS[link.kind] ?? ''} `;
      const removeButton = document.createElement('button');
      removeButton.textContent = 'Retirer';
      removeButton.addEventListener('click', () => {
        saveOpenedLinks(openedLinks().filter((other) => other.path !== link.path));
        listOpenedLinks(list);
      });
      item.append(anchor, kind, removeButton);
      return item;
    }),
  );
  document.querySelector('.no-opened-link').hidden = links.length > 0;
}

// Private browsing or a full storage may refuse: the list is then empty.
function openedLinks() {
  try {
    const links = JSON.parse(window.localStorage.getItem(OPENED_LINKS_KEY) ?? '[]');
    return Array.isArray(links) ? links : [];
  } catch {
    return [];
  }
}

function saveOpenedLinks(links) {
  try {
    window.localStorage.setItem(OPENED_LINKS_KEY, JSON.stringify(links));
  } catch {
    // The list is a convenience: the play works without it.
  }
}

// The scene being read is the last one whose top has passed the upper third
// of the screen. Its link is marked in the list, and its place is named in
// the list's summary, which stays in sight while reading. Cut scenes the
// page hides are skipped.
function followReading(contents) {
  const details = contents.querySelector('details');
  const summaryPlace = document.createElement('span');
  summaryPlace.className = 'current-place';
  details.querySelector('summary').append(summaryPlace);
  let currentLink;
  let isUpdatePending = false;

  const update = () => {
    isUpdatePending = false;
    const readingLine = innerHeight / 3;
    // Read each time: the list is drawn again when the play changes.
    const links = [...contents.querySelectorAll('a[data-place]')];
    const passedLinks = links.filter((link) => {
      const target = document.getElementById(link.hash.slice(1));
      return (
        target !== null &&
        target.getClientRects().length > 0 &&
        target.getBoundingClientRect().top <= readingLine
      );
    });
    const link = passedLinks.pop();
    if (link === currentLink) {
      return;
    }
    currentLink?.removeAttribute('aria-current');
    link?.setAttribute('aria-current', 'location');
    summaryPlace.textContent = link === undefined ? '' : ` · ${link.dataset.place}`;
    currentLink = link;
  };

  // One update per frame, however fast the reader scrolls.
  const requestUpdate = () => {
    if (!isUpdatePending) {
      isUpdatePending = true;
      requestAnimationFrame(update);
    }
  };
  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', requestUpdate);
  // Showing the cut scenes moves the others.
  addEventListener('change', requestUpdate);
  details.addEventListener('toggle', () => {
    if (details.open && currentLink !== undefined) {
      contents.scrollTop = currentLink.offsetTop - contents.clientHeight / 2;
    }
  });
  update();
}

// The server only says that the play changed: the page then asks for itself
// again, as whoever opened it sees it, and draws the play anew. A phone that
// slept asks again once it reconnects. Changes that come while the page is
// being drawn are drawn once, after. The page is marked while it follows,
// which a check can wait for before changing the play.
function followChanges(address) {
  const changes = new EventSource(address);
  let isConnected = false;
  let isDrawing = false;
  let isDrawingPending = false;

  const drawAgain = async () => {
    if (isDrawing) {
      isDrawingPending = true;
      return;
    }
    isDrawing = true;
    try {
      const reply = await fetch(window.location.pathname);
      if (reply.ok) {
        drawPlay(new DOMParser().parseFromString(await reply.text(), 'text/html'));
      } else {
        // A replaced link, or a deleted play, no longer opens the play.
        changes.close();
        delete document.documentElement.dataset.following;
      }
    } catch {
      // Offline: the page asks again once it reconnects.
    } finally {
      isDrawing = false;
      if (isDrawingPending) {
        isDrawingPending = false;
        drawAgain();
      }
    }
  };

  changes.addEventListener('message', drawAgain);
  changes.addEventListener('open', () => {
    document.documentElement.dataset.following = '';
    if (isConnected) {
      drawAgain();
    }
    isConnected = true;
  });
  changes.addEventListener('error', () => {
    delete document.documentElement.dataset.following;
    // Refused, as when too many pages follow the play: the browser gives up,
    // where a stream merely cut connects again.
    if (changes.readyState === EventSource.CLOSED) {
      showLiveUpdateNotice(
        'Mise à jour en direct indisponible : rechargez la page pour voir les changements.',
      );
    }
  });
}

// The reader stays where they were: the passage at the top of the screen
// keeps its place, or the next one shown if it is now hidden.
function drawPlay(newDocument) {
  const main = document.querySelector('main');
  const newMain = newDocument.querySelector('main');
  if (newMain === null) {
    return;
  }
  // Labelled, unfolded and on the tabs the page is, so that an unchanged play
  // is not drawn again, and a QR code being scanned stays on screen.
  labelShareButtons(newMain);
  keepUnfolded(main, newMain);
  keepChosenTabs(main, newMain);
  if (newMain.innerHTML === main.innerHTML) {
    return;
  }
  const readPassage = passageAtTop(main);
  main.replaceChildren(...newMain.childNodes);
  const sceneList = document.querySelector('.contents details > ol');
  const newSceneList = newDocument.querySelector('.contents details > ol');
  if (sceneList && newSceneList) {
    sceneList.replaceWith(newSceneList);
  }
  // The notice makes the list of scenes taller: it comes first.
  const now = new Date();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  showLiveUpdateNotice(`Texte mis à jour à ${now.getHours()} h ${minutes}`);
  if (readPassage) {
    keepInPlace(main, readPassage);
  }
  dispatchEvent(new Event('scroll'));
}

// A fold-out left open stays open, such as the way to use another device.
// Fold-outs are told apart by what their summary says, then by their order
// among those that say the same.
function keepUnfolded(main, newMain) {
  const unfolded = new Set(
    foldOutKeys(main)
      .filter(({ details }) => details.open)
      .map(({ key }) => key),
  );
  for (const { details, key } of foldOutKeys(newMain)) {
    details.open = unfolded.has(key);
  }
}

// A link shown by QR code stays so. The radio buttons that make the tabs
// keep their choice out of the HTML: the play is not drawn again for it.
function keepChosenTabs(main, newMain) {
  for (const chosen of main.querySelectorAll('input[type="radio"]:checked')) {
    const twin = newMain.querySelector(
      `input[type="radio"][name="${chosen.name}"][value="${chosen.value}"]`,
    );
    if (twin) {
      twin.checked = true;
    }
  }
}

function foldOutKeys(root) {
  const counts = new Map();
  return [...root.querySelectorAll('details > summary')].map((summary) => {
    const count = counts.get(summary.textContent) ?? 0;
    counts.set(summary.textContent, count + 1);
    return { details: summary.parentElement, key: `${count} ${summary.textContent}` };
  });
}

// What scrolls into sight stops under the menu, at the height it has when
// closed: a scene chosen in the open menu is shown once the menu closes.
function keepClearOf(contents) {
  const details = contents.querySelector('details');
  const measure = () => {
    if (!details.open) {
      document.documentElement.style.setProperty(
        '--contents-height',
        `${contents.getBoundingClientRect().height}px`,
      );
    }
  };
  new ResizeObserver(measure).observe(contents);
  details.addEventListener('toggle', measure);
}

// Showing or hiding the cut passages keeps the reader on the passage they
// were reading. The page is measured as it was before the switch, by turning
// it back for a moment, then as it is.
function keepPlaceOnSwitch(placeSwitch) {
  const main = document.querySelector('main');
  placeSwitch.addEventListener('change', () => {
    placeSwitch.checked = !placeSwitch.checked;
    const readPassage = passageAtTop(main);
    placeSwitch.checked = !placeSwitch.checked;
    if (readPassage) {
      keepInPlace(main, readPassage);
    }
  });
}

const OWN_SPEECH_ENDS = {
  next: 'Vous n’avez plus de réplique après.',
  previous: 'Vous n’avez pas de réplique avant.',
};

// The speech the buttons last brought to the top of the screen, by its id,
// which stays when the play is drawn again.
let reachedSpeechId;

// The reader's speech after, or before, the one last reached while it is on
// screen, or else the top of the screen: brought to the top, as far as the
// page can scroll. Focused, so that a screen reader reads it; said when
// there is none.
function goToOwnSpeech(step, navigation) {
  const top = readingTop();
  const topOf = (speech) => speech.getBoundingClientRect().top;
  const speeches = [...document.querySelectorAll('.speech.own')].filter(isShown);
  const reached = speeches.findIndex(({ id }) => id === reachedSpeechId);
  const isReachedOnScreen =
    reached !== -1 &&
    speeches[reached].getBoundingClientRect().bottom > top &&
    topOf(speeches[reached]) < navigation.getBoundingClientRect().top;
  const speech = isReachedOnScreen
    ? speeches[step === 'next' ? reached + 1 : reached - 1]
    : step === 'next'
      ? speeches.find((own) => topOf(own) > top + 2)
      : speeches.findLast((own) => topOf(own) < top - 2);
  const status = navigation.querySelector('[role="status"]');
  if (!speech) {
    status.textContent = OWN_SPEECH_ENDS[step];
    status.dataset.scrollY = String(scrollY);
    return;
  }
  status.replaceChildren();
  reachedSpeechId = speech.id;
  speech.tabIndex = -1;
  speech.scrollIntoView();
  speech.focus({ preventScroll: true });
}

// Passages are scenes and blocks, whose ids are "p" and a number.
function passagesOf(main) {
  return [...main.querySelectorAll('[id]')].filter((element) => /^p\d+$/.test(element.id));
}

function isShown(element) {
  return element.getClientRects().length > 0;
}

// The top of the screen is just under the list of scenes, which stays there.
function readingTop() {
  return document.querySelector('.contents')?.getBoundingClientRect().bottom ?? 0;
}

// The passage at the top of the screen: of those that end below it, the one
// that ends first, so a speech rather than the scene that holds it.
function passageAtTop(main) {
  const top = readingTop();
  const [passage] = passagesOf(main)
    .filter((element) => isShown(element) && element.getBoundingClientRect().bottom > top)
    .sort(
      (first, second) =>
        first.getBoundingClientRect().bottom - second.getBoundingClientRect().bottom,
    );
  return passage && { id: passage.id, top: passage.getBoundingClientRect().top };
}

// A passage now hidden gives its place to the next one shown, or else the
// one before, which then starts at the top of the screen.
function keepInPlace(main, { id, top }) {
  const passages = passagesOf(main);
  const index = passages.findIndex((element) => element.id === id);
  const passage = passages[index];
  if (passage === undefined) {
    return;
  }
  if (isShown(passage)) {
    scrollBy(0, passage.getBoundingClientRect().top - top);
    return;
  }
  const nearest = passages.slice(index).find(isShown) ?? passages.slice(0, index).findLast(isShown);
  if (nearest) {
    scrollBy(0, nearest.getBoundingClientRect().top - readingTop());
  }
}

// Under the list of scenes, which stays in sight, and read out by screen
// readers.
function showLiveUpdateNotice(text) {
  const contents = document.querySelector('.contents');
  if (!contents) {
    return;
  }
  let notice = document.getElementById('live-update');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'live-update';
    notice.className = 'live-update';
    notice.setAttribute('role', 'status');
    contents.append(notice);
  }
  notice.textContent = text;
}
