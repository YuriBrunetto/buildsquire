use tauri::WebviewWindow;

use windows_sys::Win32::UI::WindowsAndMessaging::{
    HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE, SetWindowPos,
};

/// Shows the overlay above the game without moving focus away from the game.
///
/// The overlay window is created with `WS_EX_NOACTIVATE`, so a click on **Next** must not
/// activate BuildSquire. `SetWindowPos` reasserts the topmost position after `show`.
pub fn show(overlay: &WebviewWindow) -> Result<(), String> {
    overlay.show().map_err(|error| error.to_string())?;

    let hwnd = overlay.hwnd().map_err(|error| error.to_string())?;

    // SAFETY: `hwnd` belongs to the live overlay window and stays valid for this call.
    let placed = unsafe {
        SetWindowPos(
            hwnd.0,
            HWND_TOPMOST,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
        )
    };
    if placed == 0 {
        return Err(std::io::Error::last_os_error().to_string());
    }

    Ok(())
}
