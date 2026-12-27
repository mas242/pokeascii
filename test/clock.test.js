import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Plays the real app in a pretend terminal while the time of day jumps back,
// as it does when a computer corrects its clock (WSL does this a lot).
const PLAY = `
  const { stdin, stdout } = process;
  const realNow = Date.now;
  let shift = 0;
  Date.now = () => realNow() + shift;
  const fake = (stream, props) => {
    for (const [key, value] of Object.entries(props)) Object.defineProperty(stream, key, { value, configurable: true });
  };
  fake(stdin, { isTTY: true, setRawMode() {} });
  fake(stdout, { isTTY: true, columns: 100, rows: 30, write: () => true });
  process.argv = [process.argv[0], 'pokeascii', '--no-intro'];
  await import(${JSON.stringify(new URL('../bin/pokeascii.js', import.meta.url).href)});
  setTimeout(() => { shift = -60000; }, 300);
  setTimeout(() => process.exit(0), 1000);
`;

test('keeps playing when the clock jumps backwards', () => {
  const { status, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', PLAY], { encoding: 'utf8', timeout: 20000 });
  assert.equal(status, 0, stderr);
});
