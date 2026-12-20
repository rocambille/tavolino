// Shares a link through the phone's share menu (WhatsApp included), or copies
// it where there is no such menu, and asks before replacing a link.

for (const button of document.querySelectorAll('[data-share]')) {
  button.addEventListener('click', () => shareLink(button));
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
