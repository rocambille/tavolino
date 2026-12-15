import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSystemPrompt, parsePage } from '../../src/core/page-transcription.js';

const validPage = {
  pageNumber: 9,
  kind: 'play',
  startsMidParagraph: false,
  text: '## Scène 1',
  proofreadingNotes: [],
};

describe('buildSystemPrompt', () => {
  it('includes both skills, so the rules live in one place', () => {
    const systemPrompt = buildSystemPrompt({
      syntaxSkill: 'SYNTAX RULES',
      transcriptionSkill: 'TRANSCRIPTION RULES',
    });

    assert.match(systemPrompt, /SYNTAX RULES/);
    assert.match(systemPrompt, /TRANSCRIPTION RULES/);
  });
});

describe('parsePage', () => {
  it('reads a page from the model’s JSON', () => {
    assert.deepEqual(parsePage(JSON.stringify(validPage)), validPage);
  });

  it('accepts a page without a printed number', () => {
    const page = { ...validPage, pageNumber: null };

    assert.deepEqual(parsePage(JSON.stringify(page)), page);
  });

  it('rejects an unknown kind of page', () => {
    const page = { ...validPage, kind: 'cover' };

    assert.throws(() => parsePage(JSON.stringify(page)), /kind/);
  });

  it('rejects a page with a missing field', () => {
    const { text, ...pageWithoutText } = validPage;

    assert.throws(() => parsePage(JSON.stringify(pageWithoutText)), /text/);
  });
});
