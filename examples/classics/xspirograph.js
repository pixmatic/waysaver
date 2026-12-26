// Ported to JavaScript for waysaver from XScreenSaver's xspirograph.c, whose notice follows.

/* The Spiral Generator, Copyright (c) 2000 
 * by Rohit Singh <rohit_singh@hotmail.com>
 * 
 * Contains code from / To be used with:
 * xscreensaver, Copyright (c) 1992, 1995, 1996, 1997
 * Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notices appear in all copies and that both that
 * copyright notices and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 *
 * Modified (Dec 2001) by Matthew Strait <straitm@mathcs.carleton.edu>
 * Added -subdelay and -alwaysfinish
 * Prevented redrawing over existing lines
 */

// Draws with a toy spirograph: a pen in a disk that rolls inside a ring, then
// outside it, with two sets of disks per drawing.
//
// The original draws each figure in under a second; here it takes about four.

const LAYERS = 4;        // two disks, each inside and outside
const TURNS = 36000;     // degrees of a figure, unless it closes before
const DEGREES = Math.PI / 180;

function start({ ctx, width, height, unit, color, background, rand, pick, rgb }) {
    const paper = `rgb(${rgb(background || "black")})`;
    const base = color && rgb(color);
    const ring = Math.min(width, height) / 2;
    let layer = 0, disk, pen, theta, wait = 0;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = Math.max(1, unit);

    function newLayer() {
        if (layer % 2 === 0) {
            disk = ring / ((1 + rand(3)) * pick([-1, 1])) + 5 * unit;
            pen = (100 + rand(200)) * 1.35 * unit;
        } else {
            disk = -disk;
        }
        theta = 1;
        const shade = 0.5 + rand(0.5);
        ctx.strokeStyle = base ? `rgb(${base.map((c) => c * shade)})`
            : `hsl(${rand(360)} ${rand(100)}% ${35 + rand(40)}%)`;
        layer++;
    }

    // The small error in the angle, deliberate in the original, is what keeps
    // the figures from being perfect.
    function point(theta) {
        const a = theta * DEGREES, b = (ring * theta - 1) / disk * DEGREES;
        return [width / 2 + (ring - disk) * Math.cos(a) + pen * Math.cos(b),
                height / 2 + (ring - disk) * Math.sin(a) + pen * Math.sin(b)];
    }

    newLayer();
    return (seconds) => {
        if (wait > 0) { // finished: hold it, then fade out
            wait -= seconds;
            if (wait < 2) {
                ctx.globalAlpha = wait > 0 ? 0.06 : 1;
                ctx.fillRect(0, 0, width, height);
                ctx.globalAlpha = 1;
            }
            if (wait <= 0) {
                layer = 0;
                newLayer();
            }
            return;
        }
        const until = Math.min(TURNS, theta + Math.ceil(seconds * 9000));
        const [firstX, firstY] = point(1);
        ctx.beginPath();
        ctx.moveTo(...point(theta));
        let closed = false;
        while (theta < until && !closed) {
            const [x, y] = point(++theta);
            ctx.lineTo(x, y);
            closed = Math.hypot(x - firstX, y - firstY) < 1e-4;
        }
        ctx.stroke();
        if (closed || theta >= TURNS) {
            if (layer < LAYERS) newLayer();
            else wait = 7;
        }
    };
}
