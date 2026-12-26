// Ported to JavaScript for waysaver from XScreenSaver's hextrail.c, whose notice follows.

/* hextrail, Copyright (c) 2022 Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 */

// Trails that grow over a honeycomb, from the middle of the screen, until it is
// full; then they fade and it starts again. The whole thing turns and drifts
// slowly.

const CELL = 62;         // the width of a hexagon
const COLORS = 8;
const RATE = 33;         // the original's steps per second: growth is per step
const THICKNESS = 0.15;
const CORNERS = Array.from({ length: 6 }, (_, i) => [Math.sin(i * Math.PI / 3), -Math.cos(i * Math.PI / 3)]);
// The middle of each side, from the center: the end of each arm.
const SIDES = CORNERS.map(([x, y], i) => [(x + CORNERS[(i + 1) % 6][0]) / 2, (y + CORNERS[(i + 1) % 6][1]) / 2]);

function start({ ctx, width, height, unit, color, background, rand, int, rgb, palette }) {
    const paper = `rgb(${rgb(background || "black")})`;
    const cell = CELL * unit, size = cell / Math.sqrt(3);
    // Enough cells to cover the screen, however it is turned.
    const columns = Math.ceil(Math.hypot(width, height) * 1.15 / cell);
    const rows = Math.ceil(columns * 2 / Math.sqrt(3));
    let colors, cells, growing, first, fade, time = rand(1000);

    function reset() {
        colors = palette(COLORS, color).map((c) => `rgb(${c})`);
        cells = [];
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < columns; x++)
                cells.push({ x: (x - columns / 2 + (y % 2) / 2) * cell, y: (y - rows / 2) * cell * Math.sqrt(3) / 2,
                             arms: Array(6).fill(null), color: int(COLORS), border: 0, borderStep: 0 });
        cells.forEach((c, i) => {
            const x = i % columns, y = Math.floor(i / columns), odd = y % 2;
            c.neighbors = [[odd, -1], [1, 0], [odd, 1], [odd - 1, 1], [-1, 0], [odd - 1, -1]].map(([dx, dy]) => {
                const nx = x + dx, ny = y + dy;
                return nx >= 0 && nx < columns && ny >= 0 && ny < rows ? cells[ny * columns + nx] : null;
            });
        });
        growing = 0;
        first = true;
        fade = 1;
    }

    // Starts arms from a cell towards some of its empty neighbors.
    function branch(c) {
        const target = Math.max(1, int(4));
        let added = 0;
        for (const i of [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5)) {
            const other = c.neighbors[i];
            if (!other || c.arms[i] || other.arms.some(Boolean)) continue;
            const speed = 0.05 * (0.8 + rand(1));
            // An arm goes from the center out, or from the side in.
            c.arms[i] = { out: true, grown: 0, speed };
            other.arms[(i + 3) % 6] = { out: false, grown: 0, speed, waiting: true };
            if (!other.border && !other.borderStep) {
                other.borderStep = 1;
                other.color = int(5) ? c.color : (c.color + 1) % COLORS;
            }
            growing++;
            if (++added >= target) break;
        }
        return added > 0;
    }

    function grow(steps) {
        for (const c of cells) {
            c.arms.forEach((arm, i) => {
                if (!arm || arm.waiting || arm.grown === 1) return;
                arm.grown = Math.min(1, arm.grown + arm.speed * steps);
                if (arm.grown < 1) return;
                if (arm.out) {
                    c.neighbors[i].arms[(i + 3) % 6].waiting = false; // goes on there
                } else {
                    growing--;
                    branch(c);
                }
            });
            // The borders light up when a trail arrives and go out after a while.
            if (c.borderStep) c.border = Math.min(1, Math.max(0, c.border + c.borderStep * 0.05 * steps));
            if (c.borderStep > 0 && c.border === 1) c.borderStep = 0;
            else if (c.borderStep < 0 && c.border === 0) c.borderStep = 0;
            else if (!c.borderStep && c.border && (fade < 1 || rand(1) > 0.98 ** steps)) c.borderStep = -1;
        }
        if (growing) return;
        // Nothing grows: start somewhere else, if there is any room.
        for (let i = 0; i < cells.length / 3 && fade === 1; i++) {
            const c = first ? cells[Math.floor(rows / 2) * columns + Math.floor(columns / 2)] : cells[int(cells.length)];
            first = false;
            if (!c.arms.some(Boolean) && branch(c)) return;
        }
        fade -= 0.01 * steps;
        if (fade <= 0) reset();
    }

    function draw() {
        const trails = colors.map(() => new Path2D()), dots = colors.map(() => new Path2D());
        const thickness = 2 * THICKNESS * size * fade;
        const blends = [];
        for (const c of cells) {
            if (c.border) {
                ctx.beginPath();
                for (const [x, y] of CORNERS) ctx.lineTo(c.x + x * size * 0.85, c.y + y * size * 0.85);
                ctx.closePath();
                ctx.globalAlpha = c.border * fade;
                ctx.strokeStyle = colors[c.color];
                ctx.lineWidth = size * 0.06;
                ctx.stroke();
            }
            let arms = 0;
            c.arms.forEach((arm, i) => {
                if (!arm || arm.waiting) return;
                if (arm.out || arm.grown === 1) arms++;
                const [from, to] = arm.out ? [0, arm.grown] : [1, 1 - arm.grown];
                const dx = SIDES[i][0] * size, dy = SIDES[i][1] * size;
                const other = c.neighbors[i].color;
                let path = trails[c.color];
                if (other !== c.color) { // half of the change happens on each side
                    path = new Path2D();
                    const blend = ctx.createLinearGradient(c.x, c.y, c.x + 2 * dx, c.y + 2 * dy);
                    blend.addColorStop(0, colors[c.color]);
                    blend.addColorStop(1, colors[other]);
                    blends.push([path, blend]);
                }
                path.moveTo(c.x + dx * from, c.y + dy * from);
                path.lineTo(c.x + dx * to, c.y + dy * to);
            });
            if (arms) {
                const radius = thickness * (arms === 1 ? 0.85 : 0.5);
                dots[c.color].moveTo(c.x + radius, c.y);
                dots[c.color].arc(c.x, c.y, radius, 0, 2 * Math.PI);
            }
        }
        ctx.globalAlpha = fade;
        ctx.lineWidth = thickness;
        for (const [path, color] of [...trails.map((path, i) => [path, colors[i]]), ...blends]) {
            ctx.strokeStyle = color;
            ctx.stroke(path);
        }
        dots.forEach((path, i) => {
            ctx.fillStyle = colors[i];
            ctx.fill(path);
        });
        ctx.globalAlpha = 1;
    }

    reset();
    return (seconds) => {
        time += seconds;
        grow(seconds * RATE);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        ctx.translate(width / 2 + 60 * unit * Math.sin(time * 0.11), height / 2 + 60 * unit * Math.sin(time * 0.17));
        ctx.rotate(0.5 * Math.sin(time * 0.05));
        const zoom = 1.12 + 0.1 * Math.sin(time * 0.07);
        ctx.scale(zoom, zoom);
        draw();
    };
}
