/// Starts the desktop app. The window simply shows the bundled design;
/// the opener plugin lets links like https:// and mailto: open in the user's browser / mail app.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running BStudio app");
}
