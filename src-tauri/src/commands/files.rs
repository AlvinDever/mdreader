use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use super::workspace;

fn files_dir(app: &tauri::AppHandle) -> PathBuf {
    workspace::files_dir(app)
}

fn ensure_dirs(app: &tauri::AppHandle) -> std::io::Result<()> {
    fs::create_dir_all(files_dir(app))?;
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
    pub is_referenced: bool,
}

// ---- Commands ----

#[tauri::command]
pub fn list_directory(app: tauri::AppHandle, dir_path: String) -> Result<Vec<FileInfo>, String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let ref_map = super::references::load_references(&app).unwrap_or_default();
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

        let is_ref = ref_map.contains_key(&rel_path);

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
            is_referenced: is_ref,
        });
    }

    // Inject virtual entries from reference map (references with no physical file)
    let known_paths: std::collections::HashSet<String> = entries.iter().map(|e| e.path.clone()).collect();
    let dir_prefix = if dir_path.is_empty() {
        String::new()
    } else {
        format!("{}/", dir_path)
    };
    for (app_path, ref_info) in &ref_map {
        // Only inject references whose app_path is directly in this directory
        if !app_path.starts_with(&dir_prefix) {
            continue;
        }
        let relative = app_path.strip_prefix(&dir_prefix).unwrap_or(app_path);
        if relative.contains('/') {
            continue; // deeper in subdirectory, not direct child
        }
        if known_paths.contains(app_path.as_str()) {
            continue; // already has a physical file
        }
        // Fetch metadata from source to populate size and mtime
        let (size, modified_at) = match std::fs::metadata(&ref_info.source_path) {
            Ok(meta) => (
                meta.len(),
                meta.modified()
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| {
                        let secs = d.as_secs();
                        chrono::DateTime::from_timestamp(secs as i64, 0)
                            .unwrap_or_default()
                            .to_rfc3339()
                    })
                    .unwrap_or_default(),
            ),
            Err(_) => (0u64, String::new()),
        };
        entries.push(FileInfo {
            name: relative.to_string(),
            path: app_path.clone(),
            size,
            modified_at,
            is_dir: false,
            is_referenced: true,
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
    let clean = file_path.trim_start_matches('/');
    // Check reference map first — read from source path directly
    if let Ok(refs) = super::references::load_references(&app) {
        if let Some(info) = refs.get(clean) {
            return fs::read_to_string(&info.source_path)
                .map_err(|e| format!("Cannot read source '{}': {}", info.source_path, e));
        }
    }
    let full_path = files_dir(&app).join(clean);
    fs::read_to_string(&full_path)
        .map_err(|e| format!("Cannot read '{}': {}", full_path.display(), e))
}

#[tauri::command]
pub fn write_file(app: tauri::AppHandle, file_path: String, content: String) -> Result<(), String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    // Reject writes to referenced files
    if super::references::load_references(&app)?.contains_key(file_path.trim_start_matches('/')) {
        return Err("引用文件不可编辑".to_string());
    }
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
    let clean = file_path.trim_start_matches('/');
    let full_path = files_dir(&app).join(clean);

    if full_path.is_dir() {
        // Scan and remove child reference entries before deleting directory
        let mut refs = super::references::load_references(&app)?;
        let prefix = if clean.is_empty() {
            String::new()
        } else {
            format!("{}/", clean)
        };
        let child_keys: Vec<String> = refs
            .keys()
            .filter(|k| k.starts_with(&prefix))
            .cloned()
            .collect();
        if !child_keys.is_empty() {
            for k in &child_keys {
                refs.remove(k);
            }
            super::references::save_references(&app, &refs)?;
        }
        fs::remove_dir_all(&full_path)
            .map_err(|e| format!("Cannot delete directory '{}': {}", full_path.display(), e))
    } else {
        // Reject if referenced
        if super::references::load_references(&app)?.contains_key(clean) {
            return Err("引用文件不可删除".to_string());
        }
        fs::remove_file(&full_path)
            .map_err(|e| format!("Cannot delete file '{}': {}", full_path.display(), e))
    }
}

#[tauri::command]
pub fn rename_file(app: tauri::AppHandle, old_path: String, new_path: String) -> Result<(), String> {
    let old_clean = old_path.trim_start_matches('/');
    let new_clean = new_path.trim_start_matches('/');

    let old_full = files_dir(&app).join(old_clean);
    let new_full = files_dir(&app).join(new_clean);
    if let Some(parent) = new_full.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::rename(&old_full, &new_full)
        .map_err(|e| format!("Cannot rename '{}' to '{}': {}", old_full.display(), new_full.display(), e))?;

    // If the old path was a reference, update the reference map key to the new path
    let mut refs = super::references::load_references(&app)?;
    if let Some(info) = refs.remove(old_clean) {
        refs.insert(new_clean.to_string(), info);
        super::references::save_references(&app, &refs)?;
    }

    Ok(())
}

#[tauri::command]
pub fn file_exists(app: tauri::AppHandle, file_path: String) -> Result<bool, String> {
    let clean = file_path.trim_start_matches('/');
    let full_path = files_dir(&app).join(clean);
    if full_path.exists() {
        return Ok(true);
    }
    // Check reference map — source file may exist even if workspace copy doesn't
    if let Ok(refs) = super::references::load_references(&app) {
        if let Some(info) = refs.get(clean) {
            return Ok(PathBuf::from(&info.source_path).exists());
        }
    }
    Ok(false)
}

#[tauri::command]
pub fn get_app_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(workspace::files_dir(&app).to_string_lossy().to_string())
}
