// What a single line of Imparato text is, according to the imparato-markdown skill.

const HEADING_MARK = '#';
const SPEAKER_MARK = '@';
const STAGE_DIRECTION_LINE = /^\(.*\)$/;
const STAGE_DIRECTION_AT_END = /\s*\(.*\)\s*$/;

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

// "@Les deux:Molière+Madeleine (troublés)" is shown as "Les deux", with the
// stage direction "(troublés)". The characters after ":" are not shown.
const SPEAKER_LABEL = /^([^:(]*)(?::[^(]*)?(.*)$/;

export function displayedSpeakerOf(speakerLabel: string): {
  name: string;
  stageDirection: string;
} {
  const [, name = '', stageDirection = ''] = SPEAKER_LABEL.exec(speakerLabel) ?? [];
  return { name: name.trim(), stageDirection: stageDirection.trim() };
}

// "@Les deux:Armande+Henriette (enjouée)" names Armande and Henriette.
// "@La Tête d’Orphée:Orphée" names Orphée. "@Armande" names Armande.
export function characterNamesOf(speakerLabel: string): string[] {
  const labelWithoutStageDirection = speakerLabel.replace(STAGE_DIRECTION_AT_END, '');
  const [displayName = '', characterList] = labelWithoutStageDirection.split(':');
  if (characterList === undefined) {
    return [displayName.trim()];
  }
  return characterList.split('+').map((characterName) => characterName.trim());
}
