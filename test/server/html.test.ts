import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml } from '../../src/server/html.ts';

describe('escapeHtml', () => {
  it('escapes what could open a tag or close an attribute', () => {
    assert.equal(
      escapeHtml(`<a href="x">L'été & co</a>`),
      '&lt;a href=&quot;x&quot;&gt;L&#39;été &amp; co&lt;/a&gt;',
    );
  });
});
