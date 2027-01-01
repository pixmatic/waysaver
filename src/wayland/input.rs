//! Waking up on input that reaches our overlays, instead of on `resumed`.
//! Used in two cases where the compositor's `resumed` can't be trusted:
//! - `--ignore-mouse` (`ignore-mouse` feature): `resumed` fires on any input,
//!   mouse motion included, and can't tell them apart.
//! - While showing a theme (`theme` feature): some compositors (Hyprland) count
//!   the theme's window opening as activity, so `resumed` would stop the theme
//!   at once, over and over.
//!
//! The overlays cover every screen and grab the keyboard, so keys, buttons,
//! scrolling, touch and motion land on them. Motion only wakes without
//! `--ignore-mouse`.
//!
//! Except for motion, we wake on *release* (key up, button up, touch up), so
//! the whole press and release pair is swallowed by the overlay and no
//! application sees half of it.
//!
//! When both features are off, `input_off.rs` replaces this file with the same
//! API, empty.

use wayland_client::{
    Connection, Dispatch, QueueHandle, WEnum,
    protocol::{
        wl_keyboard::{self, WlKeyboard},
        wl_pointer,
        wl_seat::{self, WlSeat},
        wl_touch::{self, WlTouch},
    },
};
use wayland_protocols_wlr::layer_shell::v1::client::zwlr_layer_surface_v1::KeyboardInteractivity;

use super::State;
use crate::{
    cli::Config,
    logging::{DEBUG, INFO, log},
};

// --- Command line -------------------------------------------------------------

/// This file is also compiled for `theme` alone: then the option is unknown.
const HAS_OPTION: bool = cfg!(feature = "ignore-mouse");

/// `--help` lines for the `ignore-mouse` feature's options.
pub const USAGE: &[&str] = if HAS_OPTION {
    &[
        "      --ignore-mouse  don't wake up on mouse motion (keys, buttons, scroll and touch still do)",
    ]
} else {
    &[]
};

/// This feature's part of the configuration.
#[derive(Default)]
pub struct Options {
    /// `--ignore-mouse` was given.
    pub enabled: bool,
}

impl Options {
    /// Handles one option before `<idle-seconds>`, taking its value from
    /// `args` if it has one. `Ok(false)` if the option isn't ours.
    pub fn option(
        &mut self,
        arg: &str,
        _args: &mut dyn Iterator<Item = String>,
    ) -> Result<bool, String> {
        let ours = HAS_OPTION && arg == "--ignore-mouse";
        self.enabled |= ours;
        Ok(ours)
    }
}

// --- Wayland ------------------------------------------------------------------

/// What wakes the screen up.
#[derive(Clone, Copy, PartialEq, Debug)]
enum WakeOn {
    /// The compositor's `resumed` (the overlays' input isn't needed).
    Resumed,
    /// Any input on the overlays, pointer motion included.
    AnyInput,
    /// The same, except pointer motion (`--ignore-mouse`).
    AllButMotion,
}

impl WakeOn {
    fn new(ignore_mouse: bool, shows_theme: bool) -> Self {
        match (ignore_mouse, shows_theme) {
            (true, _) => Self::AllButMotion,
            (false, true) => Self::AnyInput,
            (false, false) => Self::Resumed,
        }
    }
}

/// This file's part of `State`: the wake-up policy and the input objects.
pub struct Input {
    wake_on: WakeOn,
    keyboard: Option<WlKeyboard>,
    touch: Option<WlTouch>,
    /// Where the pointer last entered an overlay, to tell real motion from
    /// events that repeat the same position.
    entered_at: Option<(f64, f64)>,
    /// The overlays lost the keyboard, and it hasn't come back to one of them.
    keyboard_lost: bool,
    /// How many more times we may take it back in this idle period.
    regrabs_left: u32,
}

/// Enough for a few windows opening per idle period. The limit avoids fighting
/// forever with something else that insists on having the keyboard.
const MAX_REGRABS: u32 = 10;

impl Input {
    pub fn new(config: &Config) -> Self {
        Self {
            wake_on: WakeOn::new(config.ignore_mouse.enabled, config.theme.shows_theme()),
            keyboard: None,
            touch: None,
            entered_at: None,
            keyboard_lost: false,
            regrabs_left: MAX_REGRABS,
        }
    }
}

/// From the `resumed` handler: whether to ignore it (the overlays decide when
/// to wake instead). Not if no overlay is left (all closed by the compositor):
/// then nothing could receive that input, so `resumed` must wake.
pub fn defers_resume(state: &State) -> bool {
    state.input.wake_on != WakeOn::Resumed && !state.overlays.is_empty()
}

/// From the seat handler: request a keyboard and a touch object when the seat
/// has them. Skipped if `resumed` is enough. (The pointer is always requested by
/// the base code, to hide the cursor.)
pub fn seat_capabilities(
    state: &mut State,
    seat: &WlSeat,
    caps: wl_seat::Capability,
    qh: &QueueHandle<State>,
) {
    let input = &mut state.input;
    if input.wake_on == WakeOn::Resumed {
        return;
    }
    if caps.contains(wl_seat::Capability::Keyboard) && input.keyboard.is_none() {
        input.keyboard = Some(seat.get_keyboard(qh, ()));
    }
    if caps.contains(wl_seat::Capability::Touch) && input.touch.is_none() {
        input.touch = Some(seat.get_touch(qh, ()));
    }
}

/// From the pointer handler in wayland.rs, which owns the `WlPointer` Dispatch
/// impl (it also hides the cursor): a released button or scrolling wakes up, and
/// so does motion away from where the pointer entered, unless it is ignored.
pub fn pointer_event(state: &mut State, event: wl_pointer::Event) {
    match event {
        wl_pointer::Event::Enter {
            surface_x,
            surface_y,
            ..
        } => state.input.entered_at = Some((surface_x, surface_y)),
        wl_pointer::Event::Motion {
            surface_x,
            surface_y,
            ..
        } if state.input.wake_on == WakeOn::AnyInput
            && state.input.entered_at != Some((surface_x, surface_y)) =>
        {
            wake(state, "motion");
        }
        wl_pointer::Event::Button {
            state: WEnum::Value(wl_pointer::ButtonState::Released),
            ..
        } => wake(state, "button"),
        wl_pointer::Event::Axis { .. } => wake(state, "scroll"),
        _ => {}
    }
}

/// Unblanks if the overlays' input decides and we are blanked. Events from the
/// overlays can only arrive while blanked, but a few may still be in flight
/// right after unblanking: the `blanked` check makes those harmless.
fn wake(state: &mut State, what: &str) {
    if state.input.wake_on != WakeOn::Resumed && state.blanked {
        log(INFO, &format!("{what}: screen restored"));
        state.hide();
    }
}

/// After handling a batch of events: takes the keyboard back if the overlays
/// lost it while blanked. Hyprland sometimes focuses the theme's window as it
/// opens, despite our exclusive keyboard; then no key would ever wake us.
///
/// Done once per batch because the focus moving between two overlays is a
/// `leave` followed by an `enter`, which needs nothing.
pub fn dispatched(state: &mut State) {
    let input = &mut state.input;
    let lost = std::mem::take(&mut input.keyboard_lost);
    if !state.blanked {
        input.regrabs_left = MAX_REGRABS;
        return;
    }
    if !lost || input.regrabs_left == 0 {
        return;
    }
    input.regrabs_left -= 1;
    log(DEBUG, "keyboard lost: taking it back");
    // Only a change makes the compositor reconsider the focus. It handles both
    // commits in a row, so no key gets through in between.
    for overlay in &state.overlays {
        if overlay.keyboard == KeyboardInteractivity::Exclusive {
            for keyboard in [KeyboardInteractivity::None, overlay.keyboard] {
                overlay.layer.set_keyboard_interactivity(keyboard);
                overlay.surface.commit();
            }
        }
    }
}

/// Keyboard focus comes from the overlay's exclusive keyboard interactivity.
/// The keymap event carries an fd, which is closed when the event is dropped.
impl Dispatch<WlKeyboard, ()> for State {
    fn event(
        state: &mut Self,
        _: &WlKeyboard,
        event: wl_keyboard::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        match event {
            wl_keyboard::Event::Key {
                state: WEnum::Value(wl_keyboard::KeyState::Released),
                ..
            } => wake(state, "key"),
            wl_keyboard::Event::Enter { .. } => state.input.keyboard_lost = false,
            wl_keyboard::Event::Leave { .. } => state.input.keyboard_lost = true,
            _ => {}
        }
    }
}

/// A finger lifted from a touchscreen wakes up.
impl Dispatch<WlTouch, ()> for State {
    fn event(
        state: &mut Self,
        _: &WlTouch,
        event: wl_touch::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        if let wl_touch::Event::Up { .. } = event {
            wake(state, "touch");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{HAS_OPTION, WakeOn};
    use crate::cli::test_util::{config, run_blank};

    /// With `theme` alone the option must be unknown.
    #[test]
    fn ignore_mouse_flag() {
        let flag = |args: &[&str]| config(run_blank(args)).map(|c| c.ignore_mouse.enabled);
        assert_eq!(flag(&["10"]), Some(false));
        let given = if HAS_OPTION { Some(true) } else { None };
        assert_eq!(flag(&["--ignore-mouse", "10"]), given);
    }

    #[test]
    fn wake_up_policy() {
        assert_eq!(WakeOn::new(false, false), WakeOn::Resumed);
        assert_eq!(WakeOn::new(false, true), WakeOn::AnyInput);
        assert_eq!(WakeOn::new(true, false), WakeOn::AllButMotion);
        assert_eq!(WakeOn::new(true, true), WakeOn::AllButMotion);
    }
}
