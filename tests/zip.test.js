import test from 'node:test';
import assert from 'node:assert';
import { zip, firstEntry } from '../src/zip.js';
test('archive relisible', async () => {
  const parts = zip([['data.json', new TextEncoder().encode('{"é":1}')]]);
  assert.equal(firstEntry(await new Blob(parts).arrayBuffer()), '{"é":1}');
});
import { entries } from '../src/zip.js';
test('fichiers joints relisibles', async () => {
  const parts = zip([['data.json', new Uint8Array([123, 125])], ['a/b.bin', new Uint8Array([7, 8])]]);
  assert.deepEqual([...new Uint8Array(entries(await new Blob(parts).arrayBuffer()).get('a/b.bin'))], [7, 8]);
});
