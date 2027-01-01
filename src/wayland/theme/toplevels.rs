//! Makes sure the themes' windows really end up fullscreen.
//!
//! Hyprland drops the fullscreen request of a window that opens while a layer
//! surface has the keyboard, which is always the case for a theme: our overlay
//! holds it. So we watch the windows that open after starting a theme with
//! wlr-foreign-toplevel-management, and ask for fullscreen on their behalf if
//! they are left without it. Maximized ones are left alone: a transparent
//! theme wants to be maximized, to show the desktop behind it.
//!
//! The protocol is optional: without it, themes are on their own. It reports
//! every window of the session, including each title change, so we only listen
//! from the start of a theme until its window is settled, never at rest.

use wayland_client::{
    Connection, Dispatch, Proxy, QueueHandle,
    backend::ObjectId,
    event_created_child,
    globals::GlobalList,
    protocol::{
        wl_callback::{self, WlCallback},
        wl_registry::WlRegistry,
    },
};
use wayland_protocols_wlr::foreign_toplevel::v1::client::{
    zwlr_foreign_toplevel_handle_v1::{self as handle, ZwlrForeignToplevelHandleV1},
    zwlr_foreign_toplevel_manager_v1::{self as manager, ZwlrForeignToplevelManagerV1},
};

use super::State;
use crate::logging::{DEBUG, log};

/// `set_fullscreen` exists since this version.
const MIN_VERSION: u32 = 2;

/// This file's part of `Theme`.
pub struct Toplevels {
    conn: Connection,
    qh: QueueHandle<State>,
    registry: WlRegistry,
    /// Name and version of the manager global; `None` if there isn't one.
    global: Option<(u32, u32)>,
    /// `None` when not listening.
    watch: Option<Watch>,
}

/// One period of listening to the compositor's windows.
struct Watch {
    manager: ZwlrForeignToplevelManagerV1,
    /// Answers once the windows that were already open have been listed.
    listed: Option<WlCallback>,
    /// Windows opened since then, and whether they cover the screen already.
    opened: Vec<(ZwlrForeignToplevelHandleV1, bool)>,
    /// Themes started whose window isn't settled yet.
    pending: usize,
}

impl Toplevels {
    pub fn new(conn: &Connection, globals: &GlobalList, qh: &QueueHandle<State>) -> Self {
        let interface = ZwlrForeignToplevelManagerV1::interface();
        let global = globals.contents().with_list(|list| {
            list.iter()
                .find(|g| g.interface == interface.name && g.version >= MIN_VERSION)
                .map(|g| (g.name, g.version.min(interface.version)))
        });
        Self {
            conn: conn.clone(),
            qh: qh.clone(),
            registry: globals.registry().clone(),
            global,
            watch: None,
        }
    }

    /// Expects one more theme window. Call it before starting the theme.
    pub fn expect_window(&mut self) {
        let Some((name, version)) = self.global else {
            return;
        };
        let watch = self.watch.get_or_insert_with(|| Watch {
            manager: self.registry.bind(name, version, &self.qh, ()),
            listed: Some(self.conn.display().sync(&self.qh, ())),
            opened: Vec::new(),
            pending: 0,
        });
        watch.pending += 1;
    }

    /// Stops listening.
    pub fn stop(&mut self) {
        if let Some(watch) = self.watch.take() {
            watch.manager.stop();
            for (handle, _) in watch.opened {
                handle.destroy();
            }
        }
    }

    /// The compositor has sent everything about a window we track.
    fn done(&mut self, id: &ObjectId) {
        let Some(watch) = &mut self.watch else { return };
        let Some(i) = watch.opened.iter().position(|(h, _)| h.id() == *id) else {
            return;
        };
        let (handle, covers) = watch.opened.swap_remove(i);
        if !covers {
            log(DEBUG, "theme window isn't fullscreen: requesting it");
            handle.set_fullscreen(None);
        }
        handle.destroy();
        watch.pending -= 1;
        if watch.pending == 0 {
            self.stop();
        }
    }
}

/// Whether a `state` array (native-endian u32s) has fullscreen or maximized.
fn covers_screen(state: &[u8]) -> bool {
    state.chunks_exact(4).any(|v| {
        let v = u32::from_ne_bytes([v[0], v[1], v[2], v[3]]);
        v == handle::State::Fullscreen as u32 || v == handle::State::Maximized as u32
    })
}

impl Dispatch<ZwlrForeignToplevelManagerV1, ()> for State {
    fn event(
        state: &mut Self,
        manager: &ZwlrForeignToplevelManagerV1,
        event: manager::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        if let manager::Event::Toplevel { toplevel } = event {
            match &mut state.theme.toplevels.watch {
                Some(w) if w.manager == *manager && w.listed.is_none() => {
                    w.opened.push((toplevel, false));
                }
                // Already open, or announced before the compositor saw `stop`.
                _ => toplevel.destroy(),
            }
        }
    }

    event_created_child!(State, ZwlrForeignToplevelManagerV1, [
        manager::EVT_TOPLEVEL_OPCODE => (ZwlrForeignToplevelHandleV1, ()),
    ]);
}

impl Dispatch<ZwlrForeignToplevelHandleV1, ()> for State {
    fn event(
        state: &mut Self,
        toplevel: &ZwlrForeignToplevelHandleV1,
        event: handle::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        let toplevels = &mut state.theme.toplevels;
        match event {
            handle::Event::State { state } => {
                let opened = toplevels.watch.iter_mut().flat_map(|w| &mut w.opened);
                for (_, covers) in opened.filter(|(h, _)| h == toplevel) {
                    *covers = covers_screen(&state);
                }
            }
            handle::Event::Done => toplevels.done(&toplevel.id()),
            _ => {}
        }
    }
}

/// The windows that were open before the theme have all been announced.
impl Dispatch<WlCallback, ()> for State {
    fn event(
        state: &mut Self,
        callback: &WlCallback,
        _: wl_callback::Event,
        _: &(),
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
        if let Some(watch) = &mut state.theme.toplevels.watch {
            if watch.listed.as_ref() == Some(callback) {
                watch.listed = None;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn window_state() {
        let bytes =
            |states: &[u32]| -> Vec<u8> { states.iter().flat_map(|s| s.to_ne_bytes()).collect() };
        assert!(!covers_screen(&bytes(&[])));
        assert!(!covers_screen(&bytes(&[handle::State::Activated as u32])));
        assert!(covers_screen(&bytes(&[
            handle::State::Activated as u32,
            handle::State::Fullscreen as u32
        ])));
        assert!(covers_screen(&bytes(&[handle::State::Maximized as u32])));
    }
}
