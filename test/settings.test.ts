import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { settingsOf } from '../src/settings.ts';

describe('settingsOf', () => {
  it('warns that links lead to this machine when PUBLIC_URL is not set', () => {
    const settings = settingsOf({ PORT: '8080' });

    assert.equal(settings.publicUrl, 'http://localhost:8080');
    assert.equal(settings.warnings.length, 1);
    assert.match(settings.warnings[0] ?? '', /^PUBLIC_URL is not set: .* http:\/\/localhost:8080,/);
  });

  it('writes links with PUBLIC_URL, and warns of nothing', () => {
    const settings = settingsOf({ PUBLIC_URL: 'https://tavolino.example.org' });

    assert.equal(settings.publicUrl, 'https://tavolino.example.org');
    assert.deepEqual(settings.warnings, []);
  });
});
