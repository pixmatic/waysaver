// Ported to JavaScript for waysaver from XScreenSaver's unknownpleasures.c, whose notice follows.

/* unknownpleasures, Copyright © 2013-2025 Jamie Zawinski <jwz@jwz.org>
 *
 * Permission to use, copy, modify, distribute, and sell this software and its
 * documentation for any purpose is hereby granted without fee, provided that
 * the above copyright notice appear in all copies and that both that
 * copyright notice and this permission notice appear in supporting
 * documentation.  No representations are made about the suitability of this
 * software for any purpose.  It is provided "as is" without express or 
 * implied warranty.
 *
 * A very particular waterfall chart.
 *
 * Interestingly, the original image is copyright-free:
 * http://adamcap.com/2011/05/19/history-of-joy-division-unknown-pleasures-album-art/
 * https://blogs.scientificamerican.com/sa-visual/pop-culture-pulsar-origin-story-of-joy-division-s-unknown-pleasures-album-cover-video/
 * https://en.wikipedia.org/wiki/Unknown_Pleasures
 *
 *   "Eighty successive periods of the first pulsar observed, CP1919
 *   (Cambridge pulsar at 19 hours 19 minutes right ascension), are stacked
 *   on top of one another using the average period of 1.33730 seconds in
 *   this computer-generated illustration produced at the Arecibo Radio
 *   Observatory in Puerto Rico. Athough the leading edges of the radio
 *   pulses occur within a few thousandths of a second of the predicted
 *   times, the shape of the pulses is quite irregular. Some of this
 *   irregularity in radio reception is caused by the effects of
 *   transmission through the interstellar medium. The average pulse width
 *   is less than 50 thousandths of a second."
 *
 * TODO:
 *
 * - Take a function generator program as a command line argument:
 *   read lines of N float values from it, interpolate to full width.
 */

// The radio pulses of a pulsar, stacked one above the other, slowly moving
// back: each new one comes in at the front.

const LINES = 80;
const POINTS = 100;      // per line
const PERIOD = 0.6;      // seconds between lines
const EDGE = LINES * 0.05; // lines it takes to rise at the front and sink at the back

// Like cos, but a single bump: flat beyond half a turn.
const bump = (angle) => Math.cos(Math.min(Math.PI, Math.max(-Math.PI, angle)));
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

function start({ ctx, width, height, unit, color, background, rand, rgb, every }) {
    const ink = rgb(color || "white"), paper = `rgb(${rgb(background || "black")})`;
    // The plot is seen from 45 degrees above; the numbers are its projection.
    const size = Math.min(height, width / 0.75);
    const plot = { left: width / 2 - size * 0.323, width: size * 0.646, bottom: height / 2 + size * 0.455,
                   step: size * 0.868 / LINES, peak: size * 0.0595 };
    const signals = Array.from({ length: LINES }, signal); // from back to front
    let time = 0;

    // One line's heights, from 0 to 1: random spikes, higher in the middle,
    // plus static.
    function signal() {
        const spikes = Math.floor(6 + rand(15));
        const points = new Array(POINTS).fill(0);
        for (let i = 0; i < spikes; i++) {
            const at = rand(0.8) - 0.4, height = (0.1 + rand(0.9)) * spikes, narrow = 7 + rand(11);
            points.forEach((_, x) => {
                points[x] += height / 2 * (1 + bump((x / POINTS - 0.5 + at) * 2 * Math.PI * narrow));
            });
        }
        const max = Math.max(spikes, ...points);
        return points.map((p, x) => {
            const r = x / POINTS - 0.5;
            const middle = 0.5 + 0.5 * bump(r * r * Math.PI * 14) * (1 - rand(0.2));
            return Math.min(1, p / max * middle + rand(0.05));
        });
    }

    // It moves so slowly that 30 frames per second look just as smooth.
    return every(30, () => {
        time += 1 / 30 / PERIOD;
        for (; time >= 1; time--) {
            signals.shift();
            signals.push(signal());
        }
        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        ctx.lineWidth = Math.max(1, 2 * unit);
        ctx.lineJoin = "round";
        signals.forEach((points, i) => {
            const front = LINES - 1 - i + time;         // lines from the front
            const rise = Math.min(front, LINES - front) / EDGE;
            const y = plot.bottom - front * plot.step;
            ctx.beginPath();
            points.forEach((p, x) => ctx.lineTo(plot.left + plot.width * x / (POINTS - 1), y - p * plot.peak * ease(rise)));
            ctx.fill(); // hides the lines behind
            ctx.strokeStyle = `rgba(${ink}, ${ease(rise * 1.5)})`;
            ctx.stroke();
        });
    });
}
