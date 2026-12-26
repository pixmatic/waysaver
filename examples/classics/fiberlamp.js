// Ported to JavaScript for waysaver from XScreenSaver's fiberlamp.c, whose notice follows.

/*-
 * Copyright (c) 2005 by Tim Auckland <tda10.geo@yahoo.com>
 *
 * Permission to use, copy, modify, and distribute this software and its
 * documentation for any purpose and without fee is hereby granted,
 * provided that the above copyright notice appear in all copies and that
 * both that copyright notice and this permission notice appear in
 * supporting documentation.
 *
 * This file is provided AS IS with no warranties of any kind.  The author
 * shall have no liability with respect to the infringement of copyrights,
 * trade secrets or any patents by this file or any part thereof.  In no
 * event will the author be liable for any lost revenue or profits or
 * other special, indirect and consequential damages.
 *
 * "fiberlamp" shows Fiber Optic Lamp.  Since there is no closed-form
 * solution to the large-amplitude cantilever equation, the flexible
 * fiber is modeled as a set of descrete nodes.
 *
 * Revision History:
 * 13-Jan-2005: Initial development.
 */

// A fiber optic lamp. Each fiber is a chain of short rods that bend under
// their own weight; now and then something knocks the lamp and they sway.

const FIBERS = 500;
const NODES = 20;        // per fiber; the physics is tuned for this many
const SPREAD = 30;       // degrees between the fibers at the base
const DT = 0.5;          // time per step: more is faster but less stable
const RIGIDITY = 0.12;   // less droops
const DAMPING = 0.055;   // less keeps swaying
const KNOCK = 2400;      // steps between knocks (40 seconds)

// The length of each rod: they add up to 1, with short ones at the tips.
const LENGTH = Array.from({ length: NODES }, (_, i) => (i < NODES - 3 ? 1 : 0.25) / (NODES - 2.5));

function start({ ctx, width, height, unit, color, background, rand, rgb, every }) {
    const paper = `rgb(${rgb(background || "black")})`;
    const tint = color && `rgb(${rgb(color)})`;
    const size = Math.min(width / 2, height * 0.95);
    let root = 0, steps = 0, wheel = rand(2 * Math.PI);

    // phi is the angle from the vertical, eta the one around it.
    const fibers = Array.from({ length: FIBERS }, () => {
        const phi = rand(SPREAD) * Math.PI / 180, eta = rand(2 * Math.PI);
        const fiber = Array.from({ length: NODES }, () => ({ phi, eta, dphi: 0, deta: 0, x: 0, y: 0, z: 0 }));
        fiber[0].deta = 0.002 / DT; // the lamp turns slowly
        return fiber;
    });

    function move(fiber) {
        fiber[0].eta += DT * fiber[0].deta;
        fiber[0].x = root;
        // The original does this too, and its constants are tuned with it.
        fiber[NODES - 2].x = 0;
        for (let i = 1; i < NODES; i++) {
            const n = fiber[i], p = fiber[i - 1], length = LENGTH[i];
            const dx = n.x - p.x, dz = n.z - p.z, reach = Math.hypot(dx, dz) / length;
            const drag = DAMPING * length * length * NODES * NODES;
            let load = 0, side = 0; // the weight of the rest of the fiber
            if (reach > 0)
                for (let j = i + 1; j < NODES; j++) {
                    const x = fiber[j].x - n.x, z = fiber[j].z - n.z;
                    load += LENGTH[j] * (dx * x + dz * z) / reach;
                    side += LENGTH[j] * (dx * z - dz * x) / reach;
                }
            n.dphi += DT * (load - (n.phi - p.phi) * RIGIDITY - drag * n.dphi) / length;
            n.phi += DT * n.dphi;
            n.deta += DT * (side - (n.eta - p.eta) * RIGIDITY - drag * n.deta) / length;
            n.eta += DT * n.deta;
            const above = LENGTH[i - 1] * Math.sin(p.phi);
            n.x = p.x + above * Math.cos(p.eta);
            n.y = p.y + LENGTH[i - 1] * Math.cos(p.phi);
            n.z = p.z + above * Math.sin(p.eta);
        }
    }

    function line(fiber, from, to, color, thickness) {
        ctx.beginPath();
        for (let i = from; i <= to; i++) ctx.lineTo(width / 2 + size * fiber[i].x, height - size * fiber[i].y);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1, thickness * unit);
        ctx.stroke();
    }

    return every(60, () => {
        if (steps++ % KNOCK === 0) root = rand(0.25) - 0.125;
        wheel += 0.01;
        fibers.forEach(move);
        fibers.sort((a, b) => a[NODES - 1].z - b[NODES - 1].z); // back to front

        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        for (const fiber of fibers) {
            // The light comes from a color wheel turning under the lamp.
            const angle = Math.atan2(fiber[1].z + 0.02, fiber[1].x - root + 0.025) + wheel;
            const back = fiber[1].z < 0, tip = back ? NODES - 2 : NODES - 3;
            line(fiber, 1, tip, back ? "#404020" : fiber[NODES - 1].z < 0.7 ? "#808070" : "#e0e0c0", 1.2);
            line(fiber, tip, NODES - 1, tint || `hsl(${angle * 180 / Math.PI} 100% 55%)`, 3);
        }
    });
}
