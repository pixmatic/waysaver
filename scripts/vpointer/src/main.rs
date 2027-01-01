//! A virtual mouse, for scripts/invisible.sh: reads "move DX DY", "click" and
//! "scroll" lines from stdin and sends them to the compositor, which has this
//! mouse until the end of the input. (`wtype` does the same for the keyboard.)
//!
//! Development only: it isn't part of waysaver, nor of what gets published.

use std::{io::BufRead, time::Instant};
use wayland_client::{
    Connection, Dispatch, QueueHandle, delegate_noop,
    globals::{GlobalListContents, registry_queue_init},
    protocol::{
        wl_pointer::{Axis, ButtonState},
        wl_registry::{self, WlRegistry},
    },
};
use wayland_protocols_wlr::virtual_pointer::v1::client::{
    zwlr_virtual_pointer_manager_v1::ZwlrVirtualPointerManagerV1 as Manager,
    zwlr_virtual_pointer_v1::ZwlrVirtualPointerV1 as Pointer,
};

struct State;

impl Dispatch<WlRegistry, GlobalListContents> for State {
    fn event(
        _: &mut Self,
        _: &WlRegistry,
        _: wl_registry::Event,
        _: &GlobalListContents,
        _: &Connection,
        _: &QueueHandle<Self>,
    ) {
    }
}

delegate_noop!(State: Manager);
delegate_noop!(State: Pointer);

fn main() {
    let conn = Connection::connect_to_env().unwrap();
    let (globals, mut queue) = registry_queue_init::<State>(&conn).unwrap();
    let qh = queue.handle();
    let manager: Manager = globals.bind(&qh, 1..=1, ()).unwrap();
    let pointer = manager.create_virtual_pointer(None, &qh, ());
    queue.roundtrip(&mut State).unwrap();
    let start = Instant::now();
    for line in std::io::stdin().lock().lines() {
        let line = line.unwrap();
        let words: Vec<&str> = line.split_whitespace().collect();
        let time = start.elapsed().as_millis() as u32;
        match words[..] {
            ["move", x, y] => pointer.motion(time, x.parse().unwrap(), y.parse().unwrap()),
            ["click"] => {
                // The left button (BTN_LEFT), held for a moment.
                pointer.button(time, 272, ButtonState::Pressed);
                pointer.frame();
                queue.roundtrip(&mut State).unwrap();
                std::thread::sleep(std::time::Duration::from_millis(40));
                pointer.button(time + 40, 272, ButtonState::Released);
            }
            ["scroll"] => pointer.axis(time, Axis::VerticalScroll, 15.0),
            _ => eprintln!("vpointer: unknown command: {line}"),
        }
        pointer.frame();
        queue.roundtrip(&mut State).unwrap();
    }
}
