# Tavolino

Convert smartphone photos of a printed play into text written in the markdown
flavor of the **Imparato** application (`play.md`), plus a standard markdown
notes file with the cast list (`notes.md`).

It is also a web app where the teacher of an amateur theater troupe sends
those photos, proofreads the text, and shares the play with the troupe, who
read it, vote, and take rehearsal notes while the teacher adapts the play and
casts it. The app is designed in `docs/` (in French):

- `docs/conception.md`: users, journeys and business rules. Points tagged
  **[à valider]** and open questions need the user's answer before any code
  relies on them.
- `docs/decisions/`: one short record per structuring choice, with its status.
- `docs/feuille-de-route.md`: the order of construction.
- `docs/accessibilite.md`: the accessibility audit (RGAA), and what only a
  person can check.
- `docs/securite.md`: the security audit (OWASP Top 10), and what depends on
  the hosting.
- `docs/rgpd.md`: the personal data audit (GDPR): what is kept, for how long,
  and what is still to be decided.

These documents never describe tables, routes or folders: the code and the
tests do.

## Commands

- `npm run check`: type-check (`tsc`), lint and format-check (Biome), then
  run the tests. Free, no network. Run it before saying a change is done.
- `npm test`: run the tests only (Node's built-in test runner on
  `test/**/*.test.ts`). Node strips types without checking them: a test can
  pass here and still fail `tsc`; only `npm run check` says a test is done.
- `npm run format`: apply Biome's formatting and safe lint fixes.
- `npm run convert -- <output-folder> <photo folder or photo>...`: convert
  photos into `play.md`, `notes.md` and `report.md`. Folders keep the order
  given; photos inside a folder are ordered by name. **Costs money**, except
  for photos already read: their pages are kept in `output/page-cache/`,
  found by the photo's content. Delete that folder to read photos again
  after changing the skills.
- `npm start`: run the web app (`PORT`, default 3000; `PUBLIC_URL`, the
  address people open, used to write full links: without it, they lead to
  localhost, and the app warns when it starts; `DATABASE_PATH`, default
  `data/tavolino.sqlite`). It reads the photos teachers send with Claude,
  which **costs money** for each photo not read before; without credentials,
  the readings fail and can be started again.
- `npm run creation-link -- "<who it is for>"`: print a new creation link to
  give to a teacher. Free.
- `npm run creation-links`: list the creation links given, each with its
  number and who it was for; `npm run creation-link-withdrawal -- <number>`
  withdraws one, and the plays it created stay. Free.
- `npm run evaluate`: convert every fixture and compare with its proofread
  expected files; actual outputs go to `output/evaluation/`. **Costs money.**
  Ask the user before running either paid command.

The Claude commands need credentials: `ant auth login`, or `ANTHROPIC_API_KEY`.

The app runs at `https://tavolino.codecollectif.fr`. A pushed change goes
online when the user runs `update-app tavolino` on the server, as root: it
takes their password, so ask them, then check the page from outside. The
server's own `/server/README.md` says the rest.

The only runtime dependency is `@anthropic-ai/sdk`. Add another only when it
clearly saves more than it costs, and say why in the commit message. Dev
dependencies are the tools behind `npm run check`: `typescript`,
`@types/node` and `@biomejs/biome`.

## Stack and conventions

- TypeScript, ES modules (`"type": "module"`), Node 24+. Node runs the `.ts`
  files directly by stripping their types: there is no build step, and `tsc`
  only checks (`noEmit`, `strict`, `noUncheckedIndexedAccess`).
- Use erasable syntax only (`erasableSyntaxOnly`): no `enum`, `namespace` or
  constructor parameter properties. Import with the `.ts` extension, and
  use `import type` for types.
- Types describe domain data and function signatures. No clever type-level
  code, no `any`, and no `as` casts (`as const` is fine). Data from outside
  (model output, files, later requests) is checked at runtime by a parse
  function that returns a typed value, like `parsePage`.
- Biome formats and lints code and JSON (`biome.json`). It never touches
  markdown: its formatter would rewrite the spec's examples.
- Prefer plain functions and plain objects to classes.
- Use named exports only.
- Tests use `node:test` and `node:assert/strict`. They live in `test/`,
  which mirrors `src/` (`src/core/foo.ts` → `test/core/foo.test.ts`).
- Each test fixture is a folder in `test/fixtures/<case-name>/` containing the
  photos (`page-01.jpeg`, …) and the expected output (`expected-play.md`,
  and `expected-notes.md` when there is front matter). Its expected output
  has been proofread by the user: never change it to make a test pass.

## Code quality

Skills (the cross-tool `SKILL.md` format) live in `.agents/skills/`.
`.claude/skills` is a symlink to it, for Claude Code.

Follow the `clean-code` skill: Clean Code, KISS first, and Ottinger's naming
rules. In short:

- Write the simplest code that passes the tests. Don't add speculative
  abstractions, options or layers.
- Names come from the domain glossary below. Use one word per concept.
- Keep functions small, doing one thing at one level of abstraction.

Every change keeps three things in mind, not only when asked: accessibility,
security and personal data. A new page, form, route, stored field or
service is checked against the audit it touches (`docs/accessibilite.md`,
`docs/securite.md`, `docs/rgpd.md`), and that audit is updated with it.

## Architecture

The rules below keep the conversion reusable in a browser later:

- `src/core/` holds pure functions: data in, data out. It never touches the
  file system, the network, `process` or the clock, and uses no Node types
  (such as `Buffer`), so it runs in a browser once its types are stripped.
- I/O (reading photos, calling the vision model, writing files) lives in
  thin adapters at the edges.
- The CLI only wires adapters to the core. It holds no logic of its own.
- `src/server/` is the web app: pages drawn as HTML by pure functions, and a
  request handler that wires them to the adapters. Every text in a page is
  escaped, and a GET request never changes anything (WhatsApp opens links to
  preview them), except the day a play was last opened (decision 0009). French text in pages keeps guillemets with their words,
  `«&nbsp;…&nbsp;»`, or `«\u00a0…\u00a0»` in text that gets escaped: a «
  once ended a line on its own. Comments in `src/server` quote French with
  plain quotes: the guillemets test reads comments too, and failed twice on
  one. A landmark (`header`, `nav`, `main`) holds
  only what its name says: screen readers announce every control inside it
  under that name, and a link to the list of plays once sat inside « Scènes ».

Create these folders when the first piece of code needs them, not before.

### Reading the photos (decided)

A vision model reads each photo and writes Imparato text directly. There is
no OCR step and no layout heuristics. Our code does what the model must not
be trusted with:

1. **Order** the photos: by file name first (an adapter), then by the
   printed page numbers the model reads (core). See `transcribe-play`.
2. **Transcribe** one page per request with the Claude API
   (`@anthropic-ai/sdk`, model `claude-opus-5-5`). The system prompt is built
   from the `imparato-markdown` and `transcribe-play` skills, so the rules
   live in one place.
3. **Merge** the pages (core: a page that starts without a speaker continues
   the previous speech).
4. **Validate** the result against the spec's checklist (core). It never
   trusts the model's output.
5. **Report** gaps and uncertain readings, for the teacher to proofread.

The API key stays on the machine or the server, never in a browser.

## Domain glossary

Use these names in code, tests and docs. The French term is the one used in
the source books.

| Code name          | French              | Meaning                                                     |
|--------------------|---------------------|-------------------------------------------------------------|
| `play`             | pièce               | The whole work being converted                              |
| `act`              | acte                | Top-level division of a play                                |
| `scene`            | scène               | Division of an act                                          |
| `character`        | personnage          | A role in the play (not the actor playing it)               |
| `alias`            | autre nom           | A speaker name the teacher says stands for other characters in the whole play (`Attale` is `Célie`; `Dupont et Dupont` is `Dupont` and `Et Dupont`): its speeches are theirs |
| `castList`         | liste des personnages | The list of characters, written to `notes.md`             |
| `playNotes`        | –                   | `notes.md`: what isn't performed (cast list, statement of intent) |
| `actTitle`         | titre de l'acte     | The name some acts have (`Acte III : La valse des malheurs`) |
| `speech`           | réplique            | What one character says in one go                           |
| `speaker`          | –                   | The character a speech belongs to                           |
| `stageDirection`   | didascalie          | Non-spoken text: actions, entrances, tone                   |
| `deadText`         | texte mort          | Author text at the start of a play, act or scene (Imparato term) |
| `block`            | –                   | What a scene is made of: one speech, or a group of stage directions or dead text between two speeches |
| `passage`          | passage             | A scene or a block, known by its id: what cuts, notes and corrections are about |
| `excerpt`          | extrait             | Consecutive pages of a play; may start mid-scene            |
| `photo`            | photo               | One image file, as sent by the teacher                      |
| `reading`          | lecture             | The vision model reading one photo; a failed one can be started again |
| `photoLimit`       | limite de photos    | How many photos a play may receive, replacements and deleted photos included |
| `readingLimit`     | limite de lectures  | How many photos the vision model may read in 24 hours, for all plays together: what bounds the cost. A photo read before doesn't count |
| `page`             | page                | One book page, as read from a photo: `{ photoName, pageNumber, kind, startsMidParagraph, text, proofreadingNotes }` |
| `transcribedPage`  | –                   | A page as the vision model returns it, before it knows its `photoName` |
| `frontMatter`      | pages liminaires    | Title page, cast list, author's note: they go to `notes.md` |
| `pageNumber`       | numéro de page      | The number printed on the page (not the photo's position)   |
| `textLine`         | ligne               | A raw line of recognized text (never call it just `line`)   |
| `cut`              | coupe               | A whole scene, speech or group of stage directions the teacher removes, kept as an annotation; written `(~~…~~)` in exported text |
| `adaptedPlay`      | version adaptée     | The play without its cuts, always computed          |
| `teacher`          | professeur          | Whoever holds the teacher link                      |
| `troupe`           | troupe              | The members working on a play                       |
| `member`           | membre              | A person of the troupe, known by first name         |
| `creationLink`     | lien de création    | The secret link a teacher needs to create a play, given by whoever runs the app |
| `teacherLink`      | lien du professeur  | The secret link that allows everything on a play    |
| `troupeLink`       | lien de la troupe   | The secret link to read and take part               |
| `personalLink`     | lien personnel      | The link that identifies one member on a new device |
| `secret`           | –                   | The random part of a link, which proves who may open it |
| `qrCode`           | QR code             | A link drawn as a square of modules, for a phone's camera to open: the « Par QR code » tab of each link |
| `vote`             | vote                | How much a member wants a scene, or a character (in the whole play or in one scene) |
| `voteClosing`      | clôture des votes   | The teacher closes the votes: the troupe then sees only the casting. It can be reopened |
| `casting`          | distribution        | Which member plays which character in which scene   |
| `role`             | rôle                | A character one member plays in one scene, according to the casting |
| `rehearsalNote`    | note de répétition  | A member's note on a speech or a scene (not a `proofreadingNote`) |
| `dormantPlay`      | pièce en sommeil    | A play nobody opened for a year: its troupe is erased (first names, votes, casting, notes), the play itself stays |
| `liveUpdate`       | mise à jour en direct | An open play page redrawing itself when the play changes, without reloading |
| `addition`         | ajout               | Future: content the teacher adds to the play                |

If a new concept appears, add it here before naming it in code.

## Output format

The target format is described in the `imparato-markdown` skill
(`.agents/skills/imparato-markdown/SKILL.md`). It is the only source of truth
for the syntax. Never invent syntax that it doesn't define, and ask the user
before relying on a rule tagged **[open]**.

## Source material

Photos of books are usually copyrighted. Keep them in `input/` (ignored by
git) and their conversions in `output/` (also ignored).

Test fixtures are copyrighted too. Whether `test/fixtures/` is committed (in a
private repo) or ignored is the repo maintainers' decision. Don't change it
on your own.
