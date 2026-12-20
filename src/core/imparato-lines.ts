// What a single line of Imparato text is, according to the imparato-markdown skill.

const HEADING_MARK = '#';
const SPEAKER_MARK = '@';
const STAGE_DIRECTION_LINE = /^\(.*\)$/;

export function isHeading(textLine: string): boolean {
  return textLine.startsWith(HEADING_MARK);
}

export function isSpeaker(textLine: string): boolean {
  return textLine.startsWith(SPEAKER_MARK);
}

export function speakerLabelOf(textLine: string): string {
  return textLine.slice(SPEAKER_MARK.length).trim();
}

export function isStageDirectionLine(textLine: string): boolean {
  return STAGE_DIRECTION_LINE.test(textLine.trim());
}

export function isBlank(textLine: string): boolean {
  return textLine.trim() === '';
}
