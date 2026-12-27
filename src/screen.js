// A character-cell buffer that only sends the terminal what changed.
const BLANK = ' ';

export class Screen {
  constructor(width, height) {
    this.resize(width, height);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.chars = new Array(width * height).fill(BLANK);
    this.colors = new Array(width * height).fill(0);
    this.invalidate();
  }

  // Forget what the terminal is showing, so the next flush repaints everything.
  invalidate() {
    this.shownChars = new Array(this.chars.length).fill(null);
    this.shownColors = new Array(this.chars.length).fill(null);
  }

  clear() {
    this.chars.fill(BLANK);
    this.colors.fill(0);
  }

  set(x, y, char, color) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = y * this.width + x;
    this.chars[i] = char;
    this.colors[i] = char === BLANK ? 0 : color;
  }

  flush() {
    let out = '';
    let color = null;
    for (let y = 0; y < this.height; y++) {
      let cursorX = -1;
      for (let x = 0; x < this.width; x++) {
        const i = y * this.width + x;
        const char = this.chars[i];
        const fg = this.colors[i];
        if (char === this.shownChars[i] && fg === this.shownColors[i]) continue;
        if (cursorX !== x) out += `\x1b[${y + 1};${x + 1}H`;
        if (fg !== color && char !== BLANK) {
          out += `\x1b[38;5;${fg}m`;
          color = fg;
        }
        out += char;
        cursorX = x + 1;
        this.shownChars[i] = char;
        this.shownColors[i] = fg;
      }
    }
    return out;
  }

  toString() {
    const rows = [];
    for (let y = 0; y < this.height; y++) {
      rows.push(this.chars.slice(y * this.width, (y + 1) * this.width).join('').trimEnd());
    }
    return rows.join('\n');
  }
}
