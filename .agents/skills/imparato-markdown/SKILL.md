---
name: imparato-markdown
description: Specification of the text syntax used by the Imparato application for theater plays (acts, scenes, characters, speeches, stage directions, sound effects), and of the companion notes file (cast list, statement of intent). Use whenever producing, parsing, validating or reviewing Imparato text, or writing code or tests that depend on its syntax.
---

# Imparato text syntax

Sources (official FAQ, in French):
- https://www.imparato.io/fr/faqs/premiers-pas-avec-l-editeur-de-texte
- https://www.imparato.io/fr/faqs/solutions-aux-erreurs-de-syntaxe
- https://www.imparato.io/fr/faqs/comment-inserer-un-bruitage-dans-mon-texte

Each rule below is tagged:
- **[official]** comes from the FAQ.
- **[project]** is a convention of this project, chosen where the FAQ says
  nothing or confirmed by the user. Change it only on purpose.
- **[open]** is undecided. Ask the user before relying on it.

Imparato syntax is line-based. Despite the `#` headings, it is not general
markdown: `*`, `_`, `>`, lists and links have no meaning. Don't use them.

A conversion produces two files:
- `play.md`: the text of the play, in Imparato syntax (this spec)
- `notes.md`: everything that isn't performed, in standard markdown (see
  "Notes file")

## Reference sample

```
# Acte III : La valse des malheurs

## Scène 8

(Le prince de Conti entre.)

@Le prince de Conti
Monsieur Molière…

@Molière (troublé)
Prince de Conti, est-ce vous ? Comme vous avez changé.

@Les deux:Molière+Madeleine
Ah !

@Molière
Merci, mes masques… Merci !
(Molière s’approche de Madeleine.)
C’est bon, je suis arrivé.
```

## Structure

1. **[official]** A heading line starts with `#`. Any title can be one
   (`# Prologue`, `# Acte III`).
2. **[official]** If the play has acts *and* scenes, acts use `#` and scenes
   use `##`. If it only has scenes, scenes use `#`.
   **[project]** A single page doesn't show whether the play has acts, so
   transcription always writes scenes as `##`. Code turns them into `#` once
   the whole play shows it has no acts.
3. **[official]** If the text uses headings, nothing may come before the first
   heading. Such text is ignored, with the error "la ligne sera ignorée car
   elle n'est pas incluse dans le texte".
4. **[project]** Headings are normalized. The ornaments around them
   (`— Scène 1 —`) are dropped, and ordinal words become roman numerals for
   acts and digits for scenes (`ACTE PREMIER` → `Acte I`,
   `SCÈNE PREMIÈRE` → `Scène 1`).
5. **[project]** An act title printed under the act heading joins it after
   ` : `, in sentence case. Proper nouns and titles of works keep their capital
   (`ACTE III` / `LA VALSE DES MALHEURS` → `# Acte III : La valse des
   malheurs`; `ACTE II` / *`NICOMÈDE`* → `# Acte II : Nicomède`).
6. **[project]** Keep the book's structure. If the book has speeches between
   an act heading and its first scene, they stay there, under the `#` act
   heading. No scene heading is invented.

## Speeches

7. **[official]** A speaker line starts with `@` at the start of the line,
   followed by a non-empty label. It ends at the line break.
8. **[official]** The speech text starts on the next line. It can span several
   lines and must contain at least one character.
9. **[official]** A stage direction may follow the label on the speaker line:
   `@Armande (enjouée)`.
   **[project]** This is how a book's `ARMANDE, enjouée.` or
   `ARMANDE (enjouée).` is written.
10. **[official]** **Shared speech** (several characters say the same words):
    `@Display label:Character 1+Character 2`, for example
    `@Les deux:Heurtebise+Eurydice`.
    **[project]** Use it only when the book says who speaks. A group that is a
    character in its own right (`LES MASQUES`) stays a plain `@Les masques`.
11. **[official]** **Alias** (a different display name for one speech):
    `@Display label:Usual name`, for example `@La Tête d'Orphée:Orphée`.
12. **[official]** Blank lines between speeches are optional.
    **[project]** Always put exactly one blank line between blocks (headings,
    speeches, groups of stage directions).
13. **[project]** Character names are written in sentence case with accents,
    even when the book prints them in capitals or small capitals. Use the
    casing the book itself uses in stage directions and dialogue
    (`LE PRINCE DE CONTI` → `@Le prince de Conti`, `CELUI QUI RACONTE` →
    `@Celui qui raconte`).
14. **[project]** Abbreviated names (`ARM.`) are expanded to the full name
    from the cast list, or from the speakers seen so far if there is no cast
    list.
15. **[project]** One paragraph per line, with the book's line breaks removed.
    Verse: one verse per line, as in the book.

## Stage directions

16. **[official]** A stage direction is written in parentheses: `(Il sort.)`.
    It can be on its own line, or at the start, middle or end of a speech
    line. Directions can be nested.
17. **[official]** Every line must have as many `(` as `)`. A stage direction
    must open and close on the same line. `(Un` + line break + `temps)` is
    invalid, and so is `(Un temps (long)`.
18. **[project]** Directions printed as italic paragraphs (without
    parentheses) get parentheses, one direction per line, even at the start of
    a scene where dead text would allow leaving them out.
19. **[project]** What follows a direction decides where it goes:
    - followed by text with **no** speaker name (the same character goes
      on): the direction stays inside the speech, on its own line, with no
      blank line around it, and the speaker is not repeated;
    - followed by a **new speaker**, a heading or the end of the scene: the
      direction is a block of its own, with a blank line before and after,
      even though no speaker name comes between it and the previous speech.
    ```
    @Molière
    Merci !
    (Il s’approche de Madeleine.)
    C’est bon.

    (Le baron entre.)

    @Le baron
    C’est vous ?
    ```
20. **[project]** Italics are not always a direction. A title of a work inside
    a speech or a direction (*Tartuffe*, *L’Étourdi*, *Nicomède*) is plain
    text.
21. **[official]** **Dead text** (*texte mort*) is author text that no
    character speaks. It is only allowed at the start of the text, an act or
    a scene, before the first speech. It needs no parentheses there.
22. **[official]** `(pause)` is a pause of about 1 s and `(silence)` one of
    about 2 s. They can be chained.
    **[project]** Keep the book's wording, even when it triggers the keyword
    (`Silence.` → `(Silence.)`). Never add these keywords yourself.

## Sound effects

23. **[official]** A sound effect is a speech by the character `Bruitage`,
    whose text is a predefined sound name (such as `coup-de-feu`, `dingdong`
    or `klaxon`):
    ```
    @Bruitage
    dingdong
    ```
    The list of names is in the editor's 🔈 Bruitages tool. Transcription
    never produces sound effects. They are for later edits by the teacher.

## Cuts

Imparato has no syntax for cuts. These rules were tested in Imparato by the
user (December 2026), not taken from the FAQ: `~~` is skipped when the text is
read aloud, like punctuation, but the words between are still spoken. Inside
parentheses, struck text is a stage direction: shown, and not read aloud.

24. **[project]** A cut wraps the original text, unchanged, in `(~~` and
    `~~)`. Imparato shows it struck through as a stage direction and doesn't
    read it. Restoring it means removing these four marks.
    ```
    @Molière
    Merci, mes masques… (~~Merci !~~)
    (~~(Molière s’approche de Madeleine.)~~)
    (~~C’est bon, je suis arrivé.~~)
    ```
25. **[project]** A cut scene keeps its heading, struck without parentheses so
    that it stays a heading (`## ~~Scène 3~~`). Every other line of the scene
    is cut as in rule 24.
26. **[project]** A cut speech has every line cut, its speaker line
    included. Imparato then treats the whole speech as stage directions. A
    speaker line left alone would give the character an empty speech that
    holds only a stage direction.
    ```
    (~~@Molière~~)
    (~~Merci, mes masques… Merci !~~)
    ```
27. **[project]** Transcription never produces cuts. They come from the
    teacher, in the web app or by hand.

## Notes file (`notes.md`)

**[project]** Standard markdown, for the teacher and the troupe, not for
Imparato. It holds the book's front matter, which isn't performed:

```markdown
# Molière et ses masques

Simon Falguières

## Personnages

- Celui qui raconte
- Molière
- Le baron

## Note d’intention

Cette pièce est écrite pour être jouée sur un tréteau de bois. …
```

- **Title and author** come from the title page. The title is in sentence
  case, like act titles.
- **Personnages** follows the book's printed list: same order, same spelling
  (even `Dupont Et Dupont`), and any descriptions after ` : `. If the photos
  have no cast list, it lists the speakers in order of first appearance, and
  the report says it was built that way.
- **Note d’intention** holds the author's note to the reader or director, if
  the book has one, even when the book gives it no title.
- The teacher may add other sections later (distribution, their own
  intentions, …). Transcription never invents them.

## Not covered by Imparato

- **[project]** **Footnotes and editor's notes:** there is no comment syntax,
  so they are left out and listed in the report to the user.
- **[project]** **Uncertain readings:** they are not marked in the output (no
  comment syntax). They are listed in the report to the user.
- **[open]** **Additions:** content the teacher adds to the play has no
  syntax yet. Cuts are covered above.

## Validation checklist

A complete `play.md` is valid when:

- [ ] there is no text before the first heading
- [ ] scenes are `##` when there are acts, and `#` otherwise
- [ ] every line starting with `@` has a non-empty label
- [ ] every speaker line is followed by at least one non-empty speech line
- [ ] every line has balanced parentheses
- [ ] no other markdown syntax (`*`, `_`, `>`, `-` lists) is used
- [ ] each character's name is spelled the same way in every speech

An excerpt that starts mid-scene (such as a test fixture) is checked against
every item except the first.
