// Shares a link through the phone's share menu (WhatsApp included), or copies
// it where there is no such menu; copies the text for Imparato; asks before
// replacing a link; sends photos one at a time, made smaller; and shows in
// the list of scenes the one being read.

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

for (const button of document.querySelectorAll('[data-share]')) {
  button.addEventListener('click', () => shareLink(button));
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', () => copyText(button));
}

// The list of scenes closes once a scene is chosen, to show it.
for (const link of document.querySelectorAll('.contents a')) {
  link.addEventListener('click', () => link.closest('details').removeAttribute('open'));
}

const contents = document.querySelector('.contents');
if (contents) {
  followReading(contents);
}

const openedLinkMark = document.querySelector('[data-opened-link]');
if (openedLinkMark) {
  keepOpenedLink(openedLinkMark);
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

for (const form of document.querySelectorAll('form[data-confirm]')) {
  form.addEventListener('submit', (event) => {
    if (!window.confirm(form.dataset.confirm)) {
      event.preventDefault();
    }
  });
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
  button.disabled = true;
  for (const [index, file] of files.entries()) {
    status.textContent = `Envoi de la photo ${index + 1} sur ${files.length}…`;
    const body = new FormData();
    body.append(input.name, await smallerPhoto(file), file.name);
    const reply = await fetch(form.action, { method: 'POST', body }).catch(() => undefined);
    if (!reply?.ok) {
      failedNames.push(file.name);
    }
  }
  if (failedNames.length === 0) {
    window.location.reload();
  } else {
    status.textContent = `Ces photos n’ont pas pu être envoyées : ${failedNames.join(', ')}. Envoyez-les à nouveau.`;
    button.disabled = false;
  }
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

// The most recently opened first. Texts go in as text, never as HTML.
function listOpenedLinks(list) {
  const links = openedLinks().toSorted((first, second) => second.openedAt - first.openedAt);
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
  const links = [...contents.querySelectorAll('a[data-place]')];
  const summaryPlace = document.createElement('span');
  summaryPlace.className = 'current-place';
  details.querySelector('summary').append(summaryPlace);
  let currentLink;
  let isUpdatePending = false;

  const update = () => {
    isUpdatePending = false;
    const readingLine = innerHeight / 3;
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
