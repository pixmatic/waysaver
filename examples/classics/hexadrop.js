// Ported to JavaScript for waysaver from XScreenSaver's hexadrop.c, whose notice follows.

/* xscreensaver, Copyright (c) 1999-2019 Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 *
 * Draws a grid of hexagons or other shapes and drops them out.
 * Created 8-Jul-2013.
 */

// A grid of hexagons, or triangles, squares or octagons, where each tile
// shrinks away to uncover the next color.

const COLUMNS = 15;
const COLORS = 128;

function start({ ctx, width, height, unit, color, rand, int, pick, rgb }) {
    const sides = pick([3, 3, 3, 4, 6, 6, 6, 6, 8, 8, 8]);
    // All at the same speed, or all in step, or neither.
    const uniform = rand(1) < 0.5, lockstep = !uniform && rand(1) < 0.5;
    const colors = palette();
    const cells = grid();

    // A smooth loop through a few random colors, or shades of the given one.
    function palette() {
        const base = color && rgb(color);
        const hue = rand(360);
        const stops = Array.from({ length: 3 + int(3) }, () => {
            if (base) {
                const shade = 0.25 + rand(0.75);
                return base.map((c) => c * shade);
            }
            return rgb(`hsl(${hue + rand(150)} ${35 + rand(50)}% ${35 + rand(35)}%)`);
        });
        return Array.from({ length: COLORS }, (_, i) => {
            const at = i / COLORS * stops.length, from = stops[Math.floor(at)];
            const to = stops[(Math.floor(at) + 1) % stops.length];
            return `rgb(${from.map((c, k) => Math.round(c + (to[k] - c) * (at % 1)))})`;
        });
    }

    function grid() {
        let size = Math.max(width, height) / COLUMNS;
        let columns = width / size, rows = height / size, radius, turn = Math.PI / sides;
        if (sides === 8) {
            radius = size * 0.75 * 1.02;
            columns *= 1.25;
            rows *= 1.25;
        } else if (sides === 6) {
            radius = size / Math.sqrt(3);
            rows *= 1.2;
        } else if (sides === 4) {
            size /= 2;
            radius = size * Math.SQRT2;
        } else {
            size *= 2;
            radius = size / Math.sqrt(3);
            turn /= 2;
        }
        const list = [];
        for (let y = 0; y < rows + 3; y++)
            for (let x = 0; x < columns + 3; x++) {
                const cell = { sides, radius, turn, x: x * size, y: y * size };
                if (sides === 8) {
                    if (x % 2) Object.assign(cell, { sides: 4, turn: Math.PI / 4, radius: radius * 0.55 });
                    if (y % 2) cell.x -= size;
                } else if (sides === 6) {
                    cell.y *= Math.sqrt(3) / 2;
                    if (y % 2) cell.x -= size / 2;
                } else if (sides === 4) {
                    cell.x *= 2;
                    cell.y *= 2;
                } else {
                    cell.x /= 2;
                    cell.y *= Math.sqrt(3) / 2;
                    if ((x + y) % 2) {
                        cell.turn += Math.PI;
                        cell.y -= radius / 2;
                    }
                }
                cell.radius += unit; // overlap a little: no seams
                cell.speed = 60 * unit * (uniform ? 1 : 0.1 + rand(0.9));
                cell.left = lockstep ? 0 : rand(radius); // what is yet to drop
                cell.under = lockstep ? 0 : int(COLORS);
                cell.over = 0;
                list.push(cell);
            }
        return list;
    }

    function polygon({ x, y, sides, turn }, radius, color) {
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const angle = 2 * Math.PI * i / sides + turn;
            ctx.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
        }
        ctx.fillStyle = colors[color];
        ctx.fill();
    }

    return (seconds) => {
        ctx.fillStyle = colors[cells[0].under]; // for any gap between tiles
        ctx.fillRect(0, 0, width, height);
        for (const cell of cells) {
            polygon(cell, cell.radius, cell.under);
            polygon(cell, cell.left, cell.over);
            cell.left -= cell.speed * seconds;
            if (cell.left < 0) {
                cell.left = cell.radius;
                cell.over = cell.under;
                // The first cell leads: the others take its color in turn.
                cell.under = cell === cells[0] ? int(COLORS) : cells[0].under;
            }
        }
    };
}
