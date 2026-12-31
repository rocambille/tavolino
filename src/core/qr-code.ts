// A link drawn as a QR code, for a phone's camera to open it (ISO/IEC 18004).
// Only what links need: bytes (UTF-8), error correction level M, versions 1
// to 10 (up to 213 bytes). Our own encoder keeps the app to one dependency
// (decision 0011).

// Rows from the top, true for a dark module.
export type QrCode = boolean[][];

type Version = {
  number: number;
  errorCorrectionPerBlock: number;
  // Data codewords of each block, in order: blocks of the second group hold
  // one more.
  blockLengths: number[];
  alignmentCenters: number[];
};

// Level M, from the standard's tables 7 and 9 and annex E.
const VERSIONS: Version[] = [
  { number: 1, errorCorrectionPerBlock: 10, blockLengths: [16], alignmentCenters: [] },
  { number: 2, errorCorrectionPerBlock: 16, blockLengths: [28], alignmentCenters: [6, 18] },
  { number: 3, errorCorrectionPerBlock: 26, blockLengths: [44], alignmentCenters: [6, 22] },
  { number: 4, errorCorrectionPerBlock: 18, blockLengths: [32, 32], alignmentCenters: [6, 26] },
  { number: 5, errorCorrectionPerBlock: 24, blockLengths: [43, 43], alignmentCenters: [6, 30] },
  {
    number: 6,
    errorCorrectionPerBlock: 16,
    blockLengths: [27, 27, 27, 27],
    alignmentCenters: [6, 34],
  },
  {
    number: 7,
    errorCorrectionPerBlock: 18,
    blockLengths: [31, 31, 31, 31],
    alignmentCenters: [6, 22, 38],
  },
  {
    number: 8,
    errorCorrectionPerBlock: 22,
    blockLengths: [38, 38, 39, 39],
    alignmentCenters: [6, 24, 42],
  },
  {
    number: 9,
    errorCorrectionPerBlock: 22,
    blockLengths: [36, 36, 36, 37, 37],
    alignmentCenters: [6, 26, 46],
  },
  {
    number: 10,
    errorCorrectionPerBlock: 26,
    blockLengths: [43, 43, 43, 43, 44],
    alignmentCenters: [6, 28, 50],
  },
];

const BYTE_MODE = 0b0100;
const LEVEL_M = 0b00;
const PAD_BYTES = [0xec, 0x11];

const MASKS: ((row: number, column: number) => boolean)[] = [
  (row, column) => (row + column) % 2 === 0,
  (row) => row % 2 === 0,
  (_row, column) => column % 3 === 0,
  (row, column) => (row + column) % 3 === 0,
  (row, column) => (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0,
  (row, column) => ((row * column) % 2) + ((row * column) % 3) === 0,
  (row, column) => (((row * column) % 2) + ((row * column) % 3)) % 2 === 0,
  (row, column) => (((row + column) % 2) + ((row * column) % 3)) % 2 === 0,
];

export function encodeQrCode(text: string): QrCode {
  const bytes = new TextEncoder().encode(text);
  const version = smallestVersionFor(bytes.length);
  const codewords = withErrorCorrection(dataCodewords(bytes, version), version);
  const symbol = drawFunctionPatterns(version);
  placeCodewords(symbol, codewords);
  return bestMasked(symbol, version);
}

function smallestVersionFor(byteCount: number): Version {
  const version = VERSIONS.find((candidate) => byteCount <= byteCapacityOf(candidate));
  if (version === undefined) {
    throw new Error(`Text too long for a QR code: ${byteCount} bytes`);
  }
  return version;
}

function byteCapacityOf(version: Version): number {
  const headerBits = 4 + characterCountBitsOf(version);
  return Math.floor((dataLengthOf(version) * 8 - headerBits) / 8);
}

function characterCountBitsOf(version: Version): number {
  return version.number < 10 ? 8 : 16;
}

function dataLengthOf(version: Version): number {
  return version.blockLengths.reduce((total, length) => total + length, 0);
}

// The mode, the byte count, the bytes, a terminator, then pad bytes.
function dataCodewords(bytes: Uint8Array, version: Version): number[] {
  const bits: number[] = [];
  appendBits(bits, BYTE_MODE, 4);
  appendBits(bits, bytes.length, characterCountBitsOf(version));
  for (const byte of bytes) {
    appendBits(bits, byte, 8);
  }
  const capacityBits = dataLengthOf(version) * 8;
  appendBits(bits, 0, Math.min(4, capacityBits - bits.length));
  appendBits(bits, 0, (8 - (bits.length % 8)) % 8);
  const codewords: number[] = [];
  for (let start = 0; start < bits.length; start += 8) {
    codewords.push(bits.slice(start, start + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }
  for (let pad = 0; codewords.length < dataLengthOf(version); pad++) {
    codewords.push(PAD_BYTES[pad % 2] ?? 0);
  }
  return codewords;
}

function appendBits(bits: number[], value: number, count: number): void {
  for (let shift = count - 1; shift >= 0; shift--) {
    bits.push((value >>> shift) & 1);
  }
}

// Each block gets its error correction codewords, then the blocks are
// interleaved: their first codewords, their second ones, and so on.
function withErrorCorrection(data: number[], version: Version): number[] {
  const blocks: number[][] = [];
  let start = 0;
  for (const length of version.blockLengths) {
    blocks.push(data.slice(start, start + length));
    start += length;
  }
  const divisor = generatorPolynomial(version.errorCorrectionPerBlock);
  const corrections = blocks.map((block) => reedSolomonRemainder(block, divisor));
  return [...interleaved(blocks), ...interleaved(corrections)];
}

function interleaved(blocks: number[][]): number[] {
  const longest = Math.max(...blocks.map((block) => block.length));
  const codewords: number[] = [];
  for (let index = 0; index < longest; index++) {
    for (const block of blocks) {
      const codeword = block[index];
      if (codeword !== undefined) {
        codewords.push(codeword);
      }
    }
  }
  return codewords;
}

// The product of (x - α^i) for i from 0 to degree - 1, highest power first,
// without its leading 1.
function generatorPolynomial(degree: number): number[] {
  let coefficients = [1];
  let root = 1;
  for (let step = 0; step < degree; step++) {
    const next = new Array<number>(coefficients.length + 1).fill(0);
    coefficients.forEach((coefficient, index) => {
      next[index] = (next[index] ?? 0) ^ coefficient;
      next[index + 1] = (next[index + 1] ?? 0) ^ multiply(coefficient, root);
    });
    coefficients = next;
    root = multiply(root, 2);
  }
  return coefficients.slice(1);
}

function reedSolomonRemainder(data: number[], divisor: number[]): number[] {
  let remainder = new Array<number>(divisor.length).fill(0);
  for (const codeword of data) {
    const factor = codeword ^ (remainder[0] ?? 0);
    remainder = [...remainder.slice(1), 0].map(
      (value, index) => value ^ multiply(divisor[index] ?? 0, factor),
    );
  }
  return remainder;
}

// Multiplication in GF(256), modulo x^8 + x^4 + x^3 + x^2 + 1.
function multiply(left: number, right: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((right >>> bit) & 1) * left;
  }
  return product;
}

// The modules being drawn, and those that belong to the patterns every QR
// code has, which data and masks leave alone.
type Drawing = { dark: boolean[][]; reserved: boolean[][] };

function drawFunctionPatterns(version: Version): Drawing {
  const size = sizeOf(version);
  const symbol: Drawing = {
    dark: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
    reserved: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };
  for (let index = 0; index < size; index++) {
    setFunctionModule(symbol, 6, index, index % 2 === 0);
    setFunctionModule(symbol, index, 6, index % 2 === 0);
  }
  drawFinder(symbol, 3, 3);
  drawFinder(symbol, 3, size - 4);
  drawFinder(symbol, size - 4, 3);
  drawAlignments(symbol, version.alignmentCenters);
  drawFormatBits(symbol, 0);
  drawVersionBits(symbol, version);
  return symbol;
}

function sizeOf(version: Version): number {
  return version.number * 4 + 17;
}

function setFunctionModule(symbol: Drawing, row: number, column: number, dark: boolean): void {
  const darkRow = symbol.dark[row];
  const reservedRow = symbol.reserved[row];
  if (
    darkRow === undefined ||
    reservedRow === undefined ||
    column < 0 ||
    column >= darkRow.length
  ) {
    return;
  }
  darkRow[column] = dark;
  reservedRow[column] = true;
}

// A finder and its light separator: rings at distance 0 to 4 from its center.
function drawFinder(symbol: Drawing, centerRow: number, centerColumn: number): void {
  for (let rowOffset = -4; rowOffset <= 4; rowOffset++) {
    for (let columnOffset = -4; columnOffset <= 4; columnOffset++) {
      const ring = Math.max(Math.abs(rowOffset), Math.abs(columnOffset));
      setFunctionModule(
        symbol,
        centerRow + rowOffset,
        centerColumn + columnOffset,
        ring !== 2 && ring !== 4,
      );
    }
  }
}

// An alignment pattern at every pair of centers, except the three under the
// finders.
function drawAlignments(symbol: Drawing, centers: number[]): void {
  const last = centers.length - 1;
  centers.forEach((centerRow, rowIndex) => {
    centers.forEach((centerColumn, columnIndex) => {
      const underFinder =
        (rowIndex === 0 && columnIndex === 0) ||
        (rowIndex === 0 && columnIndex === last) ||
        (rowIndex === last && columnIndex === 0);
      if (!underFinder) {
        drawAlignment(symbol, centerRow, centerColumn);
      }
    });
  });
}

function drawAlignment(symbol: Drawing, centerRow: number, centerColumn: number): void {
  for (let rowOffset = -2; rowOffset <= 2; rowOffset++) {
    for (let columnOffset = -2; columnOffset <= 2; columnOffset++) {
      const ring = Math.max(Math.abs(rowOffset), Math.abs(columnOffset));
      setFunctionModule(symbol, centerRow + rowOffset, centerColumn + columnOffset, ring !== 1);
    }
  }
}

// The level and the mask, with their BCH code, twice: around the top left
// finder, and split between the two others.
function drawFormatBits(symbol: Drawing, mask: number): void {
  const bits = withBchCode((LEVEL_M << 3) | mask, 0x537, 10) ^ 0x5412;
  const bit = (index: number): boolean => ((bits >>> index) & 1) === 1;
  const size = symbol.dark.length;
  for (let index = 0; index <= 5; index++) {
    setFunctionModule(symbol, index, 8, bit(index));
  }
  setFunctionModule(symbol, 7, 8, bit(6));
  setFunctionModule(symbol, 8, 8, bit(7));
  setFunctionModule(symbol, 8, 7, bit(8));
  for (let index = 9; index < 15; index++) {
    setFunctionModule(symbol, 8, 14 - index, bit(index));
  }
  for (let index = 0; index < 8; index++) {
    setFunctionModule(symbol, 8, size - 1 - index, bit(index));
  }
  for (let index = 8; index < 15; index++) {
    setFunctionModule(symbol, size - 15 + index, 8, bit(index));
  }
  setFunctionModule(symbol, size - 8, 8, true);
}

// From version 7, the version number and its BCH code, in two 6 × 3 blocks.
function drawVersionBits(symbol: Drawing, version: Version): void {
  if (version.number < 7) {
    return;
  }
  const bits = withBchCode(version.number, 0x1f25, 12);
  const size = symbol.dark.length;
  for (let index = 0; index < 18; index++) {
    const dark = ((bits >>> index) & 1) === 1;
    const near = Math.floor(index / 3);
    const far = size - 11 + (index % 3);
    setFunctionModule(symbol, near, far, dark);
    setFunctionModule(symbol, far, near, dark);
  }
}

function withBchCode(value: number, generator: number, codeLength: number): number {
  let remainder = value << codeLength;
  for (let bit = 31 - Math.clz32(remainder); bit >= codeLength; bit--) {
    if ((remainder >>> bit) & 1) {
      remainder ^= generator << (bit - codeLength);
    }
  }
  return (value << codeLength) | remainder;
}

// Two columns at a time from the right, up then down, skipping the vertical
// timing pattern. Modules left over stay light.
function placeCodewords(symbol: Drawing, codewords: number[]): void {
  const size = symbol.dark.length;
  const bitCount = codewords.length * 8;
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    const pairRight = right <= 6 ? right - 1 : right;
    const upward = ((pairRight + 1) & 2) === 0;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (const column of [pairRight, pairRight - 1]) {
        const darkRow = symbol.dark[row];
        if (
          darkRow === undefined ||
          symbol.reserved[row]?.[column] !== false ||
          bitIndex >= bitCount
        ) {
          continue;
        }
        const codeword = codewords[Math.floor(bitIndex / 8)] ?? 0;
        darkRow[column] = ((codeword >>> (7 - (bitIndex % 8))) & 1) === 1;
        bitIndex++;
      }
    }
  }
}

function bestMasked(symbol: Drawing, version: Version): QrCode {
  const candidates = MASKS.map((_mask, mask) => masked(symbol, version, mask));
  const penalties = candidates.map(penaltyOf);
  const best = penalties.indexOf(Math.min(...penalties));
  return candidates[best] ?? [];
}

function masked(symbol: Drawing, version: Version, mask: number): QrCode {
  const isFlipped = MASKS[mask] ?? (() => false);
  const copy: Drawing = {
    dark: symbol.dark.map((row, rowIndex) =>
      row.map(
        (dark, column) =>
          dark !== (symbol.reserved[rowIndex]?.[column] === false && isFlipped(rowIndex, column)),
      ),
    ),
    reserved: symbol.reserved,
  };
  drawFormatBits(copy, mask);
  drawVersionBits(copy, version);
  return copy.dark;
}

// The standard's four penalties: runs of one color, patterns that look like
// a finder, 2 × 2 squares, and how far dark modules are from half. Read as
// qrencode reads them, so that both choose the same mask.
function penaltyOf(code: QrCode): number {
  const columns = code.map((_row, column) => code.map((row) => row[column] ?? false));
  const lines = [...code, ...columns];
  return (
    lines.reduce((total, line) => total + linePenalty(runsOf(line)), 0) +
    squarePenalty(code) +
    balancePenalty(code)
  );
}

type Run = { dark: boolean; length: number };

function runsOf(line: boolean[]): Run[] {
  const runs: Run[] = [];
  for (const dark of line) {
    const last = runs.at(-1);
    if (last?.dark === dark) {
      last.length++;
    } else {
      runs.push({ dark, length: 1 });
    }
  }
  return runs;
}

function linePenalty(runs: Run[]): number {
  return runs.reduce(
    (penalty, run, index) =>
      penalty + (run.length >= 5 ? run.length - 2 : 0) + (isFinderLike(runs, index) ? 40 : 0),
    0,
  );
}

// Dark, light, dark, light, dark in the ratio 1:1:3:1:1, at any scale, with
// light 4 times as wide on one side, or reaching the edge: the quiet zone
// beyond it is light.
function isFinderLike(runs: Run[], center: number): boolean {
  const middle = runs[center];
  if (middle === undefined || !middle.dark || middle.length % 3 !== 0) {
    return false;
  }
  const scale = middle.length / 3;
  const sides = [-2, -1, 1, 2].map((offset) => runs[center + offset]);
  if (!sides.every((run) => run?.length === scale)) {
    return false;
  }
  const isWideLight = (index: number): boolean => {
    const run = runs[index];
    return run === undefined || index === 0 || index === runs.length - 1 || run.length >= 4 * scale;
  };
  return isWideLight(center - 3) || isWideLight(center + 3);
}

function squarePenalty(code: QrCode): number {
  let penalty = 0;
  for (let row = 0; row + 1 < code.length; row++) {
    for (let column = 0; column + 1 < code.length; column++) {
      const color = code[row]?.[column];
      if (
        code[row]?.[column + 1] === color &&
        code[row + 1]?.[column] === color &&
        code[row + 1]?.[column + 1] === color
      ) {
        penalty += 3;
      }
    }
  }
  return penalty;
}

function balancePenalty(code: QrCode): number {
  const total = code.length * code.length;
  const dark = code.reduce((count, row) => count + row.filter(Boolean).length, 0);
  const darkPercent = Math.round((dark * 100) / total);
  return Math.floor(Math.abs(darkPercent - 50) / 5) * 10;
}
