use tauri::{AppHandle, WebviewWindow};
use tauri_nspanel::panel::{NSWindowCollectionBehavior as Behavior, NSWindowStyleMask};
use tauri_nspanel::{ManagerExt, PanelLevel, WebviewWindowExt, tauri_panel};

use crate::OVERLAY_LABEL;

tauri_panel! {
    panel!(FloatyOverlayPanel {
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
                .to_panel::<FloatyOverlayPanel<_>>()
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

pub(super) fn restore(app: &AppHandle) {
    if let Ok(panel) = app.get_webview_panel(OVERLAY_LABEL) {
        // Restore Tao's window class before its close and exit handlers release the window.
        panel.to_window();
    }
}
