// Turns drawings into sprites, and holds the scenery. The dinos themselves
// are drawn in dinos.txt and loaded by dinodex.js.
//
// In the art:
//   - spaces before the first and after the last character are see-through
//   - spaces inside the outline are solid
//   - '?' is an explicitly see-through cell
//
// `paint` gives characters a fixed 256-colour number. Everything else uses the
// sprite's main colour.

const MIRROR = {
  '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<',
  '[': ']', ']': '[', '{': '}', '}': '{',
};

export const WHITE = 231;
export const YELLOW = 226;
export const ORANGE = 208;
export const RED = 196;
export const GREEN = 40;
export const GREY = 245;

function parse(art) {
  return art.replace(/^\n/, '').replace(/\n[ \t]*$/, '').split('\n');
}

function toCells(rows, width, flip) {
  return rows.map((row) => {
    const text = row.trimEnd();
    const start = text.length - text.trimStart().length;
    const cells = new Array(width).fill(null);
    for (let i = start; i < text.length; i++) {
      if (text[i] === '?') continue;
      const char = text[i];
      cells[flip ? width - 1 - i : i] = { char: flip ? MIRROR[char] ?? char : char, key: char };
    }
    return cells;
  });
}

// `art` is one drawing, or a list of them to animate between.
export function sprite(art, { paint = {}, color } = {}) {
  const frames = (Array.isArray(art) ? art : [art]).map(parse);
  const width = Math.max(...frames.flat().map((row) => row.trimEnd().length));
  return {
    width,
    height: Math.max(...frames.map((f) => f.length)),
    paint,
    color,
    right: frames.map((f) => toCells(f, width, false)),
    left: frames.map((f) => toCells(f, width, true)),
  };
}

// Words, which read the same either way round and may contain a real '?'.
export function text(string, color) {
  const cells = [[[...string].map((char) => ({ char, key: char }))]];
  return { width: string.length, height: 1, paint: {}, color, right: cells, left: cells };
}

export const NOTHING = sprite('');

// ------------------------------------------------------------------- effects

export const BALL = sprite('(o)', { color: WHITE, paint: { '(': RED } });
export const SPARK = sprite(['*', '+', '.'], { color: YELLOW });
export const HIT = sprite([
  '\n >#<',
  '\\ | /\n-=#=-\n/ | \\',
  '.   .\n\n.   .',
], { color: YELLOW });

const BAR = 10;
export function healthBar(health) {
  const full = Math.ceil(Math.max(0, health) * BAR);
  const color = health > 0.5 ? GREEN : health > 0.2 ? YELLOW : RED;
  return { ...text(`[${'='.repeat(full)}${'.'.repeat(BAR - full)}]`, WHITE), paint: { '=': color, '.': GREY } };
}

// ------------------------------------------------------------------- scenery

export const VOLCANO = sprite([String.raw`
           ______
         _/~*~*~*\_
        /  \*~ /~  \
      _/    ~*  *   \_
     /       ~  ~*    \
   _/        *   ~     \_
  /              *       \
_/                        \_
`, String.raw`
           ______
         _/*~*~*~\_
        /  \~* /*  \
      _/    *~  ~   \_
     /       *  *~    \
   _/        ~   *     \_
  /              ~       \
_/                        \_
`], { color: 95, paint: { '~': RED, '*': ORANGE } });
export const CRATER = { x: 11, width: 6 };
export const SMOKE = sprite(['o', 'O', '()', '( )', '. .'], { color: GREY });

export const TALL_GRASS = [3, 5, 7].map((tufts) => sprite([
  `${'\\|/'.repeat(tufts)}\n${'\\|/'.repeat(tufts)}`,
  `${'\\//'.repeat(tufts)}\n${'\\|/'.repeat(tufts)}`,
]));

export const PALM = sprite([String.raw`
  .--._.--.
 / .-.|.-. \
 '/  \|/  \'
      H
      H
     H
     H
`, String.raw`
   .--._.--.
  / .-.|.-. \
  '/  \|/  \'
      H
      H
     H
     H
`], { color: 34, paint: { H: 137 } });

export const CLOUDS = [
  sprite(String.raw`
     .--.
 .--(    ).--.
(___.__)__.___)
`, { color: 252 }),
  sprite(String.raw`
    .-.
 .-(   )-.
(___._____)
`, { color: 250 }),
];
