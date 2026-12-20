// Puts photo file names in the order they were taken. WhatsApp names photos
// "WhatsApp Image <date> at <HH.MM.SS>[ (n)].jpeg": a plain sort would put
// "(1)" before the photo without a copy number, and "(10)" before "(2)".

const WHATSAPP_PHOTO_NAME = /^WhatsApp Image (.+) at ([\d.]+)(?: \((\d+)\))?\.\w+$/;

export function orderPhotoNames(photoNames: string[]): string[] {
  return photoNames.toSorted((first, second) =>
    sortKeyOf(first).localeCompare(sortKeyOf(second), 'en', { numeric: true }),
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
