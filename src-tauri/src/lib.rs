use std::sync::Mutex;

use tauri::{
    AppHandle, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent,
};

mod aoe_companion;
mod guide_session;
#[cfg(target_os = "macos")]
mod macos_overlay;
mod saved_builds;
#[cfg(target_os = "windows")]
mod windows_overlay;

const MAIN_LABEL: &str = "main";
const OVERLAY_LABEL: &str = "overlay";

#[derive(Default)]
struct OverlayPosition(Mutex<Option<PhysicalPosition<i32>>>);

fn show_overlay(overlay: &WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    return macos_overlay::show(overlay);

    #[cfg(target_os = "windows")]
    return windows_overlay::show(overlay);

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    overlay.show().map_err(|error| error.to_string())
}

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn another_greet(name: &str) -> String {
    format!("BuildSquire is ready, {}!", name)
}

#[tauri::command]
async fn open_overlay(
    app: AppHandle,
    webview: WebviewWindow,
    session: State<'_, guide_session::GuideSession>,
) -> Result<(), String> {
    if webview.label() != MAIN_LABEL {
        return Err("Only the BuildSquire launcher can open the overlay.".into());
    }
    if !session.has_guide()? {
        return Err("Import a guide before opening the overlay.".into());
    }

    #[cfg(target_os = "macos")]
    {
        let (send, mut result) = tauri::async_runtime::channel(1);
        let handle = app.clone();
        app.run_on_main_thread(move || {
            let _ = send.try_send(open_overlay_window(&handle));
        })
        .map_err(|error| error.to_string())?;
        result
            .recv()
            .await
            .ok_or_else(|| "Could not open the overlay on the main thread.".to_string())?
    }

    #[cfg(not(target_os = "macos"))]
    open_overlay_window(&app)
}

fn open_overlay_window(app: &AppHandle) -> Result<(), String> {
    if let Some(overlay) = app.get_webview_window(OVERLAY_LABEL) {
        return show_overlay(&overlay);
    }

    let position = *app
        .state::<OverlayPosition>()
        .0
        .lock()
        .map_err(|error| error.to_string())?;
    let position = position.filter(|point| {
        app.available_monitors().is_ok_and(|monitors| {
            monitors.iter().any(|monitor| {
                let x = i64::from(point.x) - i64::from(monitor.position().x);
                let y = i64::from(point.y) - i64::from(monitor.position().y);
                (0..i64::from(monitor.size().width)).contains(&x)
                    && (0..i64::from(monitor.size().height)).contains(&y)
            })
        })
    });
    let show_after_creation = cfg!(target_os = "macos") || position.is_some();

    let builder = WebviewWindowBuilder::new(app, OVERLAY_LABEL, WebviewUrl::App("/overlay".into()))
        .title("BuildSquire Overlay")
        .inner_size(300.0, 320.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .accept_first_mouse(true)
        .skip_taskbar(true)
        .shadow(true)
        .visible(!show_after_creation);
    // A non-focusable window keeps game input when the player clicks **Next**.
    #[cfg(target_os = "windows")]
    let builder = builder.focusable(false);
    let overlay = builder.build().map_err(|error| error.to_string())?;

    if let Some(position) = position {
        if let Err(error) = overlay.set_position(position) {
            eprintln!("Could not restore the overlay position: {error}");
        }
    }
    if show_after_creation {
        show_overlay(&overlay)?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.plugin(tauri_nspanel::init());

    builder
        .plugin(tauri_plugin_opener::init())
        .manage(OverlayPosition::default())
        .manage(guide_session::GuideSession::default())
        .on_window_event(|window, event| {
            if window.label() != OVERLAY_LABEL {
                return;
            }
            let WindowEvent::CloseRequested { api: _api, .. } = event else {
                return;
            };
            if let Ok(position) = window.outer_position()
                && let Ok(mut saved) = window.state::<OverlayPosition>().0.lock()
            {
                *saved = Some(position);
            }
            #[cfg(target_os = "macos")]
            macos_overlay::hide_on_close(window.app_handle(), _api);
        })
        .invoke_handler(tauri::generate_handler![
            another_greet,
            open_overlay,
            aoe_companion::fetch_aoe_companion_guide,
            guide_session::get_guide_session,
            guide_session::replace_guide,
            guide_session::move_guide_step,
            saved_builds::list_saved_builds,
            saved_builds::read_saved_build,
            saved_builds::save_build
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            match _event {
                tauri::RunEvent::WindowEvent {
                    label,
                    event: WindowEvent::Destroyed,
                    ..
                } if label == MAIN_LABEL && macos_overlay::is_hidden(_app) => {
                    // A retained hidden panel would otherwise keep the window loop alive.
                    _app.exit(0);
                }
                tauri::RunEvent::Exit => macos_overlay::restore(_app),
                _ => {}
            }
        });
}
