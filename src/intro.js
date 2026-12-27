// The opening titles: a red and white ball fills the screen, announces itself,
// then opens to reveal the world inside. The congratulations look the same.
import { GREY, RED, WHITE, YELLOW } from './sprites.js';

const TYPING_SPEED = 16; // characters a second
const OPENING_TAKES = 1.4;

const FONT = {
  P: ['#### ', '#  ##', '#### ', '#    ', '#    '],
  O: [' ### ', '#  ##', '#  ##', '#  ##', ' ### '],
  K: ['#  ##', '# ## ', '###  ', '# ## ', '#  ##'],
  E: ['#####', '##   ', '#### ', '##   ', '#####'],
  A: [' ### ', '#  ##', '#####', '#  ##', '#  ##'],
  S: [' ####', '##   ', ' ### ', '   ##', '#### '],
  C: [' ####', '##   ', '##   ', '##   ', ' ####'],
  I: ['##', '##', '##', '##', '##'],
  N: ['#  ##', '## ##', '#####', '# ###', '#  ##'],
  G: [' ####', '##   ', '## ##', '##  #', ' ####'],
  R: ['#### ', '#  ##', '#### ', '# ## ', '#  ##'],
  T: ['######', '  ##  ', '  ##  ', '  ##  ', '  ##  '],
};

const BUTTON = ['/     \\', '\\     /'];
const TWINKLES = ['*', '+', '.', ' '];
const TWINKLE_COLORS = [196, 208, 226, 118, 51, 213];

const banner = (word) => [0, 1, 2, 3, 4].map((row) => [...word].map((c) => FONT[c][row]).join('  '));

// A line that types itself out, then a big word, then a small line below.
class Titles {
  constructor({ lead, word, footer, footerAfter = 0, twinkles = false }) {
    Object.assign(this, { lead, word, footer, twinkles });
    this.time = 0;
    this.wordAt = lead.length / TYPING_SPEED + 0.5;
    this.footerAt = this.wordAt + footerAfter;
    this.openAt = Infinity;
  }

  get opening() { return this.time >= this.openAt; }

  get done() { return this.time >= this.openAt + OPENING_TAKES; }

  update(dt) {
    this.time += dt;
  }

  // Draws over whatever is already on the screen.
  draw(screen) {
    const { width, height } = screen;
    const middle = Math.floor(height / 2);
    const progress = Math.min(1, Math.max(0, (this.time - this.openAt) / OPENING_TAKES));
    const slide = Math.round(progress ** 2 * (height - middle + 1));

    // Whatever is painted on a half moves with it.
    const put = (x, y, char, color) => screen.set(x, y < middle ? y - slide : y + slide, char, color);
    const write = (line, y, color, shown = line.length) => {
      const x = Math.floor((width - line.length) / 2);
      for (let i = 0; i < shown && i < line.length; i++) {
        put(x + i, y, line[i], color);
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
    if (this.twinkles) this.drawTwinkles(width, height, put);
    const buttonX = Math.floor((width - BUTTON[0].length) / 2);
    BUTTON.forEach((row, i) => [...row].forEach((char, x) => put(buttonX + x, middle - 1 + i, char, WHITE)));

    const big = banner(this.word);
    const fits = width >= big[0].length + 4 && middle >= big.length + 5;
    const name = fits ? big : [this.word];
    const top = Math.max(0, Math.floor((middle - name.length - 2) / 2));
    write(this.lead, top, WHITE, Math.floor(this.time * TYPING_SPEED));
    if (this.time < this.wordAt) return;
    name.forEach((line, i) => write(line, top + 2 + i, YELLOW));

    // The small line goes in the lower half, if there is room for it.
    if (this.time < this.footerAt) return;
    const { footer } = this;
    const footerRow = middle + Math.floor((height - middle) / 2);
    if (width >= footer.length + 4 && footerRow > middle && footerRow < height - 1) write(footer, footerRow, WHITE);
  }
  // Scattered stars that change every so often, clear of the edges and the seam.
  drawTwinkles(width, height, put) {
    const middle = Math.floor(height / 2);
    for (let y = 1; y < height - 1; y++) {
      if (y === middle - 1 || y === middle) continue;
      for (let x = 1; x < width - 1; x++) {
        const seed = (x * 73 + y * 179 + x * y * 31) % 997;
        if (seed % 23) continue;
        const beat = Math.floor(this.time * 3 + seed);
        put(x, y, TWINKLES[beat % TWINKLES.length], TWINKLE_COLORS[seed % TWINKLE_COLORS.length]);
      }
    }
  }
}

export class Intro extends Titles {
  constructor() {
    super({ lead: 'Welcome to', word: 'POKEASCII', footer: 'by Andelin Software' });
    this.openAt = this.wordAt + 1.4;
  }
}

// For catching every last one. Stays up until a key is pressed.
export class Congrats extends Titles {
  constructor(total) {
    super({ lead: `You caught all ${total}!`, word: 'CONGRATS', footer: 'press any key', footerAfter: 2, twinkles: true });
  }

  // Whoever was busy throwing balls shouldn't close it by accident.
  press() {
    if (this.time >= this.footerAt && !this.opening) this.openAt = this.time;
  }
}
