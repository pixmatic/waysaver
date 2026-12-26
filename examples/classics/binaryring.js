// Ported to JavaScript for waysaver from XScreenSaver's binaryring.c, whose notice follows.

/*
 * Binary Ring
 * Copyright (c) 2006-2014 Emilio Del Tessandoro <emilio.deltessa@gmail.com>
 *
 *  Directly ported code from complexification.net Binary Ring art
 *  http://www.complexification.net/gallery/machines/binaryRing/appletm/BinaryRing_m.pde
 *
 *  Binary Ring code:
 *  j.tarbell   June, 2004
 *  Albuquerque, New Mexico
 *  complexification.net
 *
 * Directly based the hacks of: 
 * 
 * xscreensaver, Copyright (c) 1997, 1998, 2002 Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 */

// Thousands of particles leave a ring in mirrored pairs, wandering more and
// more, and their faint trails add up. Every few seconds the new ones switch
// between a slowly changing color and the background's, which eats the drawing.

const PARTICLES = 5000;
const MAX_AGE = 400;     // steps
const CURLINESS = 0.5;
const ALPHA = 0.15;

function start({ ctx, width, height, color, background, rand, int, rgb, every, pixels }) {
    const paper = rgb(background || "black");
    const screen = pixels(ctx, paper);
    const radius = Math.min(width, height) / 12;
    const cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    let ink = rgb(color || "white"), painting = true;

    // The color of a new particle: the last one, slightly changed.
    function nextColor() {
        if (!painting) return paper;
        if (!color) ink = ink.map((c) => Math.min(255, Math.max(0, c + int(5) - 2)));
        return ink;
    }

    const particles = Array.from({ length: PARTICLES }, (_, i) => {
        const at = 2 * Math.PI * i / PARTICLES, direction = Math.PI * i / PARTICLES;
        return { x: -radius * Math.sin(at), y: -radius * Math.cos(at),
                 vx: 2 * Math.cos(direction), vy: 2 * Math.sin(direction),
                 age: int(MAX_AGE), color: nextColor() };
    });

    // An antialiased line between two pixels: at each step along its longest
    // axis, two neighbors share the ink.
    function line(x1, y1, x2, y2, ink) {
        if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > width || Math.max(y1, y2) < 0 || Math.min(y1, y2) > height) return;
        const dx = x2 - x1, dy = y2 - y1, steps = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
        const flat = Math.abs(dx) > Math.abs(dy);
        for (let i = 0; i <= steps; i++) {
            const x = x1 + dx * i / steps, y = y1 + dy * i / steps;
            const px = Math.floor(x), py = Math.floor(y), part = flat ? y - py : x - px;
            // Half at the ends, shared with the lines before and after.
            const alpha = i === 0 || i === steps ? ALPHA / 2 : ALPHA;
            screen.blend(px, py, ink, (1 - part) * alpha);
            if (part) screen.blend(flat ? px : px + 1, flat ? py + 1 : py, ink, part * alpha);
        }
    }

    return every(50, () => {
        for (const p of particles) {
            const x = Math.trunc(p.x), y = Math.trunc(p.y);
            p.x += p.vx;
            p.y += p.vy;
            p.vx += (rand(2) - 1) * CURLINESS;
            p.vy += (rand(2) - 1) * CURLINESS;
            const x2 = Math.trunc(p.x), y2 = Math.trunc(p.y);
            line(cx + x, cy + y, cx + x2, cy + y2, p.color);
            line(cx - x, cy + y, cx - x2, cy + y2, p.color);
            if (++p.age > MAX_AGE) {
                const at = rand(2 * Math.PI);
                Object.assign(p, { x: radius * Math.sin(at), y: radius * Math.cos(at),
                                   vx: 0, vy: 0, age: 0, color: nextColor() });
            }
        }
        if (rand(1) < 0.0049) painting = !painting;
        screen.show();
    });
}
// It blends single pixels, so more of them would only make it smaller and slower.
start.resolution = 1080;
