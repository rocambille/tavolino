import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCreationLink, isCreationSecret } from '../../src/adapters/creation-links.ts';
import { openDatabase } from '../../src/adapters/database.ts';

describe('creation links', () => {
  it('accepts the secret of a link it created', () => {
    const database = openDatabase(':memory:');

    const secret = createCreationLink(database, 'Troupe du jeudi');

    assert.equal(isCreationSecret(database, secret), true);
  });

  it('refuses any other secret', () => {
    const database = openDatabase(':memory:');
    createCreationLink(database, 'Troupe du jeudi');

    assert.equal(isCreationSecret(database, 'not-a-creation-secret'), false);
  });

  it('never keeps the secret readable', () => {
    const database = openDatabase(':memory:');
    const secret = createCreationLink(database, 'Troupe du jeudi');

    const storedText = JSON.stringify(database.prepare('SELECT * FROM creation_links').all());
    assert.equal(storedText.includes(secret), false);
  });
});
