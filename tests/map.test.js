import test from 'node:test';
import assert from 'node:assert';
import { toRow, fromRow, remap } from '../src/map.js';
test('aller-retour projet', () => {
  const p = { id: 'x', name: 'Blind', notes: 'n', status: 'En cours', priority: 'Haute', due: '2027-01-02', artist: 'a' };
  const back = fromRow('projects', toRow('projects', p));
  for (const k in p) assert.equal(back[k], p[k]);
});
test('ancien artiste reconnu', () => {
  const out = remap({ artists: ['SCH'], songs: [{ id: 's', artist: 'SCH' }] }, [{ id: 'uuid-sch', name: 'SCH' }]);
  assert.equal(out.songs[0].artist, 'uuid-sch');
});
