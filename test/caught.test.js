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
  assert.match(shows(), /press n to start a new game/);
  caught.add(byNumber.get(1));
  assert.match(shows(), /press n to start a new game/);
  for (const no of ['n', 'c', 'escape']) {
    list.press('n');
    assert.match(shows(), /start a new game\? you've caught 1\/151\. \(y\/n\)/);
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

test('m switches between caught and missing, keeping your place in each', () => {
  const caught = new Caught(join(tmpdir(), 'pokeascii-no-such-folder', 'x.json'));
  for (const n of [1, 2, 4]) caught.counts.set(n, 1);
  const list = new CaughtList(caught);
  const screen = new Screen(80, 24);
  const shows = () => { list.draw(screen); return screen.toString(); };
  list.press('down');
  assert.match(shows(), /CAUGHT LIST[\s\S]*> No\. 2\b[\s\S]*m missing/);
  list.press('m');
  assert.match(shows(), /MISSING LIST {2}148 to go[\s\S]*> No\. 3\b[\s\S]*m caught/);
  assert.doesNotMatch(shows(), /^ +No\. [124]\b/m);
  assert.equal(screen.colors[80 + 2], 196, 'the title is red');
  assert.equal(screen.colors[4 * 80 + 3], 196, 'so are the names');
  list.press('down');
  assert.match(shows(), /> No\. 5\b/);
  list.press('m');
  assert.match(shows(), /> No\. 2\b/);
  list.press('m');
  assert.match(shows(), /> No\. 5\b/);
  for (let n = 1; n <= 151; n++) caught.counts.set(n, 1);
  assert.match(new CaughtList(caught).caught.score, /151\/151/);
  const full = new CaughtList(caught);
  full.press('m');
  full.press('down');
  full.draw(screen);
  assert.match(screen.toString(), /Congrats, you've caught every one!/);
});

test('the list is completed once a game, and says so', () => inFolder((folder) => {
  const caught = new Caught(join(folder, 'caught.json'));
  const catchAll = () => Array.from({ length: 151 }, (_, i) => caught.add(byNumber.get(i + 1)));
  const screen = new Screen(80, 24);
  let shown = 0;
  const list = new CaughtList(caught, undefined, () => { shown++; });
  for (let game = 0; game < 2; game++) {
    const results = catchAll();
    assert.equal(results.indexOf(true), 150, 'only the last one completes it');
    assert.equal(caught.add(byNumber.get(7)), false, 'and only the first time');
    list.draw(screen);
    assert.match(screen.toString(), /151\/151 +COMPLETE! Congrats/);
    assert.match(screen.toString(), /w congrats   c back +press n to start a new game/);
    list.press('w');
    assert.equal(shown, game + 1);
    caught.startOver();
    list.draw(screen);
    assert.doesNotMatch(screen.toString(), /COMPLETE|w congrats/);
    list.press('w');
    assert.equal(shown, game + 1, 'only once it is earned');
  }
}));

test('the name sits above the drawing, and the description below', () => {
  const caught = new Caught(join(tmpdir(), 'pokeascii-no-such-folder', 'x.json'));
  const { lettering, sprite, description } = byNumber.get(95);
  caught.counts.set(95, 1);
  const screen = new Screen(80, 24);
  new CaughtList(caught).draw(screen);
  const rows = screen.toString().split('\n').map((line) => line.slice(20));
  const drawing = sprite.right[0].at(-1).map((cell) => cell?.char ?? ' ').join('').trim();
  const [name, art, words] = [lettering[2].trim(), drawing, description.split(' ')[0]]
    .map((part) => rows.findIndex((row) => row.includes(part)));
  assert.ok(name > 0 && name < art && art < words, [name, art, words].join());
});

test('the list shows everyone caught, at any size, with descriptions', () => {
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
      assert.doesNotMatch(screen.toString(), /dino\d/i);
      if (w >= 80) {
        const shown = screen.toString().split('\n').map((line) => line.slice(20).trim()).join(' ').replace(/ +/g, ' ');
        for (const row of byNumber.get(n).lettering) assert.ok(screen.toString().includes(row.trimEnd()), `the name of ${n} fits`);
        assert.ok(shown.includes(byNumber.get(n).description), `the whole description of ${n} fits`);
      }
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
