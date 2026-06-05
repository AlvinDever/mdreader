mod commands;

use commands::{
    archive::{delete_search_archive, list_search_archives, save_search_archive},
    exports::{export_html, export_zip},
    files::{
        create_dir, create_file, delete_file, file_exists, get_app_dir, list_directory,
        read_file, rename_file, write_file,
    },
    imports::{fetch_url, import_file},
    search::{build_search_index, search_files},
    tags::{build_tag_index, get_all_tags, get_tags, set_tags},
};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // File operations
            list_directory,
            read_file,
            write_file,
            create_file,
            create_dir,
            delete_file,
            rename_file,
            file_exists,
            get_app_dir,
            // Import / Export
            import_file,
            fetch_url,
            export_zip,
            export_html,
            // Search
            build_search_index,
            search_files,
            // Tags
            get_tags,
            set_tags,
            get_all_tags,
            build_tag_index,
            // Archives
            save_search_archive,
            list_search_archives,
            delete_search_archive,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
