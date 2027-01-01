# Classics

The drawings of the themes with these names: classic hacks from [XScreenSaver](https://www.jwz.org/xscreensaver/) (version 6.17), ported from C to JavaScript.

```sh
waysaver 300 xspirograph
waysaver 300 substrate --color gold --background "#102030"
```

| Name | What it draws | Original by |
|---|---|---|
| `binaryring` | Thousands of particles leaving a ring, eaten away and drawn again | J. Tarbell, Emilio Del Tessandoro |
| `fiberlamp` | A fiber optic lamp that sways when something knocks it | Tim Auckland |
| `gravitywell` | Stars bending a sheet of space as they cross it | Jamie Zawinski |
| `halftone` | The gravity of moving points, as a halftone print | Peter Jaric |
| `hexadrop` | A grid of hexagons, triangles, squares or octagons that keep dropping out | Jamie Zawinski |
| `hextrail` | Trails growing over a honeycomb | Jamie Zawinski |
| `substrate` | Lines that grow like cracks, with watercolor-like sand between them | J. Tarbell, Mike Kershaw |
| `truchet` | Mazes of arcs or diagonals, made of tiles turned at random | Adrian Likins |
| `unknownpleasures` | The pulses of a pulsar, as on the cover of the Joy Division album | Jamie Zawinski |
| `vermiculate` | Worms that leave trails and chase each other | Tyler Pierce |
| `xspirograph` | Figures of a toy spirograph | Rohit Singh |

Each file starts with the original's copyright and permission notice, which also applies to the port.

## Writing one

Write a file that defines `start(screen)` and show it with the [`canvas`](../themes/canvas) theme: `waysaver 300 canvas ~/mine.js`. `start` gets the canvas and returns a function that draws what happens in some seconds; that one is called for every frame. `start` is called again if the window changes size.

```js
function start({ ctx, width, height, color, rand }) {
    let x = 0;
    return (seconds) => {
        x = (x + 200 * seconds) % width;
        ctx.fillStyle = color || "white";
        ctx.fillRect(x, rand(height), 4, 4);
    };
}
```

- `ctx`, `width`, `height`: the canvas, in pixels. `unit` is 1 on a screen 1080 pixels high, to size things alike on any other.
- `color`, `background`: the options' values, or empty.
- `rand(n)`, `int(n)`, `pick(list)`: a random number up to `n`, a random integer below `n`, a random element.
- `rgb(color)`: a CSS color as `[r, g, b]`.
- `palette(count, color)`: that many colors, each as `[r, g, b]`, in a smooth loop: random ones, or shades of `color`.
- `every(rate, step)`: a frame function that calls `step()` that many times per second.
- `pixels(ctx, background)`: for blending single pixels quickly; see `substrate.js`.
- `start.resolution = 1080`: optional, the most pixels wanted on the short side.
