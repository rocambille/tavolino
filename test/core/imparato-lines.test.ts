import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { displayedSpeakerOf } from '../../src/core/imparato-lines.ts';

describe('displayedSpeakerOf', () => {
  it('shows a plain speaker as is', () => {
    assert.deepEqual(displayedSpeakerOf('Molière'), { name: 'Molière', stageDirection: '' });
  });

  it('separates the stage direction after the name', () => {
    assert.deepEqual(displayedSpeakerOf('Molière (troublé)'), {
      name: 'Molière',
      stageDirection: '(troublé)',
    });
  });

  it('shows the label of a shared speech, not its characters', () => {
    assert.deepEqual(displayedSpeakerOf('Les deux:Molière+Madeleine (ensemble)'), {
      name: 'Les deux',
      stageDirection: '(ensemble)',
    });
  });
});
