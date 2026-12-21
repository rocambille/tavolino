// Puts photo file names in the order they were taken. WhatsApp names photos
// "WhatsApp Image <date> at <HH.MM.SS>[ (n)].jpeg": a plain sort would put
// "(1)" before the photo without a copy number, and "(10)" before "(2)".

const WHATSAPP_PHOTO_NAME = /^WhatsApp Image (.+) at ([\d.]+)(?: \((\d+)\))?\.\w+$/;

export function orderPhotoNames(photoNames: string[]): string[] {
  return orderPhotos(photoNames.map((name) => ({ name }))).map(({ name }) => name);
}

// Photos with the same name (some phones name every photo "image.jpg") keep
// the order they came in.
export function orderPhotos<Photo extends { name: string }>(photos: Photo[]): Photo[] {
  return photos.toSorted((first, second) =>
    sortKeyOf(first.name).localeCompare(sortKeyOf(second.name), 'en', { numeric: true }),
  );
}

function sortKeyOf(photoName: string): string {
  const whatsAppName = WHATSAPP_PHOTO_NAME.exec(photoName);
  if (whatsAppName === null) {
    return photoName;
  }
  const [, date, time, copyNumber = '0'] = whatsAppName;
  return `WhatsApp ${date} ${time} ${copyNumber}`;
}
