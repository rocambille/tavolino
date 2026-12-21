// Shares a link through the phone's share menu (WhatsApp included), or copies
// it where there is no such menu; copies the text for Imparato; asks before
// replacing a link; and sends photos one at a time, made smaller.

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
