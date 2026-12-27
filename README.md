# Pokeascii

A world of wild ASCII dinos for your terminal. Like
[asciiquarium](https://robobunny.com/projects/asciiquarium/html/), but with 151 dinos.

It opens with a short intro. Press any key to skip it, or run with `--no-intro` to never see it.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer and a terminal with 256 colours. There are no
other dependencies.

```
npm start
npm start -- --no-intro
```

To get a `pokeascii` command that works anywhere, run `npm link` in this folder once.

## Keys

| Key | |
| --- | --- |
| `q`, `Esc`, `Ctrl+C` | quit |
| `p` | pause / resume |
| `r` | redraw with a brand new world |

## What happens

Walkers and floaters roam the plain, swimmers keep to the lake and fliers to the sky. Everyone in
an area gets a turn before anyone repeats. Now and then, one at a time:

- a legendary flies by
- a ball is thrown at someone, and may or may not hold
- two dinos battle
- someone evolves
- a flock, a school or a herd passes through

## Development

`npm test` runs the tests. The dinos are all in `src/dinos.txt`, which explains its own format;
edit a drawing there and it is picked up the next time you run. The scenery is in `src/sprites.js`.

## License

[MIT](LICENSE).
