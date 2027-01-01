# Shaders

The shaders of the themes with these names: 27 published by their authors on [Shadertoy](https://www.shadertoy.com), and `plasma`, which is waysaver's own and has its license. The 27 were taken from [XScreenSaver](https://www.jwz.org/xscreensaver/) 6.15, by Jamie Zawinski, which includes them as scripts. The script around each one was removed, and two functions with no known license were written again for waysaver: the smoothing of edges in `neongravity` and the colors of hot things in `stardome`. Each file starts with its title, author, address and date.

```sh
waysaver 300 prococean
waysaver 300 starnest --speed 0.5
```

To show one of yours, give its file to the [`shader`](../themes/shader) theme: `waysaver 300 shader ~/tunnel.frag`.

Those 27 files keep their own licenses, not waysaver's:

| Name | Original | Author | License |
|---|---|---|---|
| `alienbeacon` | [Alien Beacon](https://www.shadertoy.com/view/ld2SzK) | otaviogood | CC0 1.0 |
| `batteredplanet` | [A battered alien planet](https://www.shadertoy.com/view/wsjBD3) | mrange | CC0 1.0 |
| `bestill` | [Be Still](https://www.shadertoy.com/view/tfXcRn) | Matt Vianueva | MIT |
| `darktransit` | [Dark Transit](https://www.shadertoy.com/view/WcdczB) | Matt Vianueva | MIT |
| `downfall` | [Downfall](https://www.shadertoy.com/view/w3sBWl) | Matt Vianueva | MIT |
| `driftclouds` | [2D Clouds](https://www.shadertoy.com/view/4tdSWr) | drift | Any use, by the author's permission |
| `elementalring` | [Elemental Ring](https://www.shadertoy.com/view/MsVXDt) | otaviogood | CC0 1.0 |
| `fluxcore` | [Flux Core](https://www.shadertoy.com/view/ltlSWf) | otaviogood | CC0 1.0 |
| `gimbalharmonics` | [Gimbal Harmonics](https://www.shadertoy.com/view/llS3zd) | otaviogood | CC0 1.0 |
| `goldenapollian` | [Golden apollian](https://www.shadertoy.com/view/WlcfRS) | mrange | CC0 1.0 |
| `hexplasma` | [Hexagon Plasma](https://www.shadertoy.com/view/3fy3z3) | Nemerix | MIT |
| `logarithmiccircles` | [B/W logarithmic circles II](https://www.shadertoy.com/view/mljcWR) | mrange | CC0 1.0 |
| `neongravity` | [Abstract gravitational well II](https://www.shadertoy.com/view/43G3Wc) | mrange | CC0 1.0 |
| `neontriangulator` | [Neon Triangulator](https://www.shadertoy.com/view/tXGGRD) | mrange | CC0 1.0 |
| `noxfire` | [Nox Fire](https://www.shadertoy.com/view/wfG3Dz) | Matt Vianueva | MIT |
| `prococean` | [Very fast procedural ocean](https://www.shadertoy.com/view/MdXyzX) | afl_ext | MIT |
| `protophore` | [Protophore](https://www.shadertoy.com/view/XljGDz) | otaviogood | CC0 1.0 |
| `rigrekt` | [Rig Rekt](https://www.shadertoy.com/view/3XKfDV) | Matt Vianueva | MIT |
| `skyline` | [Skyline](https://www.shadertoy.com/view/XtsSWs) | otaviogood | CC0 1.0 |
| `stardome` | [Stars and galaxy](https://www.shadertoy.com/view/stBcW1) | mrange | CC0 1.0 |
| `starnest` | [Star Nest](https://www.shadertoy.com/view/XlfGRj) | Kali (Pablo Roman Andrioli) | MIT |
| `stripeytorus` | [Saturday Torus](https://www.shadertoy.com/view/fd33zn) | mrange | CC0 1.0 |
| `topologica` | [Topologica](https://www.shadertoy.com/view/4djXzz) | otaviogood | CC0 1.0 |
| `trainmandala` | [Quick hack on the train](https://www.shadertoy.com/view/mtjyz1) | mrange | CC0 1.0 |
| `trizm` | [Trizm](https://www.shadertoy.com/view/3fcBD8) | Matt Vianueva | MIT |
| `truchetzoom` | [Another truchet experiment](https://www.shadertoy.com/view/4cBcDy) | mrange | CC0 1.0 |
| `universeball` | [Universe Ball 2](https://www.shadertoy.com/view/WcGcWV) | Matt Vianueva | MIT |

`driftclouds` includes its author's permission. CC0 1.0 is a [public domain dedication](https://creativecommons.org/publicdomain/zero/1.0/).

## Functions by others

Some shaders contain functions by other authors, under their own licenses. A comment above each one says whose it is. XScreenSaver's copies had lost those comments; here they were restored, for the shaders by mrange, from the author's [glsl-snippets](https://github.com/mrange/glsl-snippets), and otherwise by comparing the code.

| Author | License | In |
|---|---|---|
| [Inigo Quilez](https://iquilezles.org/articles/) | MIT | `batteredplanet`, `driftclouds`, `elementalring`, `fluxcore`, `gimbalharmonics`, `goldenapollian`, `neongravity`, `neontriangulator`, `protophore`, `skyline`, `stardome`, `stripeytorus`, `trainmandala` |
| [mercury](https://mercury.sexy/hg_sdf/) (hg_sdf) | MIT, of the two offered | `batteredplanet`, `goldenapollian`, `logarithmiccircles`, `neongravity`, `stardome`, `trainmandala` |
| Stephen Hill, in [Baking Lab](https://github.com/TheRealMJP/BakingLab) by MJP and David Neubelt (`aces_tonemap`) | MIT | `prococean` |
| Sam Hocevar (`hsv2rgb`) | [WTFPL](http://www.wtfpl.net/) | `neongravity`, `neontriangulator`, `stardome` |
| [Krzysztof Narkowicz](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/) (`aces_approx`) | CC0 or MIT | `neongravity`, `neontriangulator`, `stardome` |

The ones marked "License: Unknown" are formulas of a line or two in common use, such as the `hash` functions and `tanh_approx`.

## MIT License

For the shaders and functions marked MIT, each one copyright of its author:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## XScreenSaver

> XScreenSaver, Copyright © 2026 Jamie Zawinski <jwz@jwz.org>
>
> Permission to use, copy, modify, distribute, and sell this software and its
> documentation for any purpose is hereby granted without fee, provided that
> the above copyright notice appear in all copies and that both that
> copyright notice and this permission notice appear in supporting
> documentation.  No representations are made about the suitability of this
> software for any purpose.  It is provided "as is" without express or
> implied warranty.
>
