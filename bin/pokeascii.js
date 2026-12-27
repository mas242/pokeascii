#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Caught, CaughtList, newGameQuestion } from '../src/caught.js';
import { DINODEX } from '../src/dinodex.js';
import { Congrats, Intro } from '../src/intro.js';
import { Keys } from '../src/keys.js';
import { Scene } from '../src/scene.js';
import { Screen } from '../src/screen.js';

const HELP = `Pokeascii - a world of wild critters for your terminal

Usage: pokeascii [options]

Options:
  --new-game      clear your caught list and start again (asks first)
  --no-intro      go straight to the wild critters
  -h, --help      show this help
  -v, --version   show the version

Keys:
  arrows   move the target
  space    throw a ball at it
  c        open / close the caught list (there, m shows who is missing and n starts a new game)
  p        pause / resume
  r        redraw with a brand new world
  q        quit (Ctrl+C and Esc work too)

During the intro, any key but the quit keys skips to the world.`;

const FPS = 20;
const { stdin, stdout } = process;

const args = process.argv.slice(2);
const showIntro = !args.includes('--no-intro');
const newGame = args.includes('--new-game');
const arg = args.find((a) => !['--no-intro', '--new-game'].includes(a));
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
  const caught = new Caught(join(homedir(), '.pokeascii.json'));
  if (newGame) askNewGame(caught);
  else run(caught);
}

// Asks even though they typed the option, as it's easy to repeat an old command.
function askNewGame(caught) {
  const prompt = createInterface({ input: stdin, output: stdout });
  prompt.on('SIGINT', () => {
    console.log('\nNothing changed.');
    process.exit(0);
  });
  prompt.question(`${newGameQuestion(caught)} `, (answer) => {
    prompt.close();
    if (!/^y(es)?$/i.test(answer.trim())) {
      console.log('Nothing changed.');
      process.exit(0);
    } else if (!caught.startOver()) {
      console.error("pokeascii: couldn't start a new game. Your caught list is unchanged.");
      process.exit(1);
    } else {
      run(caught);
    }
  });
}

function run(caught) {
  const size = () => [stdout.columns || 80, stdout.rows || 24];
  const screen = new Screen(...size());
  const scene = new Scene(...size(), {
    isComplete: () => caught.complete,
    onCatch: (dino) => { if (caught.add(dino)) congratsIn = 2.5; },
  });
  let congratsIn = Infinity; // seconds until the big moment, once it's earned
  let congrats = null;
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

  const showCongrats = () => {
    congratsIn = Infinity;
    congrats = new Congrats(DINODEX.length);
  };

  const startOver = () => {
    if (!caught.startOver()) return false;
    restart();
    list = null;
    paused = false;
    congratsIn = Infinity;
    if (showIntro) intro = new Intro();
    return true;
  };

  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  const keys = new Keys((key) => {
    if (key === 'q' || key === '\x03') process.exit(0);
    if (congrats) {
      congrats.press();
      return;
    }
    if (list) {
      if (!list.asking && (key === 'c' || key === 'escape')) list = null;
      else list.press(key);
      return;
    }
    if (key === 'escape') process.exit(0);
    if (intro) {
      intro = null;
      return;
    }
    if (key === 'c') list = new CaughtList(caught, startOver, showCongrats);
    if (key === 'p') paused = !paused;
    if (key === 'r') restart();
    if (['up', 'down', 'left', 'right'].includes(key)) scene.moveAim(key);
    if (key === ' ' && !paused) scene.throwBall();
  });
  stdin.on('data', (input) => keys.feed(input));
  stdin.resume(); // asking about a new game leaves it paused
  stdout.on('resize', restart);

  setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (stdout.writableNeedDrain) return; // slow terminal: let it catch up
    intro?.update(dt);
    if (intro?.done) intro = null;
    // The world waits behind the ball until it starts to open.
    if (!paused && !list && (!intro || intro.opening) && (!congrats || congrats.opening)) {
      scene.update(dt);
      congratsIn -= dt;
      if (congratsIn <= 0) showCongrats();
    }
    congrats?.update(dt);
    if (congrats?.done) congrats = null;
    if (list) list.draw(screen);
    else scene.draw(screen);
    intro?.draw(screen);
    congrats?.draw(screen);
    const frame = screen.flush();
    if (frame) stdout.write(frame);
  }, 1000 / FPS);
}
