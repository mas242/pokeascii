import test from 'node:test';
import assert from 'node:assert/strict';
import { Intro } from '../src/intro.js';
import { byNumber, parseDinodex, DINODEX } from '../src/dinodex.js';
import { Scene, SPECIALS } from '../src/scene.js';
import { Screen } from '../src/screen.js';
import { text } from '../src/sprites.js';

const STEP = 0.05;
const chars = (row) => row.map((c) => c?.char ?? ' ').join('');

test('all 151 are loaded, in order, with usable art and colours', () => {
  assert.deepEqual(DINODEX.map((dino) => dino.number), Array.from({ length: 151 }, (_, i) => i + 1));
  for (const { name, sprite } of DINODEX) {
    assert.ok(sprite.width > 0 && sprite.height > 1, name);
    for (const color of [sprite.color, ...Object.values(sprite.paint)]) assert.ok(color >= 0 && color <= 255, name);
  }
});

test('reads headers, colours and drawings', () => {
  const [dino] = parseDinodex('A note\n#7|Test|walk|75|#=130,==229\r\n   __\r\n  /=#>\r\n');
  assert.equal(dino.name, 'Test');
  assert.deepEqual(dino.sprite.paint, { '#': 130, '=': 229 });
  assert.deepEqual(dino.sprite.right[0].map(chars), [' __ ', '/=#>']);
  assert.deepEqual(dino.sprite.left[0].map(chars), [' __ ', '<#=\\']);
});

test('runs for ten minutes at many sizes without breaking or filling up', () => {
  for (const [w, h] of [[80, 24], [200, 60], [20, 8], [1, 1]]) {
    const scene = new Scene(w, h);
    const screen = new Screen(w, h);
    const wild = () => scene.entities.filter((e) => e.wild).length;
    const population = wild();
    for (let t = 0; t < 600; t += STEP) {
      scene.update(STEP);
      scene.draw(screen);
      screen.flush();
      assert.equal(screen.chars.length, w * h);
      assert.equal(wild(), population, 'whoever leaves is replaced');
      assert.ok(scene.entities.length < 600, 'entities are cleaned up');
    }
  }
});

test('every special event happens and eventually ends', () => {
  for (const name of Object.keys(SPECIALS)) {
    for (let run = 0; run < 20; run++) {
      const scene = new Scene(100, 30);
      scene.addWild('plain', { dino: byNumber.get(1), onScreen: true });
      scene.addSpecial(name);
      const special = () => scene.entities.some((e) => e.special);
      assert.ok(special(), name);
      let t = 0;
      for (; special() && t < 120; t += STEP) {
        scene.specialDelay = 99;
        scene.update(STEP);
      }
      assert.ok(t < 120, `${name} ended`);
      assert.ok(scene.entities.every((e) => !e.held && !e.hidden && e.tint === null), `${name} let everyone go`);
    }
  }
});

test('evolving turns one dino into the next, on the same spot', () => {
  const scene = new Scene(100, 30);
  scene.entities = scene.entities.filter((e) => !e.wild);
  const dino = scene.addWild('plain', { dino: byNumber.get(133), onScreen: true });
  scene.addSpecial('evolution');
  for (let t = 0; t < 10; t += STEP) {
    scene.specialDelay = 99;
    scene.update(STEP);
  }
  assert.ok([134, 135, 136].includes(dino.dino.number));
  assert.equal(dino.y + dino.sprite.height - 1, dino.foot);
});

test('words keep their question marks and are never mirrored', () => {
  const words = text('What? (Yes)', 231);
  for (const dir of ['left', 'right']) assert.equal(chars(words[dir][0][0]), 'What? (Yes)');
});

test('everyone in an area appears before anyone repeats', () => {
  const scene = new Scene(80, 24);
  scene.bags = {};
  const seen = new Set();
  while (!seen.size || scene.bags.plain.length) seen.add(scene.nextResident('plain').number);
  assert.equal(seen.size, DINODEX.filter((m) => ['walk', 'float'].includes(m.habitat)).length);
});

test('the intro welcomes you, then opens onto the world', () => {
  for (const [w, h] of [[80, 24], [200, 60], [30, 10], [1, 1]]) {
    const intro = new Intro();
    const screen = new Screen(w, h);
    let seen = '';
    for (let t = 0; !intro.done; t += STEP) {
      assert.ok(t < 10, 'the intro ends');
      screen.chars.fill('.');
      intro.draw(screen);
      seen += screen.toString();
      intro.update(STEP);
    }
    assert.equal(seen.includes('Welcome to the world of...'), w >= 30);
    assert.equal(seen.includes('by Andelin Software'), w >= 30, 'credit shows when it fits');
    if (w === 30) assert.ok(seen.includes('POKEASCII'));
    screen.chars.fill('.');
    intro.draw(screen);
    assert.ok(screen.chars.every((c) => c === '.'), 'the ball is fully open');
  }
});

test('flush sends only what changed, in colour', () => {
  const screen = new Screen(5, 2);
  screen.flush();
  screen.set(2, 1, 'x', 196);
  assert.equal(screen.flush(), '\x1b[2;3H\x1b[38;5;196mx');
  assert.equal(screen.flush(), '');
});
