#!/usr/bin/env bash
# Runs a test script in a compositor that nobody sees: nothing shows on the
# real screen, and the real keyboard and mouse don't reach it, so you can keep
# using the computer meanwhile.
#
# Usage: [COMPOSITOR=hyprland|labwc] scripts/invisible.sh SCRIPT [ARG...]
#
# SCRIPT is run by bash in the repository's directory, with its own session
# bus, and with these at hand:
#   wtype            types, e.g. `wtype -k space` (the program of that name)
#   mouse move X Y   moves the virtual mouse, relative to where it is
#   mouse click      presses and releases its left button
#   mouse scroll     turns its wheel one notch
#   monitor add M    plugs in another monitor, named M (only in Hyprland)
#   monitor remove M unplugs it
#   grim FILE.png    takes a screenshot
#
# Example, with this in test.sh:
#   target/release/waysaver -l info 1 examples/themes/maze3d & sleep 4
#   grim shot.png; mouse move 20 5; sleep 1; kill $!
#
# Hyprland (the default) runs inside a labwc with no screen, because it has no
# such mode itself. Needs labwc, wtype, grim, dbus-run-session and, unless
# COMPOSITOR=labwc, Hyprland. The first run builds the mouse (scripts/vpointer).
set -eu

self=$(realpath "$0")
here=${self%/*}
compositor=${COMPOSITOR:-hyprland}

# The devices and helpers, then the test script. Runs inside the compositor.
run_test() {
    # Without any, the compositor would tell there is no keyboard or mouse.
    wtype -s 2000000 & local keyboard=$!
    mkfifo "$INVISIBLE_DIR/mouse"
    "$here/vpointer/target/release/vpointer" < "$INVISIBLE_DIR/mouse" &
    exec 9> "$INVISIBLE_DIR/mouse"
    mouse() { echo "$*" >&9; }
    monitor() {
        case $1 in
            add) hyprctl output create headless "$2" ;;
            remove) hyprctl output remove "$2" ;;
        esac > /dev/null
    }
    export -f mouse monitor
    mouse move 1 1
    sleep 0.3
    # Only the script's own output is kept (as 8): the services that the session
    # bus starts are noisy.
    dbus-run-session -- bash -c 'exec >&8 2>&1 8>&-; exec bash "$@"' bash "$@" \
        8>&1 > "$INVISIBLE_DIR/bus.log" 2>&1 || echo "invisible.sh: the script failed ($?)"
    exec 9>&-
    kill "$keyboard"
}

# Hyprland inside the invisible labwc, and the test inside Hyprland.
run_hyprland() {
    local display= instance=
    cat > "$INVISIBLE_DIR/hyprland.lua" <<'EOF'
hl.monitor({ output = "", mode = "1280x720@60", position = "auto", scale = 1 })
hl.config({ misc = { disable_hyprland_logo = true }, animations = { enabled = false } })
EOF
    # HYPRLAND_NO_SD_VARS: it must not replace the real session's variables.
    env -u HYPRLAND_INSTANCE_SIGNATURE HYPRLAND_NO_SD_VARS=1 \
        Hyprland -c "$INVISIBLE_DIR/hyprland.lua" > "$INVISIBLE_DIR/hyprland.log" 2>&1 &
    for _ in {1..50}; do
        # Only labwc and this Hyprland have sockets here: see XDG_RUNTIME_DIR below.
        display=$(ls "$XDG_RUNTIME_DIR" | grep -xE 'wayland-[0-9]+' | grep -vxF "$WAYLAND_DISPLAY" || true)
        instance=$(ls "$XDG_RUNTIME_DIR/hypr" 2>/dev/null || true)
        [[ -n $display && -n $instance ]] && break
        sleep 0.1
    done
    if [[ -z $display || -z $instance ]]; then
        echo "invisible.sh: Hyprland didn't start:"
        tail -n 20 "$INVISIBLE_DIR/hyprland.log"
        return
    fi
    sleep 1
    export WAYLAND_DISPLAY=$display HYPRLAND_INSTANCE_SIGNATURE=$instance
    run_test "$@"
    hyprctl dispatch 'hl.dsp.exit()' > /dev/null || true
}

# Started again by labwc, below.
if [[ -n ${INVISIBLE_DIR:-} ]]; then
    cd "$here/.."
    # Not through labwc's own output, which is full of messages.
    exec > "$INVISIBLE_DIR/output" 2>&1
    if [[ $compositor == labwc ]]; then run_test "$@"; else run_hyprland "$@"; fi
    kill "$LABWC_PID"
    exit
fi

(($#)) || { echo "usage: [COMPOSITOR=hyprland|labwc] $0 SCRIPT [ARG...]" >&2; exit 2; }
case $compositor in
    hyprland) needs="labwc wtype grim dbus-run-session Hyprland" ;;
    labwc) needs="labwc wtype grim dbus-run-session" ;;
    *) echo "$0: COMPOSITOR must be hyprland or labwc" >&2; exit 2 ;;
esac
for program in $needs; do
    command -v "$program" > /dev/null || { echo "$0: $program is not installed" >&2; exit 1; }
done
cargo build --quiet --release --manifest-path "$here/vpointer/Cargo.toml"

script=$(realpath "$1")
shift
INVISIBLE_DIR=$(mktemp -d)
export INVISIBLE_DIR COMPOSITOR=$compositor
trap 'rm -rf "$INVISIBLE_DIR" 2>/dev/null' EXIT
mkdir "$INVISIBLE_DIR/labwc"
# Its own sockets, away from the real session's and from other runs'. A short
# name: the whole path of a socket can't be longer than 107 letters.
mkdir -m 700 "$INVISIBLE_DIR/r"
# Hyprland's window fills labwc's only monitor.
cat > "$INVISIBLE_DIR/labwc/rc.xml" <<'EOF'
<labwc_config><windowRules>
  <windowRule identifier="aquamarine"><action name="ToggleFullscreen"/></windowRule>
  <windowRule identifier="hyprland"><action name="ToggleFullscreen"/></windowRule>
</windowRules></labwc_config>
EOF
# labwc's -s takes a single command string.
env -u WAYLAND_DISPLAY -u DISPLAY XDG_RUNTIME_DIR="$INVISIBLE_DIR/r" WLR_BACKENDS=headless WLR_LIBINPUT_NO_DEVICES=1 \
    labwc -C "$INVISIBLE_DIR/labwc" -s "$(printf '%q ' "$self" "$script" "$@")" \
    > "$INVISIBLE_DIR/labwc.log" 2>&1 < /dev/null || true
cat "$INVISIBLE_DIR/output"
