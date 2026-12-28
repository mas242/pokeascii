// The dinodex: reads the drawings in dinos.txt. The format is explained at the top of
// that file, descriptions.txt has their descriptions and names.txt their names. Anything before the first header is ignored.
import { readFileSync } from 'node:fs';
import { sprite } from './sprites.js';

const HEADER = /^#(\d+)\|([^|]*)\|([^|]*)\|(\d+)\|(.*)$/;
export const HABITATS = ['walk', 'fly', 'float', 'swim', 'rare'];

// Each family's first number and how many follow on from one another.
const FAMILIES = [
  [1, 3], [4, 3], [7, 3], [10, 3], [13, 3], [16, 3], [19, 2], [21, 2], [23, 2], [25, 2], [27, 2],
  [29, 3], [32, 3], [35, 2], [37, 2], [39, 2], [41, 2], [43, 3], [46, 2], [48, 2], [50, 2], [52, 2],
  [54, 2], [56, 2], [58, 2], [60, 3], [63, 3], [66, 3], [69, 3], [72, 2], [74, 3], [77, 2], [79, 2],
  [81, 2], [84, 2], [86, 2], [88, 2], [90, 2], [92, 3], [96, 2], [98, 2], [100, 2], [102, 2],
  [104, 2], [109, 2], [111, 2], [116, 2], [118, 2], [120, 2], [129, 2], [138, 2], [140, 2], [147, 3],
];
const EVOLUTIONS = new Map([[133, [134, 135, 136]]]); // this one has a choice
for (const [first, length] of FAMILIES) {
  for (let n = first; n < first + length - 1; n++) EVOLUTIONS.set(n, [n + 1]);
}

// '*=196,==250,()=226' -> { '*': 196, '=': 250, '(': 226, ')': 226 }
function parsePaint(list, where) {
  const paint = {};
  for (const entry of list.split(',')) {
    if (entry === '' || entry === '=') continue;
    const match = /^(.+)=(\d+)$/.exec(entry);
    if (!match) throw new Error(`dinos.txt: bad colour '${entry}' for ${where}`);
    for (const char of match[1]) paint[char] = Number(match[2]);
  }
  return paint;
}

// '25. Some words.' -> 25: 'Some words.'
export function parseDescriptions(source) {
  const lines = source.split(/\r?\n/).map((line) => /^(\d+)\. (.+)$/.exec(line.trim()));
  return new Map(lines.filter(Boolean).map(([, number, words]) => [Number(number), words]));
}

// '#25' and the three rows below it -> 25: the rows, all the same length
export function parseLettering(source) {
  const lines = source.split(/\r?\n/);
  const found = new Map();
  lines.forEach((line, i) => {
    const match = /^#(\d+)$/.exec(line.trim());
    if (!match) return;
    const rows = lines.slice(i + 1, i + 4);
    const width = Math.max(...rows.map((row) => row.length));
    found.set(Number(match[1]), rows.map((row) => row.padEnd(width)));
  });
  return found;
}

export function parseDinodex(source, { descriptions, lettering } = {}) {
  const entries = [];
  for (const line of source.split(/\r?\n/)) {
    const match = HEADER.exec(line);
    if (match) {
      const [, number, name, habitat, color, paint] = match;
      if (!HABITATS.includes(habitat)) throw new Error(`dinos.txt: ${name} lives in unknown place '${habitat}'`);
      entries.push({ number: Number(number), name, habitat, color: Number(color), paint: parsePaint(paint, name), rows: [] });
    } else if (line.trim() !== '') {
      entries.at(-1)?.rows.push(line);
    }
  }
  return entries.map(({ rows, color, paint, ...entry }) => {
    if (!rows.length) throw new Error(`dinos.txt: ${entry.name} has no drawing`);
    // Drop the margin the whole drawing shares, so it sits where we put it.
    const margin = Math.min(...rows.map((row) => row.length - row.trimStart().length));
    return {
      ...entry,
      label: `No. ${entry.number}`, // what players see
      lettering: lettering?.get(entry.number) ?? [], // its name, as art
      description: descriptions?.get(entry.number) ?? '',
      evolvesTo: EVOLUTIONS.get(entry.number) ?? [],
      sprite: sprite(rows.map((row) => row.slice(margin)).join('\n'), { color, paint }),
    };
  });
}

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
export const DINODEX = parseDinodex(read('./dinos.txt'), {
  descriptions: parseDescriptions(read('./descriptions.txt')),
  lettering: parseLettering(read('./names.txt')),
});
export const byNumber = new Map(DINODEX.map((dino) => [dino.number, dino]));
export const living = (...habitats) => DINODEX.filter((dino) => habitats.includes(dino.habitat));
