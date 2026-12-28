import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createCreationLink,
  isCreationSecret,
  listCreationLinks,
  withdrawCreationLink,
} from '../../src/adapters/creation-links.ts';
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

  it('lists the links given, each with its number and who it was for', () => {
    const database = openDatabase(':memory:');
    createCreationLink(database, 'Troupe du jeudi');
    createCreationLink(database, 'Atelier du lycée');

    assert.deepEqual(listCreationLinks(database), [
      { id: 1, label: 'Troupe du jeudi' },
      { id: 2, label: 'Atelier du lycée' },
    ]);
  });

  it('refuses a withdrawn link, and forgets who it was for', () => {
    const database = openDatabase(':memory:');
    const secret = createCreationLink(database, 'Troupe du jeudi');
    createCreationLink(database, 'Atelier du lycée');

    const withdrawn = withdrawCreationLink(database, 1);

    assert.deepEqual(withdrawn, { id: 1, label: 'Troupe du jeudi' });
    assert.equal(isCreationSecret(database, secret), false);
    assert.deepEqual(listCreationLinks(database), [{ id: 2, label: 'Atelier du lycée' }]);
  });

  it('withdraws nothing for a number no link has', () => {
    const database = openDatabase(':memory:');
    createCreationLink(database, 'Troupe du jeudi');

    assert.equal(withdrawCreationLink(database, 7), undefined);
    assert.equal(listCreationLinks(database).length, 1);
  });
});
