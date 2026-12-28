import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Plays the real app in a pretend terminal, with a pretend home folder.
// `input` is what is typed: [milliseconds after it is ready, keys].
async function play(args, input) {
  const home = mkdtempSync(join(tmpdir(), 'pokeascii-'));
  const file = join(home, '.pokeascii.json');
  writeFileSync(file, '{"caught":{"25":2}}');
  const script = `
    const { stdin, stdout } = process;
    process.env.HOME = process.env.USERPROFILE = ${JSON.stringify(home)};
    const fake = (stream, props) => {
      for (const [key, value] of Object.entries(props)) Object.defineProperty(stream, key, { value, configurable: true });
    };
    fake(stdin, { isTTY: true, setRawMode() {} });
    fake(stdout, { isTTY: true, columns: 100, rows: 30 });
    process.argv = [process.argv[0], 'pokeascii', ...${JSON.stringify(args)}];
    await import(${JSON.stringify(new URL('../bin/pokeascii.js', import.meta.url).href)});
    process.stderr.write('ready');
  `;
  const app = spawn(process.execPath, ['--input-type=module', '-e', script], { timeout: 20000 });
  let [stdout, stderr] = ['', ''];
  app.stdout.on('data', (data) => { stdout += data; });
  app.stderr.on('data', (data) => { stderr += data; });
  app.stderr.once('data', () => {
    for (const [when, keys] of input) setTimeout(() => app.stdin.write(keys), when);
  });
  const status = await new Promise((resolve) => app.on('close', resolve));
  const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).caught : null);
  const result = { status, stdout, stderr, now: read(file), old: read(join(home, '.pokeascii.old.json')) };
  rmSync(home, { recursive: true });
  return result;
}

test('--new-game asks, then starts afresh and takes keys as usual', async () => {
  const { status, stdout, stderr, now, old } = await play(['--new-game', '--no-intro'], [[300, 'y\r'], [900, 'c'], [1300, 'q']]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /You've caught 1\/151/);
  assert.deepEqual([now, old], [{}, { 25: 2 }]);
});

test('--new-game does nothing unless you say yes', async () => {
  for (const no of ['n\r', '\r', '\x03']) {
    const { status, stdout, stderr, now, old } = await play(['--new-game'], [[300, no]]);
    assert.equal(status, 0, stderr);
    assert.match(stdout, /Nothing changed/);
    assert.deepEqual([now, old], [{ 25: 2 }, null]);
  }
});

test('n on the caught list starts a new game', async () => {
  const { status, stderr, now, old } = await play(['--no-intro'], [[300, 'c'], [500, 'n'], [700, 'y'], [1000, 'q']]);
  assert.equal(status, 0, stderr);
  assert.deepEqual([now, old], [{}, { 25: 2 }]);
});

test('the caught list shows a description', async () => {
  const { status, stdout, stderr } = await play(['--no-intro'], [[300, 'c'], [600, 'q']]);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Chubby/);
});
