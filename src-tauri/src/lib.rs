use std::sync::Mutex;

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindowBuilder, WindowEvent};

const OVERLAY_LABEL: &str = "overlay";

#[derive(Default)]
struct OverlayPosition(Mutex<Option<PhysicalPosition<i32>>>);

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn another_greet(name: &str) -> String {
    format!("Build Order Companion is ready, {}!", name)
}

#[tauri::command]
async fn open_overlay(app: AppHandle) -> Result<(), String> {
    if let Some(overlay) = app.get_webview_window(OVERLAY_LABEL) {
        overlay.show().map_err(|error| error.to_string())?;
        return overlay.set_focus().map_err(|error| error.to_string());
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

    let overlay =
        WebviewWindowBuilder::new(&app, OVERLAY_LABEL, WebviewUrl::App("/overlay".into()))
            .inner_size(300.0, 400.0)
            .decorations(false)
            .transparent(true)
            .always_on_top(true)
            .skip_taskbar(true)
            .shadow(true)
            .visible(position.is_none())
            .build()
            .map_err(|error| error.to_string())?;

    if let Some(position) = position {
        if let Err(error) = overlay.set_position(position) {
            eprintln!("Could not restore the overlay position: {error}");
        }
        overlay.show().map_err(|error| error.to_string())?;
        overlay.set_focus().map_err(|error| error.to_string())?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(OverlayPosition::default())
        .on_window_event(|window, event| {
            if window.label() == OVERLAY_LABEL
                && matches!(event, WindowEvent::CloseRequested { .. })
                && let Ok(position) = window.outer_position()
                && let Ok(mut saved) = window.state::<OverlayPosition>().0.lock()
            {
                *saved = Some(position);
            }
        })
        .invoke_handler(tauri::generate_handler![another_greet, open_overlay])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
