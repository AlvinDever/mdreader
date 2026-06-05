use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use uuid::Uuid;

fn meta_dir(_app: &tauri::AppHandle) -> PathBuf {
    let home = dirs_next().unwrap_or_else(|| PathBuf::from("."));
    home.join(".mdreader").join("meta")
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

fn archives_file(app: &tauri::AppHandle) -> PathBuf {
    meta_dir(app).join("archives.json")
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SearchArchive {
    pub id: String,
    pub keywords: String,
    pub timestamp: String,  // ISO 8601
    pub count: usize,
}

const MAX_ARCHIVES: usize = 50;

fn load_archives(app: &tauri::AppHandle) -> Result<Vec<SearchArchive>, String> {
    let path = archives_file(app);
    if !path.exists() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_archives(app: &tauri::AppHandle, archives: &[SearchArchive]) -> Result<(), String> {
    fs::create_dir_all(meta_dir(app)).map_err(|e| e.to_string())?;
    let content = serde_json::to_string_pretty(archives).map_err(|e| e.to_string())?;
    fs::write(archives_file(app), content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_search_archive(app: tauri::AppHandle, keywords: String, count: usize) -> Result<Vec<SearchArchive>, String> {
    let mut archives = load_archives(&app)?;

    // Remove duplicate keywords
    archives.retain(|a| a.keywords != keywords);

    archives.push(SearchArchive {
        id: Uuid::new_v4().to_string(),
        keywords,
        timestamp: chrono::Utc::now().to_rfc3339(),
        count,
    });

    // Enforce max limit
    if archives.len() > MAX_ARCHIVES {
        archives = archives.split_off(archives.len() - MAX_ARCHIVES);
    }

    save_archives(&app, &archives)?;
    Ok(archives)
}

#[tauri::command]
pub fn list_search_archives(app: tauri::AppHandle) -> Result<Vec<SearchArchive>, String> {
    let mut archives = load_archives(&app)?;
    // Newest first
    archives.reverse();
    Ok(archives)
}

#[tauri::command]
pub fn delete_search_archive(app: tauri::AppHandle, archive_id: String) -> Result<Vec<SearchArchive>, String> {
    let mut archives = load_archives(&app)?;
    archives.retain(|a| a.id != archive_id);
    save_archives(&app, &archives)?;
    let mut result = archives;
    result.reverse();
    Ok(result)
}
