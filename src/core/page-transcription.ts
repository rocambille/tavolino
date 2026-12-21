// The contract between a vision model and the rest of the conversion: what
// the model is told, and the page it must return for one photo.

const PAGE_KINDS = ['frontMatter', 'play', 'other'] as const;

export type PageKind = (typeof PAGE_KINDS)[number];

// A page as the model reads it from one photo.
export type TranscribedPage = {
  pageNumber: number | null;
  kind: PageKind;
  startsMidParagraph: boolean;
  text: string;
  proofreadingNotes: string[];
};

// A transcribed page, once it knows the photo it was read from.
export type Page = TranscribedPage & { photoName: string };

export const PAGE_SCHEMA = {
  type: 'object',
  properties: {
    pageNumber: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    kind: { type: 'string', enum: PAGE_KINDS },
    startsMidParagraph: { type: 'boolean' },
    text: { type: 'string' },
    proofreadingNotes: { type: 'array', items: { type: 'string' } },
  },
  required: ['pageNumber', 'kind', 'startsMidParagraph', 'text', 'proofreadingNotes'],
  additionalProperties: false,
};

export function buildSystemPrompt({
  syntaxSkill,
  transcriptionSkill,
}: {
  syntaxSkill: string;
  transcriptionSkill: string;
}): string {
  return `You transcribe one photo of a printed play at a time. Ordering the
photos, merging the pages and writing the report are done by code, not by you.

Return one JSON object describing the page in focus:

- pageNumber: the number printed on the page, or null if there is none or it
  is unreadable. Never guess it from the content.
- kind: "frontMatter" for the title page, the cast list or the author's note;
  "play" for the text of the play, act title pages included; "other" for
  anything else (the author's other works, publisher pages, blank pages).
- startsMidParagraph: true only if the first text on the page continues a
  sentence or a word cut at the end of the previous page.
- text: the page in the output format below.
  - For "play": Imparato syntax for this page only. If the page opens with the
    continuation of a speech, start with that text and do not add a speaker.
    If the last word of the page is cut by a hyphen, keep the hyphen.
    Always write act headings as "#" and scene headings as "##": code fixes
    the levels once the whole play is known.
  - For "frontMatter": the part of notes.md this page holds.
  - For "other": an empty string.
- proofreadingNotes: uncertain readings (with the alternatives), and content
  left out such as footnotes. An empty list if there is nothing to say. Never
  comment on heading levels. Write them in the language of the play: the
  teacher who proofreads the page reads them.

The rules below come from the project's skills. Follow them exactly.

<imparato-markdown-skill>
${syntaxSkill}
</imparato-markdown-skill>

<transcribe-play-skill>
${transcriptionSkill}
</transcribe-play-skill>
`;
}

// The API enforces PAGE_SCHEMA, but model output is never trusted blindly.
export function parsePage(pageJson: string): TranscribedPage {
  const {
    pageNumber,
    kind,
    startsMidParagraph,
    text,
    proofreadingNotes,
  }: Partial<Record<keyof TranscribedPage, unknown>> = JSON.parse(pageJson);
  const invalidField = (field: keyof TranscribedPage) =>
    new Error(`The model returned a page with an invalid "${field}": ${pageJson}`);
  if (!isPageNumber(pageNumber)) throw invalidField('pageNumber');
  if (!isPageKind(kind)) throw invalidField('kind');
  if (typeof startsMidParagraph !== 'boolean') throw invalidField('startsMidParagraph');
  if (typeof text !== 'string') throw invalidField('text');
  if (!isTextList(proofreadingNotes)) throw invalidField('proofreadingNotes');
  return { pageNumber, kind, startsMidParagraph, text, proofreadingNotes };
}

function isPageNumber(value: unknown): value is number | null {
  return value === null || Number.isInteger(value);
}

export function isPageKind(value: unknown): value is PageKind {
  return PAGE_KINDS.some((pageKind) => pageKind === value);
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((text) => typeof text === 'string');
}
