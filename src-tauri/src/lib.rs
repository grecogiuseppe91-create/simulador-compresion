// Punto de entrada de la aplicación. Las migraciones las aplica la capa de repositorio (src/db/migrador.ts),
// para que el mismo código sirva en la aplicación, en las pruebas y, en la fase 2, contra PostgreSQL.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("error al iniciar la aplicación");
}
