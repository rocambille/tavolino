// Removes what a JPEG photo hides besides its picture: the place and time it
// was taken, the phone, comments, and anything stored after its end. The
// picture's own segments stay byte for byte.
//
// A JPEG is a series of segments, each opened by 0xFF and a marker byte. Most
// carry a two-byte length. A scan (SOS) is followed by compressed data that
// runs until the next marker; inside it, 0xFF is followed by 0x00 or by a
// restart marker.

const MARKER_START = 0xff;
const START_OF_IMAGE = 0xd8;
const END_OF_IMAGE = 0xd9;
const START_OF_SCAN = 0xda;
const COMMENT = 0xfe;
// APP0 (JFIF) and APP14 (Adobe colour transform) describe the picture. The
// other application segments hold metadata: EXIF and XMP (APP1), Photoshop
// and IPTC (APP13), and so on.
const KEPT_APPLICATION_MARKERS = new Set([0xe0, 0xee]);
const FIRST_APPLICATION_MARKER = 0xe0;
const LAST_APPLICATION_MARKER = 0xef;
const FIRST_RESTART_MARKER = 0xd0;
const LAST_RESTART_MARKER = 0xd7;

// Returns undefined when the bytes are not a whole JPEG.
export function withoutJpegMetadata(bytes: Uint8Array): Uint8Array | undefined {
  if (bytes[0] !== MARKER_START || bytes[1] !== START_OF_IMAGE) {
    return undefined;
  }
  const keptParts = [bytes.subarray(0, 2)];
  let index = 2;
  while (index + 1 < bytes.length) {
    const marker = bytes[index + 1];
    if (bytes[index] !== MARKER_START || marker === undefined) {
      return undefined;
    }
    if (marker === MARKER_START) {
      // Fill bytes before a marker.
      index += 1;
      continue;
    }
    if (marker === END_OF_IMAGE) {
      keptParts.push(bytes.subarray(index, index + 2));
      return concatenate(keptParts);
    }
    const segmentEnd = index + 2 + ((bytes[index + 2] ?? 0) << 8) + (bytes[index + 3] ?? 0);
    if (segmentEnd > bytes.length) {
      return undefined;
    }
    if (!isMetadata(marker)) {
      keptParts.push(bytes.subarray(index, segmentEnd));
    }
    index = segmentEnd;
    if (marker === START_OF_SCAN) {
      const scanEnd = nextMarkerIndex(bytes, index);
      keptParts.push(bytes.subarray(index, scanEnd));
      index = scanEnd;
    }
  }
  return undefined;
}

function isMetadata(marker: number): boolean {
  const isApplicationSegment =
    marker >= FIRST_APPLICATION_MARKER && marker <= LAST_APPLICATION_MARKER;
  return marker === COMMENT || (isApplicationSegment && !KEPT_APPLICATION_MARKERS.has(marker));
}

// The end of a scan's compressed data: the first 0xFF that opens a marker.
function nextMarkerIndex(bytes: Uint8Array, from: number): number {
  for (let index = from; index + 1 < bytes.length; index += 1) {
    const next = bytes[index + 1] ?? 0;
    const isRestart = next >= FIRST_RESTART_MARKER && next <= LAST_RESTART_MARKER;
    if (bytes[index] === MARKER_START && next !== 0x00 && next !== MARKER_START && !isRestart) {
      return index;
    }
  }
  return bytes.length;
}

function concatenate(parts: Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    whole.set(part, offset);
    offset += part.length;
  }
  return whole;
}
