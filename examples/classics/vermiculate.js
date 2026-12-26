// Ported to JavaScript for waysaver from XScreenSaver's vermiculate.c, whose notice follows.

/*
 *  @(#) vermiculate.c
 *  @(#) Copyright (C) 2001 Tyler Pierce (tyler@alumni.brown.edu)
 *  The full program, with documentation, is available at:
 *    http://freshmeat.net/projects/fdm
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or
 * implied warranty.
 */

// Worms that crawl leaving a trail, each kind turning in its own way, avoiding
// or chasing the others. In some modes the trails stay until every worm is
// trapped; in others the worms have a length.
//
// The original is a small language to describe the worms, with some examples it
// picks from: here those examples are the MODES. The worms with a length are
// longer here, for larger screens, and a finished drawing stays for a while.

const STEPS_PER_SECOND = 600; // one pixel each
const SECONDS = 35;      // per mode
const LONGEST = 200;     // the most positions a worm remembers
const LONGER = 8;        // times that, if they are its length
const HOLD = 4;          // seconds a finished drawing stays
const SEQUENCE = [6, -6, 6, 6, -6, 6]; // turns of the kind 7

const times = (count, value) => Array(count).fill(value);
const RANDOM = 0;        // as a kind: any of them

// kinds: one per worm. keep: trails stay. chase: who each worm follows (by
// index), "ring" for the next one, "group" for the next one of its kind.
// radius: how much they turn, from 1 to 9; "random" for a different one each.
// Of the rest, a function says which worms have it: little ones are short;
// square ones follow others turning at right angles; bounce is turning aside
// from the others' trails, and selfBounce from one's own; tail is following
// the prey's tail.
const all = () => true;
const MODES = [
    { kinds: [...times(8, 2), 3], keep: true, radius: () => 1, right: true },
    { kinds: [...times(14, 3), 4], chase: { 1: 0, 2: 0, 6: 8, 7: 8 }, radius: (i) => (i === 8 ? 1 : 0) },
    { kinds: times(5, 2), keep: true, slice: 90, chase: { 0: 1 }, radius: (i) => (i === 0 ? 4 : 0) },
    { kinds: times(35, RANDOM), keep: true },
    { kinds: [6, ...times(15, RANDOM)], chase: "ring", free: 0, little: (i) => i > 0, square: all },
    { kinds: [1, ...times(60, RANDOM)], chase: "ring", free: 0, little: (i) => i > 0 },
    { kinds: times(24, 3), keep: true, chase: "ring", radius: "random", bounce: all },
    { kinds: times(58, 1), keep: true, chase: "ring", radius: () => 1, bounce: all, selfBounce: all, square: all },
    { kinds: [1, 2, 3, 4, 5].flatMap((kind) => times(6, kind)), chase: "group", radius: "random", bounce: all, tail: all },
    { kinds: [1, 2, 3, 4, 5].flatMap((kind) => times(6, kind)), chase: "group", radius: "random", bounce: all, tail: all,
      little: (i) => i >= 6, selfBounce: (i) => i >= 6, square: (i) => i < 6 },
];

function start({ ctx, width, height, color, background, rand, int, pick, rgb, every, pixels }) {
    const paper = rgb(background || "black"), base = color && rgb(color);
    const sin = [], cos = [], tan = [];
    for (let d = 0; d < 360; d++) {
        const angle = d * Math.PI / 180;
        sin[d] = Math.sin(angle);
        cos[d] = Math.cos(angle);
        tan[d] = Math.tan((d % 90 ? d : d + 1) * Math.PI / 180);
    }
    const sign = () => pick([-1, 1]);
    let mode, screen, owner, worms, steps, ending = 0;

    function randomColor() {
        const shade = 0.35 + rand(0.65);
        return base ? base.map((c) => c * shade) : rgb(`hsl(${rand(360)} ${50 + rand(50)}% ${40 + rand(35)}%)`);
    }

    function newMode() {
        mode = pick(MODES);
        steps = 0;
        newWorms();
    }

    function newWorms() {
        screen = pixels(ctx, paper);
        // Who is at each pixel: 0 is nobody, i + 1 a worm, -1 an old trail.
        owner = new Int16Array(width * height);
        const has = (what, i) => Boolean(mode[what] && mode[what](i));
        worms = mode.kinds.map((kind, i) => {
            const little = has("little", i);
            const radius = mode.radius === "random" ? 1 + int(7) : mode.radius && mode.radius(i);
            return {
                kind: kind || 1 + int(7), id: i + 1, color: randomColor(), trail: randomColor(),
                x: int(width), y: int(height), angle: int(360),
                turn: radius || ((i + 1) % 2 ? 1 : -1) * (i % 7 + 1),
                wobble: 2 + int(4), count: 2, spiral: 5, spiralStep: sign(), at: 0,
                xs: [], ys: [], next: 0, length: (little ? 5 + int(10) : 30 + int(LONGEST - 30)) * (mode.keep ? 1 : LONGER),
                square: has("square", i), bounce: has("bounce", i), selfBounce: has("selfBounce", i),
                tail: has("tail", i), stuck: false,
            };
        });
        worms.forEach((worm, i) => {
            if (mode.chase === "ring") {
                if (i !== mode.free) worm.prey = worms[(i + 1) % worms.length];
            } else if (mode.chase === "group") {
                const group = worms.filter((w) => w.kind === worm.kind);
                worm.prey = group[(group.indexOf(worm) + 1) % group.length];
            } else if (mode.chase && i in mode.chase) {
                worm.prey = worms[mode.chase[i]];
            }
        });
    }

    // How each kind turns when it isn't chasing anyone.
    function wander(w) {
        switch (w.kind) {
            case 1: // at random
                w.angle += int(2 * w.wobble + 1) - w.wobble;
                break;
            case 2: // straight, with a sharp turn from time to time
                if (mode.right && w.angle % 90) w.angle = 90 * int(4);
                if (int(100) === 0) w.angle += sign() * (mode.right || mode.slice ? 90 : 120);
                break;
            case 3: // in circles
                w.angle += w.turn;
                break;
            case 4: // in spirals
                if (Math.abs(w.spiral) > 11) w.spiral = 5;
                else w.angle += w.spiral;
                if (int(15 - Math.abs(w.spiral)) === 0) {
                    w.spiral += w.spiralStep;
                    if (Math.abs(w.spiral) > 10) w.spiralStep *= -1;
                }
                break;
            case 5: // in waves
                w.count = Math.abs(w.count) - 1;
                if (w.count === 0) {
                    w.count = 30 + int(10);
                    w.turn *= -1;
                }
                w.angle += w.turn;
                break;
            case 6: // straight and in arcs, in turns
                if (Math.abs(w.count) === 1) w.count *= -(int(Math.floor(180 / Math.abs(w.turn))) + 5);
                else if (w.count === 0) w.count = 2;
                else if (w.count > 0) {
                    w.count--;
                    w.angle += w.turn;
                } else w.count++;
                break;
            case 7: // repeating a sequence
                if (++w.count > 15) {
                    w.count = 1;
                    w.at = (w.at + 1) % SEQUENCE.length;
                }
                w.angle += SEQUENCE[w.at];
                break;
        }
    }

    function chase(w) {
        const { prey } = w, turn = Math.abs(w.turn);
        const tail = w.tail && prey.xs.length;
        const dx = (tail ? prey.xs[prey.next % prey.xs.length] : prey.x) - w.x;
        const dy = (tail ? prey.ys[prey.next % prey.ys.length] : prey.y) - w.y;
        let wanted;
        if (w.square) wanted = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 180) : (dy > 0 ? 90 : 270);
        else wanted = dx > 0 ? (dy > 0 ? 45 : 315) : (dy > 0 ? 135 : 225);
        if (w.square || Math.floor(wanted / 90) !== Math.floor(w.angle / 90)) {
            if (!w.square) wanted = (Math.trunc(Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360;
            const left = wanted - w.angle;
            if (Math.abs(left) <= turn) w.angle = wanted;
            else w.angle += (left > 0) === (Math.abs(left) > 180) ? -turn : turn; // the short way
        } else {
            w.angle += tan[w.angle] > dy / dx ? -turn : turn;
        }
    }

    const wrap = (value, size) => value >= size ? value - size : value < 0 ? value + size : value;

    function paint(x, y, id, color) {
        owner[y * width + x] = id;
        screen.blend(x, y, color, 1);
    }

    // Moves a worm one pixel, unless it's trapped.
    function crawl(w) {
        if (w.stuck) return;
        if (w.prey) chase(w);
        else wander(w);
        w.angle = (w.angle % 360 + 360) % 360;

        const x = Math.min(wrap(w.x + cos[w.angle], width), width - 1e-9);
        const y = Math.min(wrap(w.y + sin[w.angle], height), height - 1e-9);
        const there = owner[Math.floor(y) * width + Math.floor(x)];
        if (there && (there === w.id ? w.selfBounce : true)) {
            // Taken: stay, and turn for the next time.
            w.angle += there === w.id || w.bounce ? 90 * sign() : 180;
            w.angle = (w.angle + 360) % 360;
        } else {
            w.x = x;
            w.y = y;
        }

        const px = Math.floor(w.x), py = Math.floor(w.y);
        paint(px, py, w.id, w.color);
        const full = w.xs.length === w.length;
        if (full) {
            if (mode.keep) paint(w.xs[w.next], w.ys[w.next], -1, w.trail);
            else paint(w.xs[w.next], w.ys[w.next], 0, paper);
        }
        w.xs[w.next] = px;
        w.ys[w.next] = py;
        w.next = (w.next + 1) % w.length;
        if (full && mode.keep) w.stuck = w.xs.every((x) => x === px) && w.ys.every((y) => y === py);
    }

    newMode();
    return every(60, () => {
        if (ending) {
            if (--ending === 0) return steps > SECONDS * 60 ? newMode() : newWorms();
            if (ending > 60) return;
            ctx.fillStyle = `rgb(${paper})`;
            ctx.globalAlpha = 0.08;
            ctx.fillRect(0, 0, width, height);
            ctx.globalAlpha = 1;
            return;
        }
        for (let i = 0; i < STEPS_PER_SECOND / 60; i++) worms.forEach(crawl);
        screen.show();
        if (++steps > SECONDS * 60 || worms.every((w) => w.stuck)) ending = (HOLD + 1) * 60;
    });
}
// One-pixel worms: at more than this they would be too thin to see.
start.resolution = 720;
