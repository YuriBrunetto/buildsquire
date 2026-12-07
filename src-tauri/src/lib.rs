// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn another_greet(name: &str) -> String {
    format!("Build Order Companion is ready, {}!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![another_greet])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
