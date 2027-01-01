# waysaver

A minimal screensaver for Wayland, written in Rust.

![Some of the themes, one after another: an ocean, 3D pipes, the Matrix, a neon gravity well, a 3D maze and a spinning text](docs/themes.webp)

*Some of the themes: `prococean`, `pipes3d`, `matrix3d`, `neongravity`, `maze3d` and `text3d`. There are [about 60](#themes).*

> **Beta.** waysaver is feature-complete, and its command line and theme convention are not expected to change before 1.0. So far it has been tested on Hyprland and labwc; it should work on any compositor listed under [Requirements](#requirements), but they haven't been tried one by one yet. Reports from Sway, niri, KDE, COSMIC and others are very welcome.

After a period of inactivity it covers the screen with pure black, and removes it as soon as there is activity again. Optionally it can run any program as a theme instead: a video, an animated GIF, a terminal animation, a WebGL page, a GLSL shader...

- **Tiny and idle-friendly**: a single thread blocked in `poll()`, 0% CPU while waiting, ~4 MB of memory. The compositor keeps track of idle time; waysaver just sleeps until it is told.
- **No toolkit, no GPU**: raw Wayland protocols only. The black screen is a single 1x1 pixel stretched by the compositor.
- **Respects inhibitors**: videos in the browser, games, `systemd-inhibit`...
- **Not a screen locker**: there is no password and no authentication. Use a real locker (swaylock, hyprlock...) if you need one.
- **Modular**: every extra lives behind an optional Cargo feature; the default build is the minimal one.

## Requirements

- A Wayland compositor that implements **`wlr-layer-shell`** and **`ext-idle-notify-v1`**: Sway, Hyprland, niri, river, labwc, Wayfire, KDE Plasma 6, COSMIC... (GNOME is not supported, see [below](#gnome)).
- `libdbus-1`, present on any desktop (and its development files to build it).
- Rust stable to build it.

If the compositor lacks a protocol, waysaver exits with an error naming it.

## Building

```sh
make                                  # every feature
make FEATURES="theme multimonitor"    # only some of them
make FEATURES=                        # minimal: black screen only
```

`make` is a thin wrapper around cargo that builds every feature by default. To remember your choice for later builds, put it in a `config.mk` file (not tracked by git), as suckless tools do:

```sh
echo 'FEATURES = theme multimonitor' > config.mk
```

The binary ends up in `target/release/waysaver`; see [Installing](#installing) to install it.

With cargo directly, note that its default is the minimal build:

```sh
cargo build --release                              # minimal: black screen only
cargo build --release --features theme             # with themes
cargo build --release --all-features               # everything
```

| Feature | What it adds |
|---|---|
| *(none)* | Black screen on the current monitor. |
| `multimonitor` | One cover per monitor, following hotplug. |
| `ignore-mouse` | The `--ignore-mouse` option: moving the mouse doesn't wake the screen; keys, buttons, scrolling and touch do. |
| `theme` | Themes: run a program while idle (a video, an animation, a web page...). |

Features are independent and can be combined freely.

## Installing

There are three ways. Don't mix them on the same computer.

### On Arch Linux

The recipe in [`packaging/aur/`](packaging/aur) makes two packages: `waysaver`, the program, and `waysaver-themes`, which brings the libraries that the themes draw with. Without the second one, there is only a black screen.

```sh
cd packaging/aur
makepkg -si
systemctl --user enable --now waysaver
```

### From source, for every user

Build it as yourself (never with `sudo`: cargo and the Rust toolchain are per user), then install it:

```sh
make                          # or: cargo build --release --all-features
sudo make install             # or: sudo scripts/install.sh
```

It is enabled for every user from their next login, as PipeWire is; `systemctl --user start waysaver` starts it right away. The [libraries and programs that the themes need](#installing-the-example-themes) have to be installed apart.

### From source, just for you

The same without `sudo`. Then you enable it:

```sh
make
make install                  # or: scripts/install.sh
systemctl --user enable --now waysaver
```

### Where everything goes

| | Arch package | `sudo make install` | `make install` |
|---|---|---|---|
| Program | `/usr/bin/` | `/usr/local/bin/` | `~/.local/bin/` |
| Service | `/usr/lib/systemd/user/` | `/usr/local/lib/systemd/user/` | `~/.config/systemd/user/` |
| **Themes and sets, for every user** | `/etc/waysaver/` | `/etc/waysaver/` | |
| **Themes and sets, yours** | `~/.config/waysaver/` | `~/.config/waysaver/` | `~/.config/waysaver/` |
| Source of the ones in `/etc` | `/usr/share/waysaver/` | `/usr/local/share/waysaver/` | |
| Your changes to the service | `~/.config/systemd/user/waysaver.service.d/` | the same | the same |
| Enabled | by each user | for every user | by you |
| To uninstall | `sudo pacman -Rs waysaver waysaver-themes` | `sudo make uninstall` | `make uninstall` |

Yours have priority over the ones in `/etc`, and start empty (but with `make install`, which puts all of them there).

- **To change a theme or a set**, copy it from `/etc/waysaver/` to the same folder of `~/.config/waysaver/` and edit it there; or edit it in `/etc`, for everyone.
- **To get rid of a theme**, delete it from `/etc/waysaver/themes/`.
- **Updates** respect both. If there is a new version of one that you edited in `/etc`, it is left next to yours as `.pacnew`.
- **To get one back**, copy it again from its source, which waysaver itself doesn't look into.
- **Uninstalling** keeps what you changed.

### Configuring the service

By default it runs `waysaver --ignore-mouse 120 set`: after 2 minutes, [all the themes](#sets-of-themes), one each minute, until a click, the wheel or a key. Without the themes, a black screen.

To change the idle time, the theme or the [settings for every theme](#settings-for-every-theme), run `systemctl --user edit waysaver` and write, between its two comments, only what you want different:

```ini
[Service]
Environment=WAYSAVER_BRIGHTNESS=100
ExecStart=
ExecStart=/usr/bin/waysaver 600 matrix --color cyan
```

The empty `ExecStart=` clears the original one, which would be added to yours otherwise. Use the path of your program, from the table above. Then:

```sh
systemctl --user restart waysaver
```

It is a **user** service in every case: a screensaver must run inside each user's graphical session, which a system service can't reach. Enabled for everyone, a user opts out with `systemctl --user mask waysaver`, and the administrator disables it with `sudo systemctl --global disable waysaver`.

It starts with `graphical-session.target`, which Sway, Hyprland, niri and KDE usually start. Some sessions don't (XFCE, LXQt, labwc...): install with `INSTALL_FLAGS=--autostart` (`sudo make install INSTALL_FLAGS=--autostart`) to also add an XDG autostart entry that starts the service at login, or skip the service and add `waysaver --ignore-mouse 120 set` to your compositor's autostart.

### Without systemd

On distributions with another init (Gentoo and Alpine with OpenRC, Void with runit, Devuan with sysvinit, Artix...), the script installs the binary and the themes, but no service: those inits run system services, outside the user's graphical session, where a screensaver can't work. Start waysaver from your compositor's autostart instead (with `~/.local/bin` if you installed without `sudo`):

```sh
exec /usr/local/bin/waysaver --ignore-mouse 120 set                  # Sway (and i3-style configs)
exec-once = /usr/local/bin/waysaver --ignore-mouse 120 set           # Hyprland
spawn-sh-at-startup "/usr/local/bin/waysaver --ignore-mouse 120 set" # niri
```

On desktops that read XDG autostart entries (XFCE, LXQt...), install with `--autostart`: without systemd, the entry runs waysaver directly. Everything else works the same; the logind inhibitor source works with elogind too.

### Packaging

`make install` (or `scripts/install.sh`) takes the usual variables:

| Variable | Effect |
|---|---|
| `PREFIX=/usr` | Install for every user under this prefix (default `/usr/local` with sudo). |
| `DESTDIR=pkg` | Write the files under `pkg/` to build a package from. Nothing is enabled and `systemctl` isn't run: enabling it (`systemctl --global enable waysaver`) is up to the package. |
| | With `DESTDIR`, the package also has to keep the copies in `/etc`, by running `$PREFIX/share/waysaver/etc.sh`: `before` and `after` an update, `after` the first install and `remove` before uninstalling. |
| `SYSTEMD=no` | Don't install the systemd user service (by default it is installed when staging with `DESTDIR`, or when systemd is the init). |

```sh
make FEATURES="multimonitor ignore-mouse theme"
make install PREFIX=/usr DESTDIR="$pkgdir"
```

### With cargo only

Without the script, cargo alone installs only the binary:

```sh
cargo install --path . --all-features --root ~/.local     # ~/.local/bin/waysaver
```

## Usage

```sh
waysaver [OPTIONS] <idle-seconds>                   # without the `theme` feature
waysaver [OPTIONS] <idle-seconds> <theme...>        # with it
```

- `<idle-seconds>`: inactivity time before blanking (1 to 4294967).
- `<theme...>` (feature `theme`): what to show while idle. `blank` is the plain black screen; anything else is a program and its arguments: either a theme from your [themes directory](#installing-the-example-themes) or [any command](#running-a-program-directly). Everything after the seconds belongs to the theme, so waysaver's own options go **before** the seconds.

Options (only those compiled in are accepted and shown by `--help`):

| Option | Feature | |
|---|---|---|
| `-h`, `--help` | | Show the help. |
| `-V`, `--version` | | Show the version. |
| `-l`, `--log-level LEVEL` | | What to log, from `0`/`none` to `4`/`debug` (see [Logs](#logs)); default `warning`. |
| `--ignore-mouse` | `ignore-mouse` | Don't wake up on mouse motion. |
| `--backdrop` | `theme` | Black background below the theme while it starts (see [notes](#how-themes-work)). |
| `--max-restarts N` | `theme` | How many times a failing theme is restarted, per monitor and idle period (default 3; see [notes](#how-themes-work)). |

Whatever wakes the screen up (a key, a click) is swallowed: it never reaches the application underneath.

## Themes

A theme is what waysaver shows instead of black. It is just a program: waysaver runs it while the screen is idle and stops it on wake.

### Installing the example themes

This repository ships ready-made themes in [`examples/themes/`](examples/themes). [Installing](#installing) waysaver installs them too; to do it by hand, copy them to your themes directory, `~/.config/waysaver/themes/` (`$XDG_CONFIG_HOME/waysaver/themes/`), and call them by name:

```sh
mkdir -p ~/.config/waysaver/themes
cp examples/themes/* ~/.config/waysaver/themes/
cp -r examples/shaders examples/classics examples/sets ~/.config/waysaver/    # what some of them use

waysaver 300 matrix
```

A bare name is looked up in `~/.config/waysaver/themes/`, then in `/etc/waysaver/themes/`, then in `PATH`.

| Theme | Shows | Options | Needs |
|---|---|---|---|
| `matrix` | The Matrix rain | `--color`, `--background` | VTE¹, cmatrix |
| `matrix-live` | The Matrix rain over the live desktop | `--color` | VTE¹, cmatrix |
| `marquee` | Your text in a big font, bouncing and changing color | `--font`, `--color`, `--background`, `--speed`, `--transparent`, text | VTE¹, figlet |
| `clock` | A big clock, bouncing or still | `--still`, `--color`, `--background`, `--speed` | WebKitGTK¹ |
| `jumpclock` | A big clock jumping to a random spot | `--font`, `--color`, `--background`, seconds | VTE¹, figlet |
| `aquarium` | An ASCII aquarium | `--background` | VTE¹, asciiquarium |
| `pipes` | Pipes crawling across the screen, in 2D | `--count`, `--color`, `--background`, `--speed` | WebKitGTK¹ |
| `bonsai` | A bonsai tree growing, a different one each time | `--message`, `--background`, `--speed` | WebKitGTK¹ |
| `mandelbrot` | A deep zoom into the Mandelbrot set, to a different place each time | `--speed` | WebKitGTK¹ |
| `life` | Conway's Game of Life | `--color`, `--background`, `--trail`, `--speed` | WebKitGTK¹ |
| `text3d` | Your text with depth, spinning in 3D | `--font`, `--color`, `--background`, `--speed`, text | WebKitGTK¹ |
| `maze3d` | A walk through a random 3D maze, sometimes upside down | `--size`, `--speed`, `--color`, `--acid` | WebKitGTK¹ |
| `matrix3d` | The Matrix rain in 3D | `--mode`, `--color`, `--background`, `--speed`, `--density`, `--clock`, `--knock` | WebKitGTK¹ |
| `pipes3d` | 3D pipes growing until they fill the screen, with valves and gauges | `--speed`, `--pipes`, `--size`, `--background` | WebKitGTK¹ |
| `shadertoy` | A shader from shadertoy.com (needs Internet) | shader id | WebKitGTK¹ |
| `shader` | A GLSL shader of yours | `.frag` file, `--speed`, `--scale` | WebKitGTK¹ |
| `canvas` | A drawing of yours in JavaScript ([how](examples/classics/README.md#writing-one)) | `.js` file, `--speed`, `--color`, `--background` | WebKitGTK¹ |
| `video` | Videos, GIFs or images (a slideshow), shuffled | `--image-time`, files or folders | libmpv¹ |
| `set` | Several themes from a list, changing now and then ([see below](#sets-of-themes)) | name of the set or `.toml` file (default: `set`) | python |
| `terminal` | Any terminal program, e.g. `terminal --lines 30 cmatrix -b` | `--background`, `--transparent`, `--lines`, program | VTE¹ |
| `web` | Any web page, e.g. your own HTML5 screensaver | URL or file, options for the page | WebKitGTK¹ |
| `blur` | A blurred, frozen snapshot of the screen² | `--dim`, percentage | grim, WebKitGTK¹ |

And these, which also need WebKitGTK¹:

<details>
<summary><b>28 shaders</b>, with <code>--speed</code> and <code>--scale</code> (<a href="examples/shaders/README.md">credits</a>)</summary>

| Theme | Shows |
|---|---|
| `alienbeacon` | A flight through the canyons of a planet at dusk. |
| `batteredplanet` | The cratered ground of a planet, under its suns and a ringed neighbor. |
| `bestill` | A light over a strange sea, in one of six versions. |
| `darktransit` | A flight among caves of glowing mesh. |
| `downfall` | A column of smoke, in black and white. |
| `driftclouds` | Clouds passing by in a blue sky. |
| `elementalring` | A twisted ring, turning and changing. |
| `fluxcore` | A dive into an endless machine. |
| `gimbalharmonics` | Rings inside rings, each turning its own way. |
| `goldenapollian` | A golden fractal of gears and circles. |
| `hexplasma` | Plasma flowing around a hexagon. |
| `logarithmiccircles` | An endless spiral of black and white circles. |
| `neongravity` | A neon grid sinking into a gravity well. |
| `neontriangulator` | Neon triangles, one inside another. |
| `noxfire` | A tunnel of fire. |
| `plasma` | Soft colors melting into each other, like the demos of the 90s. |
| `prococean` | The waves of an open sea, under the sun. |
| `protophore` | A machine made of spheres that open into more spheres. |
| `rigrekt` | A flooded corridor in the mist. |
| `skyline` | A flight over a city of skyscrapers. Heavy on the GPU. |
| `stardome` | The night sky turning, with its galaxy and its grid. |
| `starnest` | A flight through clouds of stars. |
| `stripeytorus` | Black and white stripes, from inside a torus. |
| `topologica` | Nets of blue light folding over themselves. |
| `trainmandala` | A mandala of colored glass. |
| `trizm` | Blocks of metal and colored light. |
| `truchetzoom` | Ribbons that never end, closer and closer. |
| `universeball` | A glass ball with a universe inside. |

</details>

<details>
<summary><b>11 classics from XScreenSaver</b>, with <code>--speed</code>, <code>--color</code> and <code>--background</code> (<a href="examples/classics/README.md">credits</a>)</summary>

| Theme | Shows |
|---|---|
| `binaryring` | Thousands of particles leaving a ring, eaten away and drawn again. |
| `fiberlamp` | A fiber optic lamp that sways when something knocks it. |
| `gravitywell` | Stars bending a sheet of space as they cross it. |
| `halftone` | The gravity of moving points, as a halftone print. |
| `hexadrop` | A grid of hexagons, triangles, squares or octagons that keep dropping out. |
| `hextrail` | Trails growing over a honeycomb. |
| `substrate` | Lines that grow like cracks, with watercolor-like sand between them. |
| `truchet` | Mazes of arcs or diagonals, made of tiles turned at random. |
| `unknownpleasures` | The pulses of a pulsar, as on the cover of the Joy Division album. |
| `vermiculate` | Worms that leave trails and chase each other. |
| `xspirograph` | Figures of a toy spirograph. |

</details>

¹ Libraries, used from Python through PyGObject. They are drawn as an overlay, like the black screen, with `gtk4-layer-shell`; without it, as a fullscreen window, which some compositors open in another workspace. On Arch: `python-gobject`, `python-cairo`, `gtk4-layer-shell`, and `webkitgtk-6.0`, `vte4` or `mpv`. These themes need the `web`, `terminal`, `shader` and `canvas` ones and the `overlay.py` module, so keep them in the same directory. The web ones but `web` and `shadertoy` are plain HTML and JavaScript, with no libraries and no network access.
² On Wayland only the compositor sees other windows, so a *live* blur is impossible. `blur` takes a snapshot with `grim`, which needs the wlr-screencopy protocol (labwc, Sway, Hyprland, river, niri...; not KDE).

### Customizing a theme

Everything after the theme's name is passed to it, so each theme takes its own options. Its first lines list them, with an example. Colors are names (`red`, `cyan`...) for terminal themes, names or `RRGGBB` for `clock` and `pipes`, `RRGGBB` for backgrounds, and any CSS color in web themes.

```sh
waysaver 300 matrix --color cyan --background 001018
waysaver 300 clock --still --color yellow --background 1a1a2e
waysaver 300 marquee --font slant --color cyan --background 101828 "Back in 5 minutes"
waysaver 300 bonsai --message "Out for lunch"
waysaver 300 life --color ff8800 --background 100800
waysaver 300 text3d --font "DejaVu Serif" --color gold --background "#102030" Hello
waysaver 300 maze3d --size 20 --speed 0.7 --color 30
waysaver 300 matrix3d --color "#3cf" --mode hex --clock
waysaver 300 pipes3d --speed 30 --pipes 20
waysaver 300 prococean --speed 0.5
waysaver 300 xspirograph --color gold --background "#102030"
waysaver 300 video --image-time 30 ~/Pictures/wallpapers ~/Videos/nature
waysaver 300 blur --dim 40 70
```

Mistakes, such as an unknown color, are reported in waysaver's log (see [Logs](#logs)) and that screen stays black.

### Settings for every theme

These environment variables apply to any theme, so they stay when you change it. The [service](#installing) sets them; each theme follows those that make sense for it, and its own options win.

| Variable | Value | In the service | Followed by |
|---|---|---|---|
| `WAYSAVER_RESOLUTION` | The most lines to draw on the short side of the screen; the picture is enlarged from there | `1080` | Web themes, but `life` |
| `WAYSAVER_FPS` | The most frames per second | `30` | Web themes |
| `WAYSAVER_BRIGHTNESS` | 1-100, in percent | `60` | All |
| `WAYSAVER_SPEED` | `0.5` is half, `2` is double | `1` | Those with a `--speed` option |
| `WAYSAVER_TITLE` | A text for the top left corner | | All |
| `WAYSAVER_TITLE_SECONDS` | Seconds until that text goes away; `0`: it stays | | All, 3 if unset |

Unset or empty, there is no limit: the full resolution, 60 frames per second and the theme's own brightness and speed.

```sh
WAYSAVER_FPS=30 WAYSAVER_BRIGHTNESS=50 waysaver 300 prococean
```

### Sets of themes

A set is a file that lists themes, with their options. The `set` theme shows them, at random or in order:

```sh
waysaver 300 set
```

The one that comes with waysaver has every installed theme that needs no more explanations, at random, changing each minute, with its title in a corner. To change it, copy [`set.toml`](examples/sets/set.toml) to `~/.config/waysaver/sets/` and edit it there. With another name, it is one more set:

```toml
# ~/.config/waysaver/sets/night.toml, for `waysaver 300 set night`
order = "random"      # or "sequential"
change = 600          # seconds until the next theme; 0: another one each time the screen is idle
title = true          # show each theme's title
title_seconds = 3     # until it goes away; 0: it stays
all = false           # true: also all the other themes, as they are
themes = [
    "starnest --speed 0.5",
    "clock --color red",
    { theme = "prococean", weight = 3 },    # more likely than the others
]
```

- With `all = true`, `themes` is for what you want different: the options or the weight of some, or others that `all` doesn't include, such as `video ~/Videos`. Without `all`, it is true if there is no list.
- The same theme never comes twice in a row. In order, it goes on where it was the next time the screen is idle; waysaver remembers it in memory, until it is restarted.
- A theme that isn't installed, or that fails, is left out, with a warning in the log. `blank` is one more theme, for a while of black screen; it is also what is shown if there is nothing else.
- With several monitors, each one goes its own way.

### Writing a theme

The example themes are short scripts (shell, and a few in Python): copy one and edit it to make your own. Any executable works, but they follow a convention that makes them self-describing:

```sh
#!/bin/sh
THEME_NAME="Aquarium"
THEME_DESCRIPTION="An ASCII-art aquarium."
THEME_VERSION="1.1"
THEME_REQUIRES="asciiquarium"
THEME_USAGE="aquarium [--background RRGGBB]"

for dep in $THEME_REQUIRES; do
    command -v "$dep" >/dev/null || { echo "$0: $dep is not installed" >&2; exit 1; }
done

# ... read and check the options ...

exec "$(dirname "$(realpath "$0")")/terminal" --lines 40 --background "$background" asciiquarium
```

- **Metadata** goes at the top, one `THEME_*="value"` per line, with **literal values** (no `$HOME`, no `$(...)`), so it can be read without running the theme: `grep -H '^THEME_DESCRIPTION' ~/.config/waysaver/themes/*`.
- `THEME_REQUIRES` lists the programs the theme needs; checking them makes a missing one show up clearly in the logs. Python modules and libraries are checked by the theme itself (see `web` and `terminal`).
- `THEME_ALL="no"` (optional) leaves it out of the sets that show every theme, e.g. because it needs a file.
- `THEME_USAGE` shows its options, which it parses itself from its arguments. Check them **before** starting anything slow, and exit with an error message: it reaches waysaver's log.
- **`exec`** the final program, so it is the process waysaver stops on wake (waysaver stops the whole process group anyway).
- It must show itself **fullscreen** and keep running; one that exits within 2 seconds is considered broken (that monitor goes black). See [how themes work](#how-themes-work).
- Write it in any language: in Python, the same `THEME_*="value"` lines are valid code (see `web`).

Tips learned from the examples:

- **Terminal programs**: `exec` the `terminal` theme with the program (see `aquarium`). It starts it once the terminal has its final size, which some programs (cmatrix) never check again.
- **Over the live desktop**: `terminal --transparent` shows the desktop *live* underneath, with windows still updating (unlike X11 screensavers, which drew over a frozen screenshot). See `matrix-live`.
- **Web pages**: write the page to a file and `exec` the `web` theme with its path and its options as `NAME=VALUE` (see `text3d`).
- **mpv**: pass `--stop-screensaver=no` if you run it directly (the `video` theme doesn't need it). A playing mpv otherwise asks the compositor not to blank, which may wake the screen right away.
- **SDL programs** (pygame, games...): set `SDL_VIDEO_ALLOW_SCREENSAVER=1`, for the same reason.
- **Several monitors** (`multimonitor`): one instance runs per monitor, with its name in `$WAYSAVER_OUTPUT`, e.g. for `mpv --fs-screen-name`.

### Running a program directly

A theme doesn't have to be installed: anything after the seconds can be a command, run as is. Handy to try something out before turning it into a theme:

```sh
waysaver 300 mpv --fs --no-osc --no-audio --loop-playlist=inf --stop-screensaver=no ~/Videos/aquarium.mp4
waysaver 300 foot --fullscreen sh -c 'sleep 0.3; exec cmatrix -b'
```

The command runs directly, without a shell: wrap it in `sh -c '...'` for variables, pipes or several commands.

### Black screen

`blank` is the plain black screen (and the only mode without the `theme` feature):

```sh
waysaver 300                    # build without `theme`
waysaver 300 blank              # build with `theme`
waysaver --ignore-mouse 600 blank
```

### How themes work

- waysaver's own surface stays above everything and turns **transparent** while the theme runs. It still catches the input, hides the cursor and swallows the waking key, and `--ignore-mouse` keeps working. Only input that reaches that surface wakes the screen, because some compositors (Hyprland) count the theme's window opening as activity. If the theme's window opens without fullscreen, which also happens on Hyprland, waysaver requests it.
- The theme must make itself **fullscreen** (or maximized and transparent). It runs directly, without a shell; wrap it in `sh -c '...'` for variables, pipes or several commands.
- With `multimonitor` one instance runs per monitor, with its name in `$WAYSAVER_OUTPUT` (e.g. `HDMI-A-1`).
- On wake, the theme and anything it started get `SIGTERM`. It never outlives waysaver.
- The theme is looked up when waysaver starts: if it can't be found or isn't executable, there is a warning in the log and a black screen takes its place. Restart waysaver after installing it.
- If the theme exits on its own:
  - within 2 seconds, it is considered broken: it isn't restarted and that monitor goes black;
  - cleanly (exit code 0), it is restarted, as often as needed;
  - with an error or a signal, it is restarted up to `--max-restarts` times in a row (default 3) on that monitor; after that the monitor goes black. The count starts over at every idle period.

  When a theme gives up, the warning includes its last error lines, which usually say why.
- Many programs ask not to be interrupted while they run (SDL games, video players...). Requests made **through D-Bus** by the theme itself are recognized and ignored. Requests made **through Wayland** (`zwp_idle_inhibit`, e.g. mpv) can't be told apart, because the compositor handles them: they may wake the screen right away. Disable them in the theme (`mpv --stop-screensaver=no`).
- `--backdrop` puts a black surface below the theme so the desktop isn't visible while it starts. It needs the compositor to stack fullscreen windows above the `top` layer; otherwise the black would hide the theme.

## Inhibitors

waysaver doesn't blank while something asks it not to:

| Source | Who uses it |
|---|---|
| Wayland (`zwp_idle_inhibit`) | Chrome/Chromium, mpv, games, video players. Handled by the compositor. |
| D-Bus `org.freedesktop.ScreenSaver` | Firefox, VLC, SDL applications... waysaver provides this service itself. |
| logind (`systemd-inhibit --what=idle`) | Scripts, and anything you wrap with it (see below). |

An inhibitor appearing while the screen is blank wakes it up.

### Applications that don't inhibit: `systemd-inhibit`

Some programs should keep the screen on but don't ask (many games, especially with a controller, which the compositor doesn't count as activity). Wrap them with `systemd-inhibit`:

```sh
systemd-inhibit --what=idle --who=retroarch --why="playing" retroarch
```

- **Steam**: put this in a game's launch options (right click → Properties):

  ```
  systemd-inhibit --what=idle --who=steam --why=playing %command%
  ```

- **Manual switch**, e.g. for a long presentation:

  ```sh
  systemd-inhibit --what=idle --why="presentation" sleep infinity   # Ctrl+C to end it
  ```

It needs systemd-logind (or elogind). Only `--what=idle` matters to waysaver; `systemd-inhibit`'s default (`idle:sleep:shutdown`) also blocks suspend and shutdown.

## GNOME

**waysaver doesn't work on GNOME, and it won't.** Mutter (GNOME's compositor) deliberately doesn't offer the two protocols it relies on:

- **`wlr-layer-shell`**, which lets a client place a surface above every window. GNOME reserves that for gnome-shell itself; an ordinary window can't guarantee it stays on top, nor that it gets the keyboard.
- **`ext-idle-notify-v1`**, which tells a client when the user is idle.

A GNOME backend could be built from a fullscreen window plus GNOME's D-Bus APIs, but it would be fragile: the panel and notifications could show on top, the waking key would reach other applications, and themes and `--ignore-mouse` wouldn't work reliably. Besides, GNOME already does what waysaver's basic mode does: *Settings → Power → Screen Blank*, which respects inhibitors.

The right way to build a screensaver for GNOME is a **separate project as a GNOME Shell extension**: extensions run inside gnome-shell, the only place with the privileges to draw above everything and handle input properly.

## Logs

waysaver logs to stderr. How much is set with `-l`/`--log-level`, by number or name:

| Level | Shows |
|---|---|
| `0`, `none` | Nothing at all. |
| `1`, `error` | Fatal errors, and themes that can't be started. |
| `2`, `warning` | Also problems that don't stop it: a D-Bus source unavailable, a theme that fails right away (with its last error lines). **The default.** |
| `3`, `info` | Also every change: blanked, restored, inhibited and released (and by whom), monitors, themes started and restarted. |
| `4`, `debug` | Everything it does (protocols bound, idle notifications, overlays, D-Bus calls, signals sent to themes...) plus **each line the theme prints**, on stdout or stderr. |

```sh
waysaver -l info 300 matrix
waysaver --log-level=debug 300 marquee --color pink   # see why a theme fails
```

Below `debug`, a theme's stdout is discarded; its stderr is read only to report why it failed.

Under systemd the messages go to the journal with their priority, so they can be filtered there too:

```sh
journalctl --user -u waysaver -f          # follow
journalctl --user -u waysaver -p warning  # warnings and errors only
```

To also see every Wayland message, run it with `WAYLAND_DEBUG=1`.

## Development

- `scripts/check.sh`: formatting, then clippy (no warnings) and tests for **every combination** of features. Needs [cargo-hack](https://github.com/taiki-e/cargo-hack).
- `scripts/nested.sh`: runs waysaver inside a nested labwc (in a window, with its own D-Bus session), so it can be tested without blanking your real screen. `OUTPUTS=2 FEATURES=multimonitor scripts/nested.sh 5` gives two virtual monitors; inside, F1/F2 add or remove monitors.
- `scripts/invisible.sh`: runs a test script in Hyprland or labwc without any screen, with a virtual keyboard, mouse and monitors, while you go on using yours.
- Each feature lives in its own files, with an empty stub (`*_off.rs`) used when it is disabled; the core code has no `#[cfg]`. See the module documentation in `src/main.rs`.

## License

waysaver, including the example themes and scripts, is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [`LICENSE`](LICENSE).

The shaders in [`examples/shaders/`](examples/shaders/README.md) are the work of their authors and keep their own licenses (CC0, MIT or the author's permission). The [`examples/classics/`](examples/classics/README.md) are ported from XScreenSaver, and each file carries the original's permission notice.
