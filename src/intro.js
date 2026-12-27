// The opening titles: a red and white ball fills the screen, announces itself,
// then opens to reveal the world inside.
import { GREY, RED, WHITE, YELLOW } from './sprites.js';

const WELCOME = 'Welcome to the world of...';
const CREDIT = 'by Andelin Software';
const TYPING_SPEED = 16; // characters a second
const NAME_AT = WELCOME.length / TYPING_SPEED + 0.5;
const OPEN_AT = NAME_AT + 1.4;
const DONE_AT = OPEN_AT + 1.4;

const FONT = {
  P: ['#### ', '#  ##', '#### ', '#    ', '#    '],
  O: [' ### ', '#  ##', '#  ##', '#  ##', ' ### '],
  K: ['#  ##', '# ## ', '###  ', '# ## ', '#  ##'],
  E: ['#####', '##   ', '#### ', '##   ', '#####'],
  A: [' ### ', '#  ##', '#####', '#  ##', '#  ##'],
  S: [' ####', '##   ', ' ### ', '   ##', '#### '],
  C: [' ####', '##   ', '##   ', '##   ', ' ####'],
  I: ['##', '##', '##', '##', '##'],
};

const BIG_NAME = [0, 1, 2, 3, 4].map((row) => [...'POKEASCII'].map((c) => FONT[c][row]).join('  '));
const SMALL_NAME = ['POKEASCII'];
const BUTTON = ['/     \\', '\\     /'];

export class Intro {
  constructor() {
    this.time = 0;
  }

  get opening() { return this.time >= OPEN_AT; }

  get done() { return this.time >= DONE_AT; }

  update(dt) {
    this.time += dt;
  }

  // Draws over whatever is already on the screen.
  draw(screen) {
    const { width, height } = screen;
    const middle = Math.floor(height / 2);
    const progress = Math.min(1, Math.max(0, (this.time - OPEN_AT) / (DONE_AT - OPEN_AT)));
    const slide = Math.round(progress ** 2 * (height - middle + 1));

    // Whatever is painted on a half moves with it.
    const put = (x, y, char, color) => screen.set(x, y < middle ? y - slide : y + slide, char, color);
    const write = (line, y, color, shown = line.length) => {
      const x = Math.floor((width - line.length) / 2);
      for (let i = 0; i < shown && i < line.length; i++) {
        if (line[i] !== ' ') put(x + i, y, line[i], color);
      }
    };

    for (let y = 0; y < height; y++) {
      const seam = y === middle - 1 || y === middle;
      const edge = y === 0 || y === height - 1;
      for (let x = 0; x < width; x++) {
        const side = x === 0 || x === width - 1;
        put(x, y, seam || edge ? '=' : side ? '|' : ' ', seam ? GREY : y < middle ? RED : WHITE);
      }
    }
    const buttonX = Math.floor((width - BUTTON[0].length) / 2);
    BUTTON.forEach((row, i) => [...row].forEach((char, x) => put(buttonX + x, middle - 1 + i, char, WHITE)));

    const fits = width >= BIG_NAME[0].length + 4 && middle >= BIG_NAME.length + 5;
    const name = fits ? BIG_NAME : SMALL_NAME;
    const top = Math.max(0, Math.floor((middle - name.length - 2) / 2));
    write(WELCOME, top, WHITE, Math.floor(this.time * TYPING_SPEED));
    if (this.time < NAME_AT) return;
    name.forEach((line, i) => write(line, top + 2 + i, YELLOW));

    // A credit in the lower half, if there is room for it.
    const creditRow = middle + Math.floor((height - middle) / 2);
    if (width >= CREDIT.length + 4 && creditRow > middle && creditRow < height - 1) write(CREDIT, creditRow, WHITE);
  }
}
