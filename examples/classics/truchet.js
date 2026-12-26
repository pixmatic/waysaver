// Ported to JavaScript for waysaver from XScreenSaver's truchet.c, whose notice follows.

/* truchet --- curved and straight tilings
 * Copyright (c) 1998 Adrian Likins <adrian@gimp.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 */

// Tiles with two arcs, or two diagonals, turned at random: together they draw
// mazes of curves or angles. Depending on the mode, each pattern replaces the
// last one or covers it, or the screen drifts over a larger one.
//
// The original changes at once, 2.5 times per second; here each pattern fades
// into the next one, more slowly.

const SHOWN = 1.6;       // seconds each pattern lasts
const FADE = 0.7;        // seconds of them it takes to appear
const PATTERNS = 24;     // before changing mode
const DRIFT = 30;        // pixels per second

const DEFAULTS = { curves: true, angles: true, erase: true, layers: 25, scroll: false,
                   minWidth: 40, maxWidth: 150, minLine: 2, maxLine: 25 };
const MODES = [
    {},
    { curves: false },
    { curves: false, erase: false },
    { erase: false, layers: 5 },
    { scroll: true },
    { scroll: true, erase: false },
    { angles: false, minWidth: 36, maxWidth: 36 },
    { curves: false, minWidth: 12, maxWidth: 12 },
    { curves: false, erase: false, minWidth: 36, maxWidth: 36 },
    { erase: false, minWidth: 256, maxWidth: 512, minLine: 96 },
    { angles: false, minWidth: 64, maxWidth: 128, maxLine: 4 },
    { curves: false, minWidth: 64, maxWidth: 128, maxLine: 4 },
];

function start({ ctx, width, height, unit, color, background, rand, int, pick, rgb }) {
    const paper = `rgb(${rgb(background || "black")})`;
    const base = color && rgb(color);
    // In the scrolling modes the pattern is larger than the screen, by this much
    // on each side.
    const margin = Math.ceil(100 * unit);
    let mode, count = 0, layers, time;
    let shown = blank(), next = blank();

    function blank() {
        const layer = new OffscreenCanvas(width + 2 * margin, height + 2 * margin).getContext("2d");
        layer.fillStyle = paper;
        layer.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
        return layer;
    }

    // Draws the next pattern: over a copy of the last one, or over nothing.
    function newPattern() {
        [shown, next] = [next, shown];
        const { width: w, height: h } = next.canvas;
        let erase = false;
        if (count++ % PATTERNS === 0) {
            mode = { ...DEFAULTS, ...pick(MODES) };
            erase = true;
        }
        if (erase || mode.erase || layers >= mode.layers) {
            next.fillRect(0, 0, w, h); // the fill is always the background
            layers = 0;
        } else {
            next.drawImage(shown.canvas, 0, 0);
        }
        layers++;
        time = 0;

        const size = Math.max(int(mode.maxWidth), mode.minWidth);
        const line = Math.min(Math.max(int(mode.maxLine), mode.minLine), size / 5);
        const shade = 0.4 + rand(0.6);
        next.strokeStyle = base ? `rgb(${base.map((c) => c * shade)})` : `rgb(${int(256)}, ${int(256)}, ${int(256)})`;
        next.lineWidth = Math.max(1, line * unit);
        next.lineCap = "round";
        const curves = mode.curves && (!mode.angles || rand(1) < 0.5);
        tiles(curves, size * unit, w, h);
    }

    function tiles(curves, size, w, h) {
        const half = size / 2, quarter = Math.PI / 2;
        next.beginPath();
        for (let y = 0; y < h; y += size)
            for (let x = 0; x < w; x += size) {
                const turned = rand(1) < 0.5;
                if (curves) {
                    // Around two opposite corners.
                    const [left, right, from] = turned ? [x + size, x, quarter] : [x, x + size, 0];
                    next.moveTo(left + half * Math.cos(from), y + half * Math.sin(from));
                    next.arc(left, y, half, from, from + quarter);
                    next.moveTo(right + half * Math.cos(from + Math.PI), y + size + half * Math.sin(from + Math.PI));
                    next.arc(right, y + size, half, from + Math.PI, from + Math.PI + quarter);
                } else {
                    // Between the middles of adjacent sides.
                    const [left, right] = turned ? [x, x + size] : [x + size, x];
                    next.moveTo(x + half, y);
                    next.lineTo(right, y + half);
                    next.moveTo(left, y + half);
                    next.lineTo(x + half, y + size);
                }
            }
        next.stroke();
    }

    // Where the screen is over the pattern: going around a diamond.
    function offset() {
        if (!mode.scroll) return [margin, margin];
        const side = Math.floor(time * DRIFT * unit / margin) % 4, along = time * DRIFT * unit % margin;
        const [x, y] = [[along, along - margin], [margin - along, along],
                        [-along, margin - along], [along - margin, -along]][side];
        return [margin + x, margin + y];
    }

    newPattern();
    let from = offset();
    return (seconds) => {
        time += seconds;
        const [x, y] = offset();
        ctx.drawImage(shown.canvas, -from[0], -from[1]);
        ctx.globalAlpha = Math.min(1, time / FADE);
        ctx.drawImage(next.canvas, -x, -y);
        ctx.globalAlpha = 1;
        // The scrolling ones last until the diamond is complete.
        if (time > (mode.scroll ? 4 * margin / (DRIFT * unit) : SHOWN)) {
            from = [x, y];
            newPattern();
        }
    };
}
