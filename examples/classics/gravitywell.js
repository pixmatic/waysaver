// Ported to JavaScript for waysaver from XScreenSaver's gravitywell.c, whose notice follows.

/* gravitywell, Copyright (c) 2019 Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 */

// Stars crossing a sheet of space, each one bending it with its mass: the
// deeper, the redder.

const SIZE = 512;        // of the sheet
const LINES = 7;         // between its lines
const COARSE = 16;       // between points of a line, far from the stars
const FINE = 2;          // and near them
const STARS = 15;
const RATE = 33 * 2.5;   // the original's steps per second, times its speed
const FOG = 0.005;
const DEPTH_COLOR = 120; // where the last color is reached
const SHADES = 16, FOGS = 12; // colors and fogs told apart, to draw in few strokes

function start({ ctx, width, height, unit, color, background, rand, rgb }) {
    const paper = `rgb(${rgb(background || "black")})`;
    const shades = Array.from({ length: SHADES }, (_, i) =>
        color ? `rgb(${rgb(color)})` : `hsl(${120 * (1 - i / (SHADES - 1))} 100% 50%)`);
    const focus = height / 2 / Math.tan(20 * Math.PI / 180);
    const pitch = (9 + rand(9)) * Math.PI / 180, yaw = (rand(30) - 15) * Math.PI / 180;
    const [sinP, cosP, sinY, cosY] = [Math.sin(pitch), Math.cos(pitch), Math.sin(yaw), Math.cos(yaw)];

    function newStar(y) {
        const few = () => 2 + rand(3) + rand(3) + rand(3);
        const radius = 2 * few(), mass = radius * 150 * few();
        const reach = Math.sqrt(mass / 0.03); // farther than this it isn't felt
        return { radius, mass, reach, gravity: mass / radius ** 2,
                 steep: Math.max(radius, (mass * 2 / 0.06) ** (1 / 3)), // it bends a lot nearer than this
                 x: SIZE * (0.35 + rand(0.3)), y: y ?? -reach, dx: rand(0.1) - 0.05, dy: 0.1 + rand(0.6) };
    }
    const stars = Array.from({ length: STARS }, () => newStar(rand(SIZE * 1.6) - SIZE * 0.4));

    // How deep the sheet is at a point: as gravity, but flat inside the stars.
    function depth(x, y) {
        let sum = 0;
        for (const s of stars) {
            const square = (x - s.x) ** 2 + (y - s.y) ** 2;
            if (square < s.reach ** 2) sum += square < s.radius ** 2 ? s.gravity : s.mass / square;
        }
        return sum;
    }

    // A point of the sheet on the screen, or null if it's behind the camera.
    function project(x, y, z) {
        const x1 = x - SIZE / 2, z1 = y - SIZE * 0.75, y1 = -(z + 3);
        const x2 = x1 * cosY + z1 * sinY, z2 = z1 * cosY - x1 * sinY;
        const y3 = y1 * cosP - z2 * sinP, z3 = y1 * sinP + z2 * cosP;
        const away = 30 - z3;
        if (away < 10) return null;
        return { x: width / 2 + focus * x2 / away, y: height / 2 - focus * y3 / away, z, away };
    }

    // Segments of the same shade and fog are drawn together.
    let paths;
    function segment(a, b) {
        if (!a || !b) return;
        const shade = Math.sin(Math.min(1, (a.z + b.z) / 2 / DEPTH_COLOR) * Math.PI / 2);
        const fog = Math.exp(-((FOG * (a.away + b.away) / 2) ** 2));
        const level = Math.round(fog * FOGS);
        if (!level) return;
        const key = Math.round(shade * (SHADES - 1)) * (FOGS + 1) + level;
        const path = paths[key] ??= new Path2D();
        path.moveTo(a.x, a.y);
        path.lineTo(b.x, b.y);
    }

    // A line of the sheet; point(i) is its position i along it.
    function line(point, near) {
        let last = null;
        for (let i = 0; i < SIZE - COARSE; i += COARSE) {
            const step = near(i) ? FINE : COARSE;
            for (let j = i; j < i + COARSE; j += step) {
                const [x, y] = point(j), next = project(x, y, depth(x, y));
                segment(last, next);
                last = next;
            }
        }
    }

    return (seconds) => {
        stars.forEach((s, i) => {
            s.x += s.dx * seconds * RATE;
            s.y += s.dy * seconds * RATE;
            if (s.y > SIZE + s.reach || s.x < -s.reach || s.x > SIZE + s.reach) stars[i] = newStar();
        });

        paths = [];
        const close = (s, across, along, at, i) =>
            Math.abs(across - at) < s.steep && along > i - COARSE - s.steep && along < i + 2 * COARSE + s.steep;
        for (let at = 0; at < SIZE - COARSE; at += LINES) {
            line((i) => [i, at], (i) => stars.some((s) => close(s, s.y, s.x, at, i)));
            line((i) => [at, i], (i) => stars.some((s) => close(s, s.x, s.y, at, i)));
        }
        for (const s of stars) { // the bottom of each well
            if (s.y < 0 || s.y > SIZE) continue;
            const bottom = stars.reduce((sum, o) => o === s ? sum : sum + o.mass / ((o.x - s.x) ** 2 + (o.y - s.y) ** 2), s.gravity);
            let last = null;
            for (let i = 0; i <= 32; i++) {
                const angle = i * Math.PI / 16;
                const next = project(s.x + s.radius * Math.cos(angle), s.y + s.radius * Math.sin(angle), bottom);
                segment(last, next);
                last = next;
            }
        }

        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        ctx.lineWidth = Math.max(1, 2.2 * unit);
        ctx.lineCap = "round";
        paths.forEach((path, key) => {
            ctx.strokeStyle = shades[Math.floor(key / (FOGS + 1))];
            ctx.globalAlpha = key % (FOGS + 1) / FOGS;
            ctx.stroke(path);
        });
        ctx.globalAlpha = 1;
    };
}
