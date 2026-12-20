import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setHeadingLevels } from '../../src/core/heading-levels.ts';

describe('setHeadingLevels', () => {
  it('keeps scenes under their acts', () => {
    const play = '# Acte I\n\n## Scène 1\n\n@Molière\nOui.\n';

    assert.equal(setHeadingLevels(play), play);
  });

  it('makes scenes top-level headings when the play has no acts', () => {
    const play = '## Scène 1\n\n@Molière\nOui.\n\n## Scène 2\n';

    assert.equal(setHeadingLevels(play), '# Scène 1\n\n@Molière\nOui.\n\n# Scène 2\n');
  });
});
