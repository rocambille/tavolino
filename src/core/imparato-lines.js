// What a single line of Imparato text is, according to the imparato-markdown skill.

const HEADING_MARK = '#';
const SPEAKER_MARK = '@';
const STAGE_DIRECTION_LINE = /^\(.*\)$/;

export function isHeading(textLine) {
  return textLine.startsWith(HEADING_MARK);
}

export function isSpeaker(textLine) {
  return textLine.startsWith(SPEAKER_MARK);
}

export function speakerLabelOf(textLine) {
  return textLine.slice(SPEAKER_MARK.length).trim();
}

export function isStageDirectionLine(textLine) {
  return STAGE_DIRECTION_LINE.test(textLine.trim());
}

export function isBlank(textLine) {
  return textLine === undefined || textLine.trim() === '';
}
