#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Caught, CaughtList } from '../src/caught.js';
import { Intro } from '../src/intro.js';
import { Keys } from '../src/keys.js';
import { Scene } from '../src/scene.js';
import { Screen } from '../src/screen.js';

const HELP = `Pokeascii - a world of wild critters for your terminal

Usage: pokeascii [options]

Options:
  --no-intro      go straight to the wild critters
  -h, --help      show this help
  -v, --version   show the version

Keys:
  arrows   move the target
  space    throw a ball at it
  c        open / close the caught list
  p        pause / resume
  r        redraw with a brand new world
  q        quit (Ctrl+C and Esc work too)

During the intro, any key but the quit keys skips to the world.`;

const FPS = 20;
const { stdin, stdout } = process;

const args = process.argv.slice(2);
const showIntro = !args.includes('--no-intro');
const arg = args.find((a) => a !== '--no-intro');
if (arg === '-h' || arg === '--help') {
  console.log(HELP);
} else if (arg === '-v' || arg === '--version') {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
} else if (arg !== undefined) {
  console.error(`pokeascii: unknown option '${arg}'\n\n${HELP}`);
  process.exitCode = 2;
} else if (!stdout.isTTY || !stdin.isTTY) {
  console.error('pokeascii needs to run directly in a terminal.');
  process.exitCode = 1;
} else {
  run();
}

function run() {
  const size = () => [stdout.columns || 80, stdout.rows || 24];
  const screen = new Screen(...size());
  const caught = new Caught(join(homedir(), '.pokeascii.json'));
  const scene = new Scene(...size(), { onCatch: (dino) => caught.add(dino) });
  let list = null; // the caught list, while it is open
  let intro = showIntro ? new Intro() : null;
  let paused = false;
  let last = performance.now(); // a steady timer: the time of day can jump backwards

  // Alternate screen, hidden cursor, no line wrap; all undone on the way out.
  stdout.write('\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[2J');
  process.on('exit', () => {
    stdin.setRawMode(false);
    stdout.write('\x1b[0m\x1b[?7h\x1b[?25h\x1b[?1049l');
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));

  const restart = () => {
    screen.resize(...size());
    scene.reset(...size());
    stdout.write('\x1b[0m\x1b[2J');
  };

  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  const keys = new Keys((key) => {
    if (key === 'q' || key === '\x03') process.exit(0);
    if (list) {
      if (key === 'c' || key === 'escape') list = null;
      else list.press(key);
      return;
    }
    if (key === 'escape') process.exit(0);
    if (intro) {
      intro = null;
      return;
    }
    if (key === 'c') list = new CaughtList(caught);
    if (key === 'p') paused = !paused;
    if (key === 'r') restart();
    if (['up', 'down', 'left', 'right'].includes(key)) scene.moveAim(key);
    if (key === ' ' && !paused) scene.throwBall();
  });
  stdin.on('data', (input) => keys.feed(input));
  stdout.on('resize', restart);

  setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (stdout.writableNeedDrain) return; // slow terminal: let it catch up
    intro?.update(dt);
    if (intro?.done) intro = null;
    // The world waits behind the ball until it starts to open.
    if (!paused && !list && (!intro || intro.opening)) scene.update(dt);
    if (list) list.draw(screen);
    else scene.draw(screen);
    intro?.draw(screen);
    const frame = screen.flush();
    if (frame) stdout.write(frame);
  }, 1000 / FPS);
}
