"""Shows a GTK widget all over the monitor. Not a theme: a module for the `web`,
`terminal` and `video` ones, which must be in the same directory.

It is drawn as a layer (with gtk4-layer-shell), like waysaver's own surface,
so the compositor doesn't treat it as an application: no workspace of its own,
no opening animation. Without the library, or the protocol, it is a fullscreen
window.

It also reads the settings that every theme shares, from the environment: see
"Settings for every theme" in waysaver's README.
"""

import ctypes
import os
import signal
import sys

NAME = sys.argv[0]

try:
    # Before GTK, which loads libwayland: it has to come first.
    ctypes.CDLL("libgtk4-layer-shell.so.0")
    import cairo
    LAYERS = True
except (ImportError, OSError):
    LAYERS = False
try:
    import gi
    gi.require_version("Gdk", "4.0")
    gi.require_version("Gtk", "4.0")
    from gi.repository import Gdk, GLib, Gtk
except (ImportError, ValueError) as error:
    sys.exit(f"{NAME}: PyGObject and GTK 4 are required, e.g. the python-gobject and gtk4 "
             f"packages ({error})")

GLib.set_prgname(f"waysaver-{os.path.basename(NAME)}")  # the app-id, if it is a window
if not Gtk.init_check():
    sys.exit(f"{NAME}: can't open the display")
if LAYERS:
    try:
        gi.require_version("Gtk4LayerShell", "1.0")
        from gi.repository import Gtk4LayerShell as Layer
        LAYERS = Layer.is_supported()
    except (ImportError, ValueError):
        LAYERS = False


def fail(message):
    """Ends with an error, so waysaver restarts the theme or turns black."""
    print(f"{NAME}: {message}", file=sys.stderr, flush=True)
    os._exit(1)


def color(text):
    """A Gdk.RGBA from a CSS color."""
    rgba = Gdk.RGBA()
    if not rgba.parse(text):
        raise ValueError(f"not a color: {text}")
    return rgba


def setting(name, low, high):
    """The number in $WAYSAVER_<name>, or None if it isn't set."""
    text = os.environ.get(f"WAYSAVER_{name}")
    if not text:
        return None
    try:
        value = float(text)
    except ValueError:
        value = None
    if value is None or not low <= value <= high:
        sys.exit(f"{NAME}: WAYSAVER_{name} must be a number, {low}-{high}: {text}")
    return value


class Curtain:
    """Keeps a theme invisible until it has something to show, when it takes over
    from another one (see the `set` theme): then it fades in, and tells through
    $WAYSAVER_READY_FD that the other can go."""

    SECONDS = 0.8

    def __init__(self, window, when_open):
        """`when_open` is called once the theme can be seen."""
        self.when_open = when_open
        self.fd = os.environ.pop("WAYSAVER_READY_FD", None)
        self.window, self.start = window, None
        if self.fd:
            self.fd = int(self.fd)
            os.set_inheritable(self.fd, False)  # only for us, not for WebKit's processes
            window.set_opacity(0)

    def open(self):
        if self.start is None:
            self.start = GLib.get_monotonic_time()
            if self.fd:
                self.window.add_tick_callback(self.step)
            else:
                self.when_open()
        return GLib.SOURCE_REMOVE

    def step(self, _window, _clock):
        done = (GLib.get_monotonic_time() - self.start) / 1e6 / self.SECONDS
        self.window.set_opacity(min(1, done))
        if done < 1:
            return GLib.SOURCE_CONTINUE
        os.write(self.fd, b"!")
        os.close(self.fd)
        self.when_open()
        return GLib.SOURCE_REMOVE


def with_title(widget, title):
    """The widget with a title over its top left corner, and a function that
    makes it fade away in $WAYSAVER_TITLE_SECONDS: 3 if it isn't set; with 0 it
    stays."""
    label = Gtk.Label(label=title)
    label.add_css_class("waysaver-title")
    title = Gtk.Revealer(child=label, reveal_child=True, transition_duration=600,
                         transition_type=Gtk.RevealerTransitionType.CROSSFADE,
                         halign=Gtk.Align.START, valign=Gtk.Align.START)
    overlay = Gtk.Overlay(child=widget)
    overlay.add_overlay(title)

    seconds = setting("TITLE_SECONDS", 0, 3600)
    seconds = 3 if seconds is None else seconds

    def count_down():
        if seconds:
            GLib.timeout_add(int(seconds * 1000), lambda: title.set_reveal_child(False))
    return overlay, count_down


def show(widget, when_ready=None):
    """Covers waysaver's monitor ($WAYSAVER_OUTPUT) with the widget, until the
    process is stopped. What the widget leaves transparent shows the desktop.
    `when_ready`, if given, is called with a function to call when the widget has
    something to show; otherwise, that is soon after the window opens."""
    # GTK gives windows and terminals a color of their own, and so may the
    # user's style.
    css = Gtk.CssProvider()
    brightness = setting("BRIGHTNESS", 1, 100) or 100
    css.load_from_string(
        "window, .waysaver-content { background: none; }"
        + (f".waysaver-content {{ filter: brightness({brightness / 100}); }}" if brightness < 100 else "")
        + ".waysaver-title { background: black; color: #a0a0a0; padding: 0.4em 0.8em; margin: 1.5em;"
          " font-size: 1.1em; }")
    widget.add_css_class("waysaver-content")
    Gtk.StyleContext.add_provider_for_display(
        Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_USER + 1)

    title, count_down = os.environ.get("WAYSAVER_TITLE"), lambda: None
    if title:
        widget, count_down = with_title(widget, title)

    loop = GLib.MainLoop()
    window = Gtk.Window(title="waysaver", child=widget, decorated=False)
    curtain = Curtain(window, count_down)
    if when_ready:
        when_ready(curtain.open)
    else:
        window.connect("map", lambda _: GLib.timeout_add(300, curtain.open) and None)
    window.connect("close-request", lambda _: loop.quit())
    output = os.environ.get("WAYSAVER_OUTPUT")
    monitors = Gdk.Display.get_default().get_monitors()
    monitor = next((m for m in monitors if m.get_connector() == output), None)
    if LAYERS:
        Layer.init_for_window(window)
        Layer.set_namespace(window, "waysaver-theme")
        Layer.set_layer(window, Layer.Layer.OVERLAY)
        Layer.set_exclusive_zone(window, -1)  # over the panels too
        for edge in (Layer.Edge.TOP, Layer.Edge.BOTTOM, Layer.Edge.LEFT, Layer.Edge.RIGHT):
            Layer.set_anchor(window, edge, True)
        if monitor:
            Layer.set_monitor(window, monitor)
        # It may end up above waysaver's surface, which is the one that wakes
        # the screen: let the mouse through (layers get no keyboard by default).
        window.connect("map", lambda _: window.get_surface().set_input_region(cairo.Region()))
    elif monitor:
        window.fullscreen_on_monitor(monitor)
    else:
        window.fullscreen()
    def give_way():
        """Another theme covers this one: it goes unseen. Compositors may fade
        out what closes, above everything else in its layer, so first it goes to
        the one at the bottom, under the desktop's windows."""
        if LAYERS:
            Layer.set_layer(window, Layer.Layer.BACKGROUND)
        GLib.timeout_add(150, loop.quit)
        return GLib.SOURCE_REMOVE
    GLib.unix_signal_add(GLib.PRIORITY_HIGH, signal.SIGUSR1, give_way)

    window.present()
    loop.run()
