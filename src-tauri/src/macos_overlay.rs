use tauri::{AppHandle, CloseRequestApi, WebviewWindow};
use tauri_nspanel::panel::{NSWindowCollectionBehavior as Behavior, NSWindowStyleMask};
use tauri_nspanel::{ManagerExt, PanelLevel, WebviewWindowExt, tauri_panel};

use crate::OVERLAY_LABEL;

tauri_panel! {
    panel!(BuildSquireOverlayPanel {
        config: {
            can_become_key_window: true,
            can_become_main_window: false,
            is_floating_panel: true
        }
    })
}

pub(super) fn show(window: &WebviewWindow) -> Result<(), String> {
    let panel = match window.get_webview_panel(OVERLAY_LABEL) {
        Ok(panel) => panel,
        Err(_) => {
            let panel = window
                .to_panel::<BuildSquireOverlayPanel<_>>()
                .map_err(|error| error.to_string())?;
            if let Err(error) = panel.add_style_mask(NSWindowStyleMask::NonactivatingPanel) {
                panel.to_window();
                return Err(error.to_string());
            }
            let mut behavior = Behavior::CanJoinAllSpaces | Behavior::FullScreenAuxiliary;
            if objc2::available!(macos = 13.0) {
                behavior.insert(Behavior::CanJoinAllApplications);
            }
            panel.set_collection_behavior(behavior);
            panel.set_level(PanelLevel::Floating.value());
            panel.set_hides_on_deactivate(false);
            panel
        }
    };
    panel.show();
    Ok(())
}

pub(super) fn hide_on_close(app: &AppHandle, api: &CloseRequestApi) {
    if let Ok(panel) = app.get_webview_panel(OVERLAY_LABEL) {
        // Keep the native class intact while AppKit can still observe the panel.
        api.prevent_close();
        panel.hide();
    }
}

pub(super) fn is_hidden(app: &AppHandle) -> bool {
    app.get_webview_panel(OVERLAY_LABEL)
        .is_ok_and(|panel| !panel.is_visible())
}

pub(super) fn restore(app: &AppHandle) {
    if let Ok(panel) = app.get_webview_panel(OVERLAY_LABEL) {
        // Restore Tao's window class before the runtime releases it on exit.
        panel.to_window();
    }
}
