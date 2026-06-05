use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
/// Get the app data directory: ~/.mdreader/
fn app_dir(_app: &tauri::AppHandle) -> PathBuf {
    let home = dirs_next().unwrap_or_else(|| PathBuf::from("."));
    home.join(".mdreader")
}

fn files_dir(app: &tauri::AppHandle) -> PathBuf {
    app_dir(app).join("files")
}

fn dirs_next() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("USERPROFILE").ok().map(PathBuf::from)
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("HOME").ok().map(PathBuf::from)
    }
}

fn ensure_dirs(app: &tauri::AppHandle) -> std::io::Result<()> {
    fs::create_dir_all(files_dir(app))?;
    fs::create_dir_all(app_dir(app).join("meta"))?;
    Ok(())
}

// ---- Data Types ----

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FileInfo {
    pub name: String,
    pub path: String,       // relative path from files root
    pub size: u64,
    pub modified_at: String, // ISO 8601
    pub is_dir: bool,
}

// ---- Commands ----

#[tauri::command]
pub fn list_directory(app: tauri::AppHandle, dir_path: String) -> Result<Vec<FileInfo>, String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let base = files_dir(&app);
    let target = if dir_path.is_empty() {
        base.clone()
    } else {
        // Security: prevent path traversal
        let clean = dir_path.trim_start_matches('/').trim_start_matches('\\');
        base.join(clean)
    };

    let mut entries = Vec::new();
    let read_dir = fs::read_dir(&target).map_err(|e| format!("Cannot read directory '{}': {}", target.display(), e))?;

    for entry in read_dir {
        let entry = entry.map_err(|e| e.to_string())?;
        let metadata = entry.metadata().map_err(|e| e.to_string())?;
        let file_name = entry.file_name().to_string_lossy().to_string();

        // Skip hidden files and .files.md
        if file_name.starts_with('.') && file_name != ".files.md" {
            continue;
        }

        let rel_path = entry
            .path()
            .strip_prefix(&base)
            .unwrap_or(&entry.path())
            .to_string_lossy()
            .to_string()
            .replace('\\', "/");

        entries.push(FileInfo {
            name: file_name,
            path: rel_path,
            size: metadata.len(),
            modified_at: metadata
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| {
                    let secs = d.as_secs();
                    chrono::DateTime::from_timestamp(secs as i64, 0)
                        .unwrap_or_default()
                        .to_rfc3339()
                })
                .unwrap_or_default(),
            is_dir: metadata.is_dir(),
        });
    }

    // Sort: directories first, then files; alphabetical within each group
    entries.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });

    Ok(entries)
}

#[tauri::command]
pub fn read_file(app: tauri::AppHandle, file_path: String) -> Result<String, String> {
    let full_path = files_dir(&app).join(file_path.trim_start_matches('/'));
    fs::read_to_string(&full_path)
        .map_err(|e| format!("Cannot read '{}': {}", full_path.display(), e))
}

#[tauri::command]
pub fn write_file(app: tauri::AppHandle, file_path: String, content: String) -> Result<(), String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let full_path = files_dir(&app).join(file_path.trim_start_matches('/'));
    // Ensure parent directory exists
    if let Some(parent) = full_path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&full_path, content)
        .map_err(|e| format!("Cannot write '{}': {}", full_path.display(), e))
}

#[tauri::command]
pub fn create_file(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let path = if file_path.ends_with(".md") {
        file_path
    } else {
        format!("{}.md", file_path)
    };
    write_file(app, path, String::new())
}

#[tauri::command]
pub fn create_dir(app: tauri::AppHandle, dir_path: String) -> Result<(), String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let full_path = files_dir(&app).join(dir_path.trim_start_matches('/'));
    fs::create_dir_all(&full_path)
        .map_err(|e| format!("Cannot create directory '{}': {}", full_path.display(), e))
}

#[tauri::command]
pub fn delete_file(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let full_path = files_dir(&app).join(file_path.trim_start_matches('/'));
    if full_path.is_dir() {
        fs::remove_dir_all(&full_path)
            .map_err(|e| format!("Cannot delete directory '{}': {}", full_path.display(), e))
    } else {
        fs::remove_file(&full_path)
            .map_err(|e| format!("Cannot delete file '{}': {}", full_path.display(), e))
    }
}

#[tauri::command]
pub fn rename_file(app: tauri::AppHandle, old_path: String, new_path: String) -> Result<(), String> {
    let old_full = files_dir(&app).join(old_path.trim_start_matches('/'));
    let new_full = files_dir(&app).join(new_path.trim_start_matches('/'));
    if let Some(parent) = new_full.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::rename(&old_full, &new_full)
        .map_err(|e| format!("Cannot rename '{}' to '{}': {}", old_full.display(), new_full.display(), e))
}

#[tauri::command]
pub fn file_exists(app: tauri::AppHandle, file_path: String) -> Result<bool, String> {
    let full_path = files_dir(&app).join(file_path.trim_start_matches('/'));
    Ok(full_path.exists())
}

#[tauri::command]
pub fn get_app_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(app_dir(&app).to_string_lossy().to_string())
}
