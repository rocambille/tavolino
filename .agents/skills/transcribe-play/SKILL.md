---
name: transcribe-play
description: Transcribe photos of a printed play into Imparato text (play.md) and its notes file (notes.md) by reading the images directly. Use when the user asks to convert or transcribe play pages, or to create or update a test fixture from photos.
---

# Transcribe a play from photos

The input is a set of smartphone photos of book pages, usually sent through
WhatsApp. The output is `play.md` (Imparato syntax) plus `notes.md` (cast
list), as described in the `imparato-markdown` skill.

## Before starting

1. Read the `imparato-markdown` skill. If these pages need a rule tagged
   **[open]**, ask the user about it before writing anything.
2. **Order the photos.** WhatsApp names them
   `WhatsApp Image <date> at <HH.MM.SS>[ (n)].jpeg`. The capture order is the
   timestamp, then the file without a suffix, then `(1)`, `(2)`, … with `n` in
   numeric order. Plain alphabetical sorting gets this wrong: it puts `(1)`
   before the file without a suffix, and `(10)` before `(2)`.
3. **Reorder by printed page number.** File order is only a first guess: a
   photo can be out of place (in one sample book, page 71 came right after
   the Act III title page, about 14 pages too early). The printed page numbers
   decide. Pages with no readable number (title pages, some last pages) keep
   their place next to the neighbors their text continues.
4. **List every gap** (a page number that jumps, or a scene number that
   skips). Ask the user before going on if pages seem to be missing.

## Reading a photo

Read only the page in focus. Ignore:
- the neighboring page, partly visible at the edge of the photo
- text showing through from the back of the page (faint and mirrored)
- fingers, the table and shadows
- running headers, the rules above and below the text, and page numbers
- pages that belong neither to the play nor to its front matter (the
  author's other works, publisher pages)

## Procedure

Read the pages in order. Carry over from one page to the next the current
act, the current scene and the current speaker.

Front matter (title page, cast list, author's note) goes to `notes.md`, as
the spec describes. Everything from the first act or scene heading on goes
to `play.md`.

For each page of the play:

1. **Rejoin text across breaks.**
   - A word hyphenated at the end of a line is joined back (`inven-` + `tée` →
     `inventée`). A real hyphen stays (`Jean-` + `Baptiste` →
     `Jean-Baptiste`, `peut-` + `être` → `peut-être`).
   - A speech that continues on the next page stays one speech, and its
     speaker is not repeated.
2. **Classify each block.** In the books seen so far:
   - `— Scène 3 —`, centered: a scene heading.
   - `ACTE II` with a title below, alone on a page: an act heading.
   - `SPEAKER. Text…`, with the name in capitals or small capitals followed by
     a period: a speech. The text starts on the same line in the book but goes
     on the line after `@Speaker` in the output.
   - A paragraph entirely in italics: a stage direction.
   - A paragraph in roman type with no speaker, after a direction: the same
     speaker's speech continues.
   - Italic words inside roman text: usually a title of a work, so plain text.
3. **Write the blocks in Imparato syntax** exactly as the spec says, then go
   through the spec's validation checklist.

## Fidelity rules

- Copy the text as printed: same words, spelling, punctuation and
  capitalization (except character names and headings, which the spec
  normalizes). Don't modernize, correct or translate it.
- Keep the book's typography: curly apostrophes `’`, the book's quotation
  marks (`“ ”` or `« »`), `…`, `–`, and the spaces before `; : ! ?`.
- Never fill a gap with text you made up. Imparato has no comment syntax, so
  write your best reading and list it in the report.

## Report to the user

After the transcription, list:

- the pages processed, and every gap in page or scene numbers
- uncertain readings, each with its page and the alternatives
- footnotes or other content left out
- whether the cast list in `notes.md` comes from the book or was built from
  the speakers

## Creating a test fixture

A fixture is a folder in `test/fixtures/<case-name>/` containing:
- `page-01.jpeg`, `page-02.jpeg`, …: the photos, renamed in page order
- `expected-play.md`: the `play.md` for exactly those pages
- `expected-notes.md`: the `notes.md`, only if the pages hold front matter

Choose consecutive pages that show one specific difficulty, and name the
folder after it. The user must proofread the expected files before they are used
as a reference. Say so explicitly.
