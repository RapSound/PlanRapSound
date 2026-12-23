import test from 'node:test';
import assert from 'node:assert';
import { normalize, matches, merge } from '../src/logic.js';
test('anciens formats', () => assert.deepEqual(normalize(['SCH']), [{ id: 'SCH', name: 'SCH' }]));
test('recherche', () => assert.ok(matches({ notes: 'Retour 2015' }, 'retour')));
test('import sans écrasement', () => assert.deepEqual(merge([{ id: 'a', n: 1 }], [{ id: 'a', n: 2 }, { id: 'b' }]), [{ id: 'a', n: 1 }, { id: 'b' }]));
