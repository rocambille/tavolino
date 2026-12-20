import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import { parseStructureJson } from '../../src/core/play-structure-json.ts';

describe('parseStructureJson', () => {
  it('reads back a saved structure, titles left out included', () => {
    const structure = parsePlay('# Scène 1\n\n(Nuit.)\n\n@Molière\nOui.\n');

    assert.deepEqual(parseStructureJson(JSON.stringify(structure)), structure);
  });

  it('rejects a structure without acts', () => {
    assert.throws(() => parseStructureJson('{}'), /where a list was expected/);
  });

  it('rejects a block of an unknown kind', () => {
    const json = JSON.stringify({
      acts: [{ scenes: [{ id: 1, blocks: [{ id: 2, kind: 'song', textLines: [] }] }] }],
    });

    assert.throws(() => parseStructureJson(json), /"song" where one of speech/);
  });
});
