import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/reading-studio.js', import.meta.url), 'utf8');
test('Reading Studio includes four CEFR passages with three comprehension questions each', () => {
  assert.match(source, /id:'urban-gardens', level:'A2'/);
  assert.match(source, /id:'remote-work', level:'B1'/);
  assert.match(source, /id:'repair-economy', level:'B2'/);
  assert.match(source, /id:'algorithmic-trust', level:'C1'/);
  assert.equal((source.match(/correct:\d,why:/g) || []).length, 12);
});
test('Reading Studio persists results and limits stored history', () => {
  assert.match(source, /STORAGE_KEY = 'aura100_reading_studio_v1'/);
  assert.match(source, /state\.history=state\.history\.slice\(-40\)/);
  assert.match(source, /state\.completed\.includes\(active\.id\)/);
});
