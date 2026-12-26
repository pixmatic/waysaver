// Ported to JavaScript for waysaver from XScreenSaver's halftone.c, whose notice follows.

/* halftone, Copyright (c) 2002 by Peter Jaric <peter@jaric.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or
 * implied warranty.
 *
 * Description:
 * Draws the gravitational force in each point on the screen seen
 * through a halftone dot pattern. The force is calculated from a set
 * of moving mass points. View it from a distance for best effect.
 */

// The gravity of some moving points, printed as a halftone: the stronger it is,
// the larger the dot.

const POINTS = 10;
const SPACING = 20;      // between dots
const DOT = 1.5;         // the largest, in spacings
const COLORS = 200;
const COLOR_TIME = 0.25; // seconds each color lasts

function start({ ctx, width, height, unit, color, background, rand, pick, rgb, palette }) {
    const spacing = SPACING * unit;
    const columns = Math.floor(width / spacing) + 2, rows = Math.floor(height / spacing) + 2;
    const colors = palette(COLORS, color);
    let time = 0;

    // Positions go from 0 to 1; speeds are per second, slower than the original's.
    const speed = () => (0.02 + rand(0.25)) * pick([-1, 1]);
    const points = Array.from({ length: POINTS }, () =>
        ({ x: rand(1), y: rand(1), dx: speed(), dy: speed(), mass: 0.001 + rand(0.019) }));

    function gravity(x, y) {
        let gx = 0, gy = 0;
        for (const p of points) {
            const dx = x - p.x * columns, dy = y - p.y * rows, square = dx * dx + dy * dy;
            if (!square) continue;
            const force = p.mass * columns * rows / (square * Math.sqrt(square));
            gx += dx * force;
            gy += dy * force;
        }
        return Math.min(1, Math.hypot(gx, gy));
    }

    return (seconds) => {
        time += seconds;
        for (const p of points)
            for (const [at, step] of [["x", "dx"], ["y", "dy"]]) {
                p[at] += p[step] * seconds;
                // Back inside, whichever side it left by.
                if (p[at] < 0) p[step] = Math.abs(p[step]);
                if (p[at] > 1) p[step] = -Math.abs(p[step]);
            }

        // Two colors from opposite sides of the palette, one of them darker.
        const now = Math.floor(time / COLOR_TIME);
        const paper = background ? rgb(background) : colors[now % COLORS].map((c) => c * 0.3);
        ctx.fillStyle = `rgb(${paper})`;
        ctx.fillRect(0, 0, width, height);
        ctx.beginPath();
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < columns; x++) {
                const radius = gravity(x, y) * DOT * spacing / 2;
                if (radius < 0.3) continue;
                ctx.moveTo(x * spacing + radius, y * spacing);
                ctx.arc(x * spacing, y * spacing, radius, 0, 2 * Math.PI);
            }
        ctx.fillStyle = `rgb(${colors[(now + COLORS / 2) % COLORS]})`;
        ctx.fill();
    };
}
