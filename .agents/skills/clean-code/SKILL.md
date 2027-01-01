---
name: clean-code
description: Coding and review rules for this repository (Clean Code, KISS first, Ottinger's naming rules, TypeScript conventions). Use whenever writing, refactoring or reviewing TypeScript in this project.
---

# Clean code for Tavolino

When two rules conflict, the one listed first wins.

## 1. KISS

- Write the simplest code that passes the tests: no speculative options,
  layers, plugin systems, config files or abstractions "for later".
- Three similar lines are better than a premature helper. Extract a function
  the second or third time the same idea appears, not the first.
- Prefer the standard library to a dependency, and a dependency to your own
  clever code.
- The future web app is not a reason to add code now. Keep `src/core/` pure
  (see `AGENTS.md`), which is the only thing it needs.

## 2. Ottinger's naming rules

Names follow the glossary in `AGENTS.md`.

1. **Reveal intention.** A name says why it exists, what it does and how it
   is used, so no comment is needed. Write `speechesBySpeaker`, not `map`.
2. **Avoid disinformation.** Don't call something a `list` unless it is an
   array. Don't use names that differ by one letter.
3. **Make meaningful distinctions.** No `data`/`info`/`item`, no `scene1`/
   `scene2` and no `theScene` next to `scene`.
4. **Use pronounceable names.** Write `pageCount`, not `pgCnt`.
5. **Use searchable names.** Give named constants to magic numbers and
   strings. Single-letter names are only for tiny local scopes.
6. **Avoid encodings.** No Hungarian notation, type prefixes or `_private`
   markers (use real `#private` fields or module scope).
7. **Avoid mental mapping.** A reader should not have to remember that `p`
   means "page".
8. **Name things by what they are.** Nouns for values and modules
   (`castList`). Verbs for functions (`parseScene`, `formatSpeech`).
   Booleans read as questions (`isVerse`, `hasStageDirection`).
9. **Don't be cute.** No jokes or slang in names.
10. **Use one word per concept.** If it's `parse` in one place, it's not
    `read` or `extract` elsewhere for the same operation.
11. **Don't pun.** Don't reuse a word for a different concept (`line` is
    banned: it is either `textLine` or `speech`).
12. **Use solution domain names** for technical concepts (`queue`,
    `tokenize`). **Use problem domain names** for theater concepts (the
    glossary).
13. **Add meaningful context.** Give context through the module or the
    enclosing object (`scene.number`), not through prefixes
    (`sceneNumber` inside the scene module).
14. **Don't add gratuitous context.** Don't prefix everything with the
    project name (`tavolinoParse`).

## 3. Types

- Types name domain data (`Page`, `PlayError`) and say what a function takes
  and returns. Annotate exported functions; let local values be inferred.
- Prefer a plain object type (`type Page = { … }`) to an interface or a
  class. Unions of string literals replace enums.
- Never `any` or `as`. To trust outside data, check it at runtime and let a
  type guard (`value is PageKind`) or the checks themselves narrow it.
- Generics only where the caller's type must flow through (`mapInBatches`).
  If a type needs more than one line of thought to read, simplify it.
- Let types find edge cases: a possibly `undefined` value from an array or a
  lookup is a question to answer in code, not a `!` to silence.
- Biome settles formatting and the mechanical lint rules. Don't discuss them
  in reviews: run `npm run check`.

## 4. Functions

- Small, doing one thing, at one level of abstraction.
- At most 2 or 3 parameters. Beyond that, pass one object.
- No boolean flag parameters. Write two functions instead.
- No hidden side effects. A function named `parseX` doesn't write files.
- Return new values instead of mutating arguments.
- Keep it flat: an early return rather than a nested `if`, and a small
  function rather than a nested ternary, which hides its cases.

## 5. Comments

- Code explains *what*. A comment explains a *why* that code can't (a quirk
  of the book layout, a rule of the Imparato format).
- No commented-out code, no changelogs and no restated code.

## 6. Errors

- Throw `Error`s with a message that helps the user fix the input (page,
  position, what was expected).
- Don't catch an error unless you can handle it. Never swallow one silently.

## 7. Tests

- Write the test first when practical. One behavior per test, and the test
  name states that behavior in plain words.
- Test the pure core with plain inputs. Fixtures cover end-to-end cases.
- Tests are code: the same naming rules apply.
- An id in a test comes from `parsePlay` run on its text, not counted by
  hand: an act heading takes an id too. Two tests once expected wrong ids.

## Review checklist

When reviewing, report every violation with its file and line, and the rule
above that it breaks. Order the violations by impact: KISS and naming first,
style last.
