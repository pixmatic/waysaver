// Ported to JavaScript for waysaver from XScreenSaver's substrate.c, whose notice follows.

/*
 *  Substrate (dragorn@kismetwireless.net)
 *  Directly ported code from complexification.net Substrate art
 *  http://complexification.net/gallery/machines/substrate/applet_s/substrate_s.pde
 *
 *  Substrate code:
 *  j.tarbell   June, 2004
 *  Albuquerque, New Mexico
 *  complexification.net
 *
 *  CHANGES
 *
 *  1.1  dragorn  Jan 04 2005    Fixed some indenting, typo in errors for parsing
 *                                cmdline args
 *  1.1  dagraz   Jan 04 2005    Added option for circular cracks (David Agraz)
 *                               Cleaned up issues with timeouts in start_crack (DA)
 *  1.0  dragorn  Oct 10 2004    First port done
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

// Lines grow like cracks, straight or curved, until they hit another one; then
// two new cracks start from existing ones. Each one lays grains of colored sand
// beside it, up to the next crack.

const CRACKS = 100;      // at most, growing at once
const GRAINS = 64;       // of sand, per crack and step
const CURVED = 0.33;     // how many cracks are curved
const STEP = 0.42;       // pixels per step
const RATE = 110;        // steps per second: twice the original's, for larger screens
const STEPS = 10000;     // then it starts again
const EMPTY = 10001;     // in the grid: no crack here
const DEGREES = Math.PI / 180;

const SAND = `
    #201F21 #262C2E #352626 #372B27 #302C2E #392B2D #323229 #3F3229 #38322E #2E333D
    #333A3D #473329 #40392C #40392E #47402C #47402E #4E402C #4F402E #4E4738 #584037
    #65472D #6D5D3D #745530 #755532 #745D32 #746433 #7C6C36 #523152 #444842 #4C5647
    #655D45 #6D5D44 #6C5D4E #746C43 #7C6C42 #7C6C4B #6B734B #73734B #7B7B4A #6B6C55
    #696D5E #7B6C5D #6B7353 #6A745D #727B52 #7B7B52 #57746E #687466 #9C542B #9D5432
    #9D5B35 #936B36 #AA7330 #C45A27 #D95223 #D85A20 #DB5A23 #E57037 #836C4B #8C6B4B
    #82735C #937352 #817B63 #817B6D #927B63 #D9893B #E49832 #DFA133 #E5A037 #F0AB3B
    #8A8A59 #B29A58 #89826B #9A8262 #888B7C #909A7A #A28262 #A18A69 #A99968 #99A160
    #99A168 #CA8148 #EB8D43 #C29160 #C29168 #D1A977 #C9B97F #F0E27B #9F928B #C0B999
    #E6B88F #C8C187 #E0C886 #F2CC85 #F5DA83 #ECDE9D #F5D294 #F5DA94 #F4E784 #F4E18A
    #F4E193 #E7D8A7 #F1D4A5 #F1DCA5 #F4DBAD #F1DCAE #F4DBB5 #F5DBBD #F4E2AD #F5E9AD
    #F4E3BE #F5EABE #F7F0B6 #D9D1C1 #E0D0C0 #E7D8C0 #F1DDC6 #E8E1C0 #F3EDC7 #F6ECCE
    #F8F2C7 #EFEFD0`.trim().split(/\s+/);

function start({ ctx, width, height, color, background, rand, int, pick, rgb, every, pixels }) {
    const ink = rgb(color || "black"), paper = rgb(background || "white");
    const sand = SAND.map(rgb);
    let screen, grid, cracks, steps, fading;

    function reset() {
        screen = pixels(ctx, paper);
        grid = new Int16Array(width * height).fill(EMPTY); // each crack's angle
        cracks = [];
        steps = fading = 0;
        for (let i = 0; i < 3; i++) addCrack();
    }

    function addCrack() {
        if (cracks.length >= CRACKS) return;
        const crack = { x: int(width), y: int(height), angle: int(360),
                        sand: pick(sand), phase: 0, gain: rand(0.2) - 0.01 };
        cracks.push(crack);
        startCrack(crack);
    }

    // Moves a crack to a random point of an existing one, perpendicular to it.
    function startCrack(crack) {
        let x, y, found = false;
        for (let i = 0; i < 10000 && !found; i++) {
            x = int(width);
            y = int(height);
            found = grid[y * width + x] < EMPTY;
        }
        if (!found) { // hardly any yet: start where it is
            x = Math.min(Math.max(Math.trunc(crack.x), 0), width - 1);
            y = Math.min(Math.max(Math.trunc(crack.y), 0), height - 1);
            grid[y * width + x] = crack.angle;
        }
        const angle = grid[y * width + x] + pick([-1, 1]) * (90 + rand(4.1) - 2);
        crack.curve = 0;
        if (rand(1) < CURVED) {
            const radius = (10 + int((width + height) / 2)) * pick([-1, 1]);
            const arc = STEP / radius;
            crack.curve = arc / DEGREES;
            crack.forward = radius * Math.sin(arc);
            crack.aside = radius * (1 - Math.cos(arc));
            crack.turned = 0;
        }
        crack.x = x + 0.61 * Math.cos(angle * DEGREES);
        crack.y = y + 0.61 * Math.sin(angle * DEGREES);
        crack.angle = angle;
    }

    // Lays sand from the crack to the next one, perpendicular to it.
    function paint(crack) {
        const dx = 0.81 * Math.sin(crack.angle * DEGREES), dy = -0.81 * Math.cos(crack.angle * DEGREES);
        let x = crack.x, y = crack.y, cx, cy;
        do {
            x += dx;
            y += dy;
            cx = Math.trunc(x);
            cy = Math.trunc(y);
        } while (cx >= 0 && cx < width && cy >= 0 && cy < height && grid[cy * width + cx] === EMPTY);

        crack.gain = Math.min(Math.max(crack.gain + rand(0.1) - 0.05, 0), 1);
        const w = crack.gain / (GRAINS - 1);
        for (let i = 0; i < GRAINS; i++) {
            const at = Math.sin(crack.phase + Math.sin(i * w));
            screen.blend(Math.trunc(crack.x + (x - crack.x) * at), Math.trunc(crack.y + (y - crack.y) * at),
                         crack.sand, 0.1 - i / (GRAINS * 10));
        }
    }

    function grow(crack) {
        const angle = crack.angle * DEGREES;
        if (crack.curve) {
            crack.x += crack.forward * Math.cos(angle) + crack.aside * Math.sin(angle);
            crack.y += crack.forward * Math.sin(angle) - crack.aside * Math.cos(angle);
            crack.angle += crack.curve;
            crack.turned += Math.abs(crack.curve);
        } else {
            crack.x += STEP * Math.cos(angle);
            crack.y += STEP * Math.sin(angle);
        }

        // The edge is a little rough.
        const x = Math.trunc(crack.x + rand(0.66) - 0.33), y = Math.trunc(crack.y + rand(0.66) - 0.33);
        let stop = x < 0 || x >= width || y < 0 || y >= height;
        if (stop) {
            // Where to go on from, if startCrack() finds no crack.
            Object.assign(crack, { x: int(width), y: int(height), angle: int(360) });
        } else {
            paint(crack);
            screen.blend(x, y, ink, 1);
            const other = grid[y * width + x];
            if (crack.curve && crack.turned > 360) stop = true; // a full circle
            else if (other === EMPTY || Math.abs(other - crack.angle) < 5) grid[y * width + x] = crack.angle;
            else stop = true; // hit another crack
        }
        if (stop) {
            startCrack(crack);
            addCrack();
        }
    }

    reset();
    return every(RATE, () => {
        if (steps++ < STEPS) {
            for (let i = cracks.length - 1; i >= 0; i--) grow(cracks[i]);
            screen.show();
        } else if (fading++ < 2 * RATE) { // two seconds
            ctx.fillStyle = `rgb(${paper})`;
            ctx.globalAlpha = 0.03;
            ctx.fillRect(0, 0, width, height);
            ctx.globalAlpha = 1;
        } else {
            reset();
        }
    });
}
// It draws single pixels, so more of them would only make it smaller and slower.
start.resolution = 1080;
