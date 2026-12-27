import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Caught, CaughtList } from '../src/caught.js';
import { byNumber } from '../src/dinodex.js';
import { Keys } from '../src/keys.js';
import { Screen } from '../src/screen.js';

function inFolder(action) {
  const folder = mkdtempSync(join(tmpdir(), 'pokeascii-'));
  try { action(folder); } finally { rmSync(folder, { recursive: true }); }
}

test('remembers what was caught, across runs and windows', () => inFolder((folder) => {
  const file = join(folder, 'caught.json');
  const [one, two] = [new Caught(file), new Caught(file)];
  one.add(byNumber.get(25));
  two.add(byNumber.get(25));
  one.add(byNumber.get(3));
  assert.deepEqual([...new Caught(file).counts].sort(), [[25, 2], [3, 1]]);
  assert.deepEqual(new Caught(file).numbers, [3, 25]);
  assert.deepEqual(readdirSync(folder), ['caught.json']);
}));

test('copes with a damaged file, or nowhere to save', () => inFolder((folder) => {
  const file = join(folder, 'caught.json');
  for (const text of ['nonsense', '{}', 'null', '{"caught":{"999":1,"4":-2,"5":"x"}}']) {
    writeFileSync(file, text);
    assert.equal(new Caught(file).score, '0/151');
  }
  const lost = new Caught(join(folder, 'missing', 'caught.json'));
  lost.add(byNumber.get(1));
  assert.equal(lost.score, '1/151');
}));

test('a new game clears the list, and keeps the old one to one side', () => inFolder((folder) => {
  const file = join(folder, 'caught.json');
  const caught = new Caught(file);
  const otherWindow = new Caught(file);
  caught.add(byNumber.get(25));
  assert.ok(caught.startOver());
  assert.ok(caught.startOver(), 'an empty game does not replace the old one');
  assert.equal(new Caught(file).score, '0/151');
  assert.deepEqual(new Caught(join(folder, 'caught.old.json')).numbers, [25]);
  otherWindow.counts.set(25, 1);
  otherWindow.add(byNumber.get(4));
  assert.deepEqual(new Caught(file).numbers, [4], 'another window does not bring the old list back');
}));

test('a new game that cannot be saved changes nothing', () => {
  const caught = new Caught(join(tmpdir(), 'pokeascii-no-such-folder', 'x.json'));
  caught.add(byNumber.get(1));
  assert.equal(caught.startOver(), false);
  assert.equal(caught.score, '1/151');
});

test('the list offers a new game, and asks first', () => {
  const caught = new Caught(join(tmpdir(), 'pokeascii-no-such-folder', 'x.json'));
  let started = 0;
  const list = new CaughtList(caught, () => { started++; return true; });
  const screen = new Screen(80, 24);
  const shows = () => { list.draw(screen); return screen.toString(); };
  assert.match(shows(), /Press N to start a new game/);
  caught.add(byNumber.get(1));
  assert.match(shows(), /Press N to start a new game/);
  for (const no of ['n', 'c', 'escape']) {
    list.press('n');
    assert.match(shows(), /Start a new game\? You've caught 1\/151\. \(y\/n\)/);
    list.press(' ');
    assert.ok(list.asking, 'other keys are ignored');
    list.press(no);
    list.press('y');
    assert.equal(started, 0);
  }
  list.press('n');
  list.press('y');
  assert.equal(started, 1);
});

test('the list shows everyone caught, at any size, without saying dino', () => {
  for (const [w, h] of [[80, 24], [120, 40], [20, 8], [1, 1]]) {
    const caught = new Caught(join(tmpdir(), 'pokeascii-no-such-folder', 'x.json'));
    const list = new CaughtList(caught);
    const screen = new Screen(w, h);
    list.draw(screen);
    if (w >= 80) assert.match(screen.toString(), /CAUGHT LIST {2}0\/151[\s\S]*Nothing caught yet/);
    for (let n = 1; n <= 151; n++) caught.counts.set(n, 1);
    for (let n = 1; n <= 151; n++) {
      list.draw(screen);
      if (w >= 80) assert.match(screen.toString(), new RegExp(`> No\\. ${n}\\b`));
      assert.doesNotMatch(screen.toString(), /dino/i);
      list.press('down');
    }
    for (const key of ['right', 'down', 'left', 'up', 'x']) list.press(key);
    assert.ok(list.chosen >= 0 && list.chosen < 151);
  }
});

test('understands arrows, even in pieces, and a lone Escape', async () => {
  const seen = [];
  const keys = new Keys((key) => seen.push(key));
  keys.feed('\x1b[A\x1b[A\x1bOD C\x03');
  keys.feed('\x1b');
  keys.feed('[B');
  keys.feed('\x1b[5~\x1b[1;5C');
  assert.deepEqual(seen, ['up', 'up', 'left', ' ', 'c', '\x03', 'down', 'right']);
  keys.feed('\x1b');
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(seen.at(-1), 'escape');
});
