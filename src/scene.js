import * as art from './sprites.js';
import { byNumber, living } from './dinodex.js';

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const LEAVES = [22, 28, 34, 40, 64, 70];
// The beach, from the water's edge down to the grass.
const BEACH = [
  { pattern: "_.-'-._..--.__.-''-.__.--._", color: 223 },
  { pattern: ".:. .::. :.. .:.:. ..: .::. . :.", color: 180 },
  { pattern: "'-.__.--''-._.-'--.__..-''--._.-", color: 137 },
];
const WAVES = ['~~~~~^^^~~~~~~^^~~~~', '^~~  ~~^^~   ~~~ ^^~', ' ~~    ^~~~   ~~    '];

// Who can turn up in each part of the world.
const RESIDENTS = {
  plain: living('walk', 'float'),
  sky: living('fly'),
  lake: living('swim'),
};
const RARE = living('rare');

const SLOW = new Set([11, 14, 79, 80, 88, 89, 143]); // cocoons and heavyweights
const NO_STEPS = new Set([23, 24, 50, 51, 88, 89, 100, 101, 132]); // slither, burrow, ooze or roll

export class Scene {
  constructor(width, height) {
    this.bags = {};
    this.reset(width, height);
  }

  reset(width, height) {
    this.width = width;
    this.height = height;
    this.time = 0;
    this.entities = [];
    this.lastSpecial = null;
    this.specialDelay = rand(3, 5);

    // Sky on top, a lake at the horizon, a beach, then the plain.
    this.lakeTop = Math.max(8, Math.floor(height * 0.36));
    this.lakeRows = Math.min(8, Math.max(3, Math.floor(height * 0.17)));
    this.beachTop = this.lakeTop + this.lakeRows;
    this.beach = height >= 20 ? BEACH : BEACH.slice(0, 1);
    this.groundTop = this.beachTop + this.beach.length - 1; // walkers stay below this row

    this.addScenery();
    const plain = Math.max(1, height - this.groundTop) * width;
    const crowd = { plain: Math.max(2, Math.round(plain / 260)), lake: Math.round(width / 70), sky: Math.round(width / 80) };
    for (const [area, count] of Object.entries(crowd)) {
      for (let i = 0; i < Math.max(1, count); i++) this.addWild(area, { onScreen: true });
    }
  }

  // ------------------------------------------------------------- entities

  // held: stands still while something happens to it.
  // hidden: not drawn. tint: drawn all in one colour.
  add(props) {
    const entity = {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, hop: 0, dir: 'right', age: 0, animate: 0,
      color: props.sprite.color ?? 250, tint: null, held: false, hidden: false, dead: false,
      ...props,
    };
    this.entities.push(entity);
    return entity;
  }

  // Everyone gets a turn before anyone comes back.
  nextResident(area) {
    if (!this.bags[area]?.length) {
      const bag = [...RESIDENTS[area]];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = randInt(0, i);
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this.bags[area] = bag;
    }
    return this.bags[area].pop();
  }

  // The lowest row a dino touches. Lower on the screen means nearer, so it
  // is drawn in front.
  randomFoot(area = 'plain', height = 1) {
    if (area === 'sky') return randInt(0, Math.max(0, this.lakeTop - height)) + height - 1;
    if (area === 'lake') return this.lakeTop + randInt(1, this.lakeRows - 1);
    return randInt(Math.min(this.groundTop + 1, this.height - 1), this.height - 1);
  }

  addDino(dino, {
    area = 'plain', speed = rand(3, 9), dir = pick(['left', 'right']), foot = this.randomFoot(area, dino.sprite.height),
    offset = 0, onScreen = false, ...rest
  } = {}) {
    const right = dir === 'right';
    const { sprite } = dino;
    let x = right ? -sprite.width - offset : this.width + offset;
    if (onScreen) x = rand(0, Math.max(1, this.width - sprite.width));
    // In the lake, the waves lap over the bottom two rows.
    const z = { sky: 3, lake: this.waveDepth(foot - this.lakeTop - 1) - 0.05, plain: 10 + foot }[area];
    return this.add({
      dino, sprite, area, dir, foot, x, z,
      y: foot - sprite.height + 1,
      vx: right ? speed : -speed,
      rhythm: rand(0, Math.PI * 2),
      ...rest,
      update: (self, dt) => {
        self.hop = this.bounce(self);
        rest.update?.(self, dt);
      },
    });
  }

  bounce({ dino, area, age, vx, rhythm }) {
    if (area === 'lake') return Math.sin(age * 2 + rhythm) > 0 ? 1 : 0;
    if (area === 'sky') return Math.sin(age * 2 + rhythm) * 0.9;
    if (['float', 'fly', 'rare'].includes(dino.habitat)) return 1.5 + Math.sin(age * 2 + rhythm);
    if (vx === 0 || NO_STEPS.has(dino.number)) return 0;
    return Math.sin(age * (4 + Math.abs(vx) / 2) + rhythm) > 0.4 ? 1 : 0;
  }

  // A resident: when it leaves, another takes its place.
  addWild(area, options = {}) {
    const dino = options.dino ?? this.nextResident(area);
    const speed = SLOW.has(dino.number) ? rand(1.5, 2.5) : area === 'sky' ? rand(7, 14) : rand(3, 9);
    let restIn = rand(3, 15);
    return this.addDino(dino, {
      area, speed, ...options, wild: true,
      onDeath: () => this.addWild(area),
      update: (self, dt) => {
        // Walkers stop now and then to look around.
        if (area !== 'plain') return;
        restIn -= dt;
        if (restIn > 0) return;
        if (self.vx === 0) {
          self.vx = self.dir === 'right' ? speed : -speed;
          restIn = rand(6, 20);
        } else if (this.isOnScreen(self)) {
          self.vx = 0;
          restIn = rand(1, 4);
        }
      },
    });
  }

  isOnScreen(e) {
    return e.x >= 0 && e.x + e.sprite.width <= this.width;
  }

  // The wild dino nearest the middle, out of those that fit the bill.
  findWild(test) {
    const fromMiddle = (e) => Math.abs(e.x + e.sprite.width / 2 - this.width / 2);
    return this.entities
      .filter((e) => e.wild && !e.dead && this.isOnScreen(e) && test(e))
      .sort((a, b) => fromMiddle(a) - fromMiddle(b))[0];
  }

  // Words above someone's head, following them but staying on the screen.
  say(string, who, life = 1.8) {
    const sprite = art.text(string, art.WHITE);
    const place = (self) => {
      const x = who.x + (who.sprite.width - sprite.width) / 2;
      self.x = Math.max(0, Math.min(this.width - sprite.width, x));
      self.y = Math.max(0, who.y - 3);
    };
    const words = this.add({ sprite, life, z: 200, update: place });
    place(words);
    return words;
  }

  // -------------------------------------------------------------- scenery

  addScenery() {
    const { width, height } = this;

    this.volcano = this.add({
      sprite: art.VOLCANO, animate: 2, z: 2,
      x: Math.max(0, width - art.VOLCANO.width - 4),
      y: this.lakeTop - art.VOLCANO.height,
    });

    for (let i = 0; i < Math.max(1, Math.round(width / 50)); i++) this.addCloud(true);

    this.pebbles = [];
    for (let y = this.groundTop + 1; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (Math.random() < 0.035) {
          this.pebbles.push({ x, y, char: pick(['.', ',', '"', "'", '_']), color: pick([22, 58, 64, 94, 101]) });
        }
      }
    }

    for (let i = 0; i < Math.round(width / 70); i++) this.addPlant(art.PALM, art.PALM.color);
    for (let i = 0; i < Math.max(1, Math.round(width / 16)); i++) this.addPlant(pick(art.TALL_GRASS), pick(LEAVES));
  }

  addCloud(onScreen = false) {
    const sprite = pick(art.CLOUDS);
    this.add({
      sprite, z: 1, vx: rand(0.4, 1.2), y: randInt(0, Math.max(0, this.lakeTop - 7)),
      x: onScreen ? rand(0, this.width) : -sprite.width,
      onDeath: () => this.addCloud(),
    });
  }

  addPlant(sprite, color) {
    const foot = this.randomFoot();
    this.add({
      sprite, color, z: 10 + foot - 0.5, animate: rand(0.5, 1.1), age: rand(0, 3),
      x: randInt(0, Math.max(0, this.width - sprite.width)),
      y: foot - sprite.height + 1,
    });
  }

  // ------------------------------------------------------------- specials
  // Like asciiquarium, one special event at a time; the next starts after the
  // last is over. Each is a script that `yield`s until the next frame.

  addSpecial(name = pick(Object.keys(SPECIALS).filter((n) => n !== this.lastSpecial))) {
    this.lastSpecial = name;
    const script = SPECIALS[name](this);
    if (script.next().done) return;
    this.add({
      sprite: art.NOTHING, special: true,
      update: (self, dt) => { if (script.next(dt).done) self.dead = true; },
    });
  }

  // ----------------------------------------------------------------- loop

  update(dt) {
    this.time += dt;
    if (Math.random() < dt * 1.2) {
      this.add({
        sprite: art.SMOKE, animate: 0.9, life: 5.4, z: 1.5, y: this.volcano.y - 0.5,
        x: this.volcano.x + art.CRATER.x + rand(0, art.CRATER.width - 2), vx: rand(0.2, 1.2), vy: rand(-1.4, -0.7),
      });
    }

    for (const e of [...this.entities]) {
      if (e.dead || e.held) continue;
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.update?.(e, dt);
      if (e.life !== undefined && e.age > e.life) e.dead = true;
      if (this.hasLeft(e)) e.dead = true;
    }

    const dead = this.entities.filter((e) => e.dead);
    this.entities = this.entities.filter((e) => !e.dead);
    for (const e of dead) e.onDeath?.();

    if (!this.entities.some((e) => e.special)) {
      this.specialDelay -= dt;
      if (this.specialDelay <= 0) {
        this.specialDelay = rand(2, 6);
        this.addSpecial();
      }
    }
  }

  // Off screen and heading further away.
  hasLeft(e) {
    return (e.vx > 0 && e.x > this.width) || (e.vx < 0 && e.x + e.sprite.width < 0)
      || (e.vy < 0 && e.y + e.sprite.height < 0) || (e.vy > 0 && e.y > this.height);
  }

  waveDepth(row) {
    return 4 + row * 0.1;
  }

  draw(screen) {
    screen.clear();
    for (const p of this.pebbles) screen.set(p.x, p.y, p.char, p.color);
    this.beach.forEach(({ pattern, color }, row) => {
      for (let x = 0; x < this.width; x++) {
        screen.set(x, this.beachTop + row, pattern[x % pattern.length], color);
      }
    });
    const layers = [...this.entities];
    for (let row = 0; row < this.lakeRows; row++) layers.push({ z: this.waveDepth(row), row });
    layers.sort((a, b) => a.z - b.z);
    for (const layer of layers) {
      if (layer.row !== undefined) this.drawWaves(screen, layer.row);
      else if (!layer.hidden) this.drawEntity(screen, layer);
    }
  }

  drawWaves(screen, row) {
    const pattern = WAVES[row % WAVES.length];
    const color = [39, 33, 27][Math.floor((row / this.lakeRows) * 3)];
    const drift = Math.floor(this.time * (0.8 + row * 0.3)) * (row % 2 ? -1 : 1);
    for (let x = 0; x < this.width; x++) {
      const i = (((x + drift) % pattern.length) + pattern.length) % pattern.length;
      if (pattern[i] !== ' ') screen.set(x, this.lakeTop + row, pattern[i], pattern[i] === '^' ? 123 : color);
    }
  }

  drawEntity(screen, e) {
    const frames = e.sprite[e.dir];
    const step = Math.floor(e.age * e.animate);
    const frame = frames[e.life !== undefined ? Math.min(step, frames.length - 1) : step % frames.length];
    const left = Math.round(e.x);
    const top = Math.round(e.y - e.hop);
    frame.forEach((row, dy) => row.forEach((cell, dx) => {
      if (cell) screen.set(left + dx, top + dy, cell.char, e.tint ?? e.sprite.paint[cell.key] ?? e.color);
    }));
  }
}

// ------------------------------------------------------------------ specials

function* wait(seconds) {
  while (seconds > 0) seconds -= yield;
}

// Several of a kind travelling together; `places` are [columns behind, rows down].
function addGroup(scene, dino, area, speed, places) {
  const dir = pick(['left', 'right']);
  const lowest = area === 'sky' ? dino.sprite.height + 1 : 0;
  const foot = lowest || scene.randomFoot(area);
  for (const [behind, down] of places) {
    scene.addDino(dino, {
      area, speed, dir, foot: foot + down, special: true, offset: behind * (dino.sprite.width + 3),
    });
  }
}

// Swaps in another dino, keeping its feet and its middle where they were.
function become(e, dino) {
  e.x += (e.sprite.width - dino.sprite.width) / 2;
  e.y = e.foot - dino.sprite.height + 1;
  e.dino = dino;
  e.sprite = dino.sprite;
  e.color = dino.sprite.color;
}

export const SPECIALS = {
  // One of the legends flies by, trailing sparks.
  * rare(scene) {
    const dino = pick(RARE);
    const lowest = Math.max(dino.sprite.height + 3, Math.floor(scene.height * 0.6));
    let nextSpark = 0;
    const star = scene.addDino(dino, {
      special: true, speed: 13, foot: randInt(dino.sprite.height + 2, lowest), z: 98,
      update: (self) => {
        if (self.age < nextSpark) return;
        nextSpark = self.age + 0.12;
        scene.add({
          sprite: art.SPARK, color: pick([dino.sprite.color, art.YELLOW, art.WHITE]), animate: 3, life: 1, z: 97,
          x: self.x + (self.dir === 'right' ? 0 : self.sprite.width - 1), y: self.y + rand(1, self.sprite.height), vy: 1.5,
        });
      },
    });
    yield* wait(1.5);
    scene.say(`A rare ${dino.name} appeared!`, star, 3);
  },

  // A ball comes flying in. Sometimes it holds.
  * capture(scene) {
    const target = scene.findWild((e) => e.area === 'plain');
    if (!target) return;
    const { name } = target.dino;
    target.held = true;
    scene.say(`A wild ${name} appeared!`, target, 1.4);
    yield* wait(1.4);

    const middle = target.x + target.sprite.width / 2 - 1;
    const from = { x: middle + (middle > scene.width / 2 ? -34 : 34), y: scene.height };
    const to = { x: middle, y: target.y + target.sprite.height / 2 };
    const ball = scene.add({ sprite: art.BALL, z: 150, ...from });
    for (let t = 0; t < 1; t += (yield) / 0.8) {
      ball.x = from.x + (to.x - from.x) * t;
      ball.y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 6;
    }
    Object.assign(ball, to);
    target.tint = art.RED;
    yield* wait(0.35);
    target.hidden = true;
    while (ball.y < target.foot) ball.y = Math.min(target.foot, ball.y + 14 * (yield));

    const caught = Math.random() < 0.7;
    for (let wobbles = caught ? 3 : randInt(1, 3); wobbles > 0; wobbles--) {
      yield* wait(0.45);
      for (const lean of [-1, 1, 0]) {
        ball.x = middle + lean;
        yield* wait(0.13);
      }
    }
    if (caught) {
      ball.tint = art.GREY;
      scene.say(`Gotcha! ${name} was caught!`, target, 2);
      yield* wait(2);
      target.dead = true;
    } else {
      Object.assign(target, { hidden: false, held: false, tint: null });
      scene.say(`Oh no! ${name} broke free!`, target, 2);
    }
    ball.dead = true;
  },

  // Two walk up to each other and fight it out.
  * battle(scene) {
    const foot = scene.randomFoot();
    const fighters = ['right', 'left'].map((dir) => ({
      who: scene.addDino(scene.nextResident('plain'), { special: true, speed: 14, dir, foot }),
      health: 1,
    }));
    const [left, right] = fighters.map((f) => f.who);
    while (right.x - (left.x + left.sprite.width) > 4) yield;
    for (const f of fighters) {
      f.who.held = true;
      f.who.hop = 0;
      f.bar = scene.add({
        sprite: art.healthBar(1), z: 199, x: f.who.x + f.who.sprite.width / 2 - 6, y: Math.max(1, f.who.y - 1),
      });
    }
    // Announce it above whichever is taller, clear of both health bars.
    const tallest = left.y < right.y ? left : right;
    scene.say(`${left.dino.name} vs. ${right.dino.name}!`, tallest);
    yield* wait(1.8);

    let turn = randInt(0, 1);
    while (fighters.every((f) => f.health > 0)) {
      const attacker = fighters[turn].who;
      const defender = fighters[1 - turn];
      const lunge = attacker.dir === 'right' ? 3 : -3;
      attacker.x += lunge;
      defender.health -= rand(0.18, 0.45);
      defender.bar.sprite = art.healthBar(defender.health);
      defender.who.tint = art.RED;
      scene.add({
        sprite: art.HIT, animate: 6, life: 0.45, z: 151, y: defender.who.y + defender.who.sprite.height / 2 - 1,
        x: attacker.dir === 'right' ? defender.who.x - 1 : defender.who.x + defender.who.sprite.width - 4,
      });
      yield* wait(0.25);
      attacker.x -= lunge;
      defender.who.tint = null;
      yield* wait(0.6);
      turn = 1 - turn;
    }

    const loser = fighters.find((f) => f.health <= 0).who;
    const winner = loser === left ? right : left;
    scene.say(`${loser.dino.name} fainted!`, tallest);
    for (let i = 0; i < 8; i++) {
      loser.hidden = !loser.hidden;
      yield* wait(0.15);
    }
    loser.dead = true;
    for (const f of fighters) f.bar.dead = true;
    yield* wait(0.6);
    winner.held = false; // and off it goes
  },

  // Someone on the screen flickers between shapes, and settles on the new one.
  * evolution(scene) {
    const target = scene.findWild((e) => e.dino.evolvesTo.length > 0);
    if (!target) return;
    const before = target.dino;
    const after = byNumber.get(pick(before.evolvesTo));
    target.held = true;
    scene.say(`What? ${before.name} is evolving!`, target, 2);
    yield* wait(1.5);
    target.tint = art.WHITE;
    for (let pause = 0.5; pause > 0.06; pause *= 0.8) {
      become(target, target.dino === before ? after : before);
      yield* wait(pause);
    }
    become(target, after);
    target.tint = null;
    scene.say(`${before.name} evolved into ${after.name}!`, target, 2.5);
    yield* wait(2.5);
    target.held = false;
  },

  * flock(scene) {
    addGroup(scene, pick(RESIDENTS.sky), 'sky', 13, [[0, 1], [1, 0], [1, 3], [2, 1]]);
  },

  * school(scene) {
    addGroup(scene, pick(RESIDENTS.lake), 'lake', 9, [[0, 0], [1, 0], [2, 0]]);
  },

  * herd(scene) {
    addGroup(scene, pick(RESIDENTS.plain), 'plain', 12, [[0, 0], [1, 0], [2, 0]]);
  },
};
