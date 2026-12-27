// Everyone caught so far, kept in a small file so it lasts between runs.
import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { byNumber, DINODEX } from './dinodex.js';
import { GREY, RED, WHITE, YELLOW } from './sprites.js';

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

  add(dino) {
    // Another window may have caught something since we last looked.
    this.counts = this.read() ?? this.counts;
    this.counts.set(dino.number, (this.counts.get(dino.number) ?? 0) + 1);
    try {
      this.save();
    } catch {
      // Nowhere to save: the list still works until we quit.
    }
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

  get score() { return `${this.counts.size}/${DINODEX.length}`; }
}

export const newGameQuestion = ({ score }) => `Start a new game? You've caught ${score}. (y/n)`;

const LIST_TOP = 3;
const LIST_WIDTH = 20;

// The screen that shows them: numbers down the left, the chosen one's drawing
// on the right. `onNewGame` is called once the player is sure, and says whether
// it worked.
export class CaughtList {
  constructor(caught, onNewGame = () => true) {
    this.caught = caught;
    this.onNewGame = onNewGame;
    this.asking = false;
    this.failed = false;
    this.chosen = 0;
    this.page = 1;
  }

  press(key) {
    if (this.asking) {
      if (key === 'y') this.failed = !this.onNewGame();
      if (['y', 'n', 'c', 'escape'].includes(key)) this.asking = false;
      return;
    }
    this.failed = false;
    if (key === 'n') this.asking = true;
    const step = { up: -1, down: 1, left: -this.page, right: this.page }[key] ?? 0;
    this.chosen = Math.max(0, Math.min(this.caught.numbers.length - 1, this.chosen + step));
  }

  draw(screen) {
    const { width, height } = screen;
    const { numbers, counts, score } = this.caught;
    const write = (x, y, line, color) => [...line].forEach((char, i) => screen.set(x + i, y, char, color));

    screen.clear();
    write(2, 1, `CAUGHT LIST  ${score}`, YELLOW);
    const help = numbers.length ? 'arrows look   c back' : 'c back';
    write(2, height - 1, help, GREY);
    // On the far right, or a row higher if the window is too narrow for both.
    const [notice, color] = this.asking ? [newGameQuestion(this.caught), RED]
      : this.failed ? ["Sorry, that didn't work. Your list is unchanged.", RED]
        : ['Press N to start a new game', YELLOW];
    const x = Math.max(0, width - notice.length - 2);
    write(x, x > help.length + 4 ? height - 1 : height - 2, notice, color);
    if (!numbers.length) {
      write(2, LIST_TOP, 'Nothing caught yet.', WHITE);
      write(2, LIST_TOP + 1, 'Aim with the arrows, throw with space.', WHITE);
      return;
    }

    this.page = Math.max(1, height - LIST_TOP - 3);
    const first = Math.floor(this.chosen / this.page) * this.page;
    numbers.slice(first, first + this.page).forEach((number, row) => {
      const here = first + row === this.chosen;
      const count = counts.get(number);
      const line = `${here ? '>' : ' '} ${byNumber.get(number).label.padEnd(8)}${count > 1 ? `x${count}` : ''}`;
      write(1, LIST_TOP + row, line, here ? WHITE : GREY);
    });

    const { sprite, label } = byNumber.get(numbers[this.chosen]);
    const left = LIST_WIDTH + Math.max(0, Math.floor((width - LIST_WIDTH - sprite.width) / 2));
    const top = LIST_TOP + Math.max(0, Math.floor((this.page - sprite.height - 2) / 2));
    sprite.right[0].forEach((row, y) => row.forEach((cell, x) => {
      if (cell) screen.set(left + x, top + y, cell.char, sprite.paint[cell.key] ?? sprite.color);
    }));
    write(left + Math.floor((sprite.width - label.length) / 2), top + sprite.height + 1, label, WHITE);
  }
}
