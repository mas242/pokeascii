# Pokeascii

A world of wild ASCII critters for your terminal. Like
[asciiquarium](https://robobunny.com/projects/asciiquarium/html/), but with 151 critters to catch.

It opens with a short intro. Press any key to skip it, or run `pokeascii --no-intro` to never see it.

## Install

You need [Node.js](https://nodejs.org) 18 or newer. The package and the command are both called
`pokeascii`. It runs on Windows, macOS and Linux, in any terminal with 256 colours, and has no other
dependencies.

```
npm install -g pokeascii
pokeascii
```

To try it without installing: `npx pokeascii`. To update to the newest version:

```
npm install -g pokeascii@latest
```

On macOS or Linux you can use [Homebrew](https://brew.sh) instead, which installs Node.js for you:

```
brew install mas242/tap/pokeascii
```

To run it from a copy of the code: `npm start`.

## Keys

| Key | |
| --- | --- |
| arrows | move the target |
| `space` | throw a ball at it |
| `c` | open / close the caught list |
| `p` | pause / resume |
| `r` | redraw with a brand new world |
| `q`, `Esc`, `Ctrl+C` | quit |

The target turns red when it is on someone. Everyone can be caught, whatever they are doing, but
the ball doesn't always hold. Your caught list is kept in `.pokeascii.json` in your home folder.

Press `m` on the caught list to see who you are missing, and again to go back. Once you
have caught everyone, `w` shows the congratulations again.

To start a new game, press `n` on the caught list, or run `pokeascii --new-game`. Both ask first.
Your last list is kept as `.pokeascii.old.json`; rename it back to `.pokeascii.json` to return to it.

## What happens

Walkers and floaters roam the plain, swimmers keep to the lake and fliers to the sky. Everyone in
an area gets a turn before anyone repeats. Now and then, one at a time:

- a legendary flies by
- two critters battle
- someone evolves
- a flock, a school or a herd passes through

## Development

`npm test` runs the tests. The critters are all in `src/dinos.txt`, which explains its own format;
edit a drawing there and it is picked up the next time you run. Their names
are drawn in `src/names.txt`, their descriptions are in `src/descriptions.txt`, and the scenery is
in `src/sprites.js`.

## License

[MIT](LICENSE).

## Disclaimer

This is an unofficial, non-commercial fan project. The MIT license covers the code only. Any
characters and trademarks belong to their respective owners, who have not endorsed or sponsored it.
