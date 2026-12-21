// Shares a link through the phone's share menu (WhatsApp included), or copies
// it where there is no such menu; copies the text for Imparato; and asks
// before replacing a link.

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
