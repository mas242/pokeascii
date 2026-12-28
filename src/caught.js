// Everyone caught so far, kept in a small file so it lasts between runs.
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { byNumber, DINODEX } from './dinodex.js';
import { GREEN, GREY, RED, WHITE, YELLOW } from './sprites.js';

export class Caught {
  constructor(file) {
    this.file = file;
    this.counts = this.read() ?? new Map();
  }

  read() {
    try {
      const { caught } = JSON.parse(readFileSync(this.file, 'utf8'));
      return new Map(Object.entries(caught)
        .map(([number, count]) => [Number(number), count])
        .filter(([number, count]) => byNumber.has(number) && Number.isInteger(count) && count > 0));
    } catch {
      return null; // nothing saved yet, or nothing we can read
    }
  }

  // Returns whether this one completes the list.
  add(dino) {
    // Another window may have caught something since we last looked.
    this.counts = this.read() ?? this.counts;
    const wasComplete = this.complete;
    this.counts.set(dino.number, (this.counts.get(dino.number) ?? 0) + 1);
    try {
      this.save();
    } catch {
      // Nowhere to save: the list still works until we quit.
    }
    return this.complete && !wasComplete;
  }

  save() {
    // Written to one side first, so a crash can't leave half a file.
    writeFileSync(`${this.file}.tmp`, JSON.stringify({ caught: Object.fromEntries(this.counts) }));
    renameSync(`${this.file}.tmp`, this.file);
  }

  // Starts a new game. The old list is set aside rather than deleted. Returns
  // whether it worked; if not, nothing has changed.
  startOver() {
    const before = this.read() ?? this.counts;
    try {
      if (before.size) {
        this.counts = before;
        this.save();
        copyFileSync(this.file, this.file.replace(/(\.json)?$/, '.old.json'));
      }
      this.counts = new Map();
      this.save();
      return true;
    } catch {
      this.counts = before;
      return false;
    }
  }

  get numbers() { return [...this.counts.keys()].sort((a, b) => a - b); }

  get missing() { return DINODEX.map((dino) => dino.number).filter((number) => !this.counts.has(number)); }

  get complete() { return this.counts.size === DINODEX.length; }

  get score() { return `${this.counts.size}/${DINODEX.length}`; }
}

export const newGameQuestion = ({ score }) => `Start a new game? You've caught ${score}. (y/n)`;

const LIST_TOP = 3;
const LIST_WIDTH = 20;

function wrap(text, width) {
  const lines = [];
  for (const word of text.split(' ')) {
    if (lines.length && `${lines.at(-1)} ${word}`.length <= width) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  return lines;
}

// The screen that shows them: numbers down the left, the chosen one's drawing,
// name and description on the right. `onNewGame` is called once the player is sure, and says whether
// it worked. `onCongrats` shows the congratulations again, once they're earned.
export class CaughtList {
  constructor(caught, onNewGame = () => true, onCongrats = () => {}) {
    this.caught = caught;
    this.onNewGame = onNewGame;
    this.onCongrats = onCongrats;
    this.asking = false;
    this.failed = false;
    this.missing = false; // showing who is left to catch instead
    this.chosen = 0;
    this.otherChosen = 0; // the place kept in the list not showing
    this.page = 1;
  }

  get numbers() { return this.missing ? this.caught.missing : this.caught.numbers; }

  press(key) {
    if (this.asking) {
      if (key === 'y') this.failed = !this.onNewGame();
      if (['y', 'n', 'c', 'escape'].includes(key)) this.asking = false;
      return;
    }
    this.failed = false;
    if (key === 'n') this.asking = true;
    if (key === 'w' && this.caught.complete) this.onCongrats();
    if (key === 'm') {
      this.missing = !this.missing;
      [this.chosen, this.otherChosen] = [this.otherChosen, this.chosen];
    }
    const step = { up: -1, down: 1, left: -this.page, right: this.page }[key] ?? 0;
    this.chosen = Math.max(0, Math.min(this.numbers.length - 1, this.chosen + step));
  }

  draw(screen) {
    const { width, height } = screen;
    const { counts, score } = this.caught;
    const { numbers, missing } = this;
    const write = (x, y, line, color) => [...line].forEach((char, i) => screen.set(x + i, y, char, color));

    screen.clear();
    if (missing) write(2, 1, `MISSING LIST  ${numbers.length} to go`, RED);
    else write(2, 1, `CAUGHT LIST  ${score}`, YELLOW);
    if (this.caught.complete && !missing) write(24, 1, 'COMPLETE! Congrats, you caught every one!', GREEN);

    const help = this.asking ? ''
      : `${numbers.length ? 'arrows look   ' : ''}m ${missing ? 'caught' : 'missing'}   ${this.caught.complete ? 'w congrats   ' : ''}c back`;
    write(2, height - 1, help, GREY);
    // On the far right, or a row higher if the window is too narrow for both.
    const [notice, color] = this.asking ? [newGameQuestion(this.caught).toLowerCase(), RED]
      : this.failed ? ["sorry, that didn't work. your list is unchanged.", RED]
        : ['press n to start a new game', YELLOW];
    const x = Math.max(0, width - notice.length - 2);
    write(x, x > help.length + 4 ? height - 1 : height - 2, notice, color);

    if (!numbers.length) {
      write(2, LIST_TOP, missing ? "Congrats, you've caught every one!" : 'Nothing caught yet.', WHITE);
      if (!missing) write(2, LIST_TOP + 1, 'Aim with the arrows, throw with space.', WHITE);
      return;
    }

    this.page = Math.max(1, height - LIST_TOP - 3);
    const first = Math.floor(this.chosen / this.page) * this.page;
    numbers.slice(first, first + this.page).forEach((number, row) => {
      const here = first + row === this.chosen;
      const count = counts.get(number) ?? 0;
      const line = `${here ? '>' : ' '} ${byNumber.get(number).label.padEnd(8)}${count > 1 ? `x${count}` : ''}`;
      write(1, LIST_TOP + row, line, here ? WHITE : missing ? RED : GREY);
    });

    // The name above the drawing and the description below, all centred.
    const { sprite, label, lettering, description } = byNumber.get(numbers[this.chosen]);
    const room = width - LIST_WIDTH;
    // Lettering that doesn't fit gives way to the plain number.
    const name = lettering.length && lettering[0].length <= room - 1 ? lettering : [label];
    const words = wrap(description, Math.max(10, Math.min(46, room - 2)));
    const top = LIST_TOP + Math.max(0, Math.floor((this.page - sprite.height - name.length - words.length - 2) / 2));
    const center = (length) => LIST_WIDTH + Math.max(0, Math.floor((room - length) / 2));
    const left = center(sprite.width);
    const spriteTop = top + name.length + 1;
    const column = (lines, y, color) => lines.forEach((line, i) => {
      if (y + i < height - 2) write(center(line.length), y + i, line, color);
    });
    column(name, top, missing ? RED : YELLOW);
    sprite.right[0].forEach((row, y) => row.forEach((cell, x) => {
      if (cell) screen.set(left + x, spriteTop + y, cell.char, sprite.paint[cell.key] ?? sprite.color);
    }));
    column(words, spriteTop + sprite.height + 1, WHITE);
  }
}
