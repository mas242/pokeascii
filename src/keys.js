// Turns raw terminal input into key names: 'up', 'down', 'left', 'right',
// 'escape', or the character itself in lower case.
const ARROWS = { A: 'up', B: 'down', C: 'right', D: 'left' };
const TOKEN = /\x1b\[[\d;]*[ -/]*[@-~]|\x1bO[A-Z]|[\s\S]/g;
const UNFINISHED = /\x1b(\[[\d;]*|O)?$/;
const PATIENCE = 60; // milliseconds

export class Keys {
  constructor(onKey) {
    this.onKey = onKey;
    this.waiting = '';
  }

  feed(input) {
    clearTimeout(this.timer);
    const text = this.waiting + input;
    // An arrow key can arrive in pieces, and starts just like Escape does. Give
    // the rest of it a moment to turn up.
    this.waiting = UNFINISHED.exec(text)?.[0] ?? '';
    const ready = text.slice(0, text.length - this.waiting.length);
    if (this.waiting) this.timer = setTimeout(() => this.giveUp(), PATIENCE);
    for (const token of ready.match(TOKEN) ?? []) {
      if (token === '\x1b') this.onKey('escape');
      else if (token.length === 1) this.onKey(token.toLowerCase());
      else if (ARROWS[token.at(-1)]) this.onKey(ARROWS[token.at(-1)]);
    }
  }

  giveUp() {
    const alone = this.waiting === '\x1b';
    this.waiting = '';
    if (alone) this.onKey('escape');
  }
}
