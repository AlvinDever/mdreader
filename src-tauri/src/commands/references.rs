use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::mpsc;
use std::time::{Duration, SystemTime};
use super::workspace;

// ---- Types ----

pub type ReferenceMap = HashMap<String, ReferenceInfo>;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ReferenceInfo {
    pub source_path: String,
    pub source_modified_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ReferenceCheckResult {
    pub path: String,
    pub is_updated: bool,
    pub is_missing: bool,
}

// ---- Path helpers ----

fn refs_file(app: &tauri::AppHandle) -> PathBuf {
    workspace::meta_dir(app).join("references.json")
}

pub fn load_references(app: &tauri::AppHandle) -> Result<ReferenceMap, String> {
    let path = refs_file(app);
    if !path.exists() {
        return Ok(HashMap::new());
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

pub fn save_references(app: &tauri::AppHandle, map: &ReferenceMap) -> Result<(), String> {
    let meta = workspace::meta_dir(app);
    fs::create_dir_all(&meta).map_err(|e| e.to_string())?;
    let content = serde_json::to_string_pretty(map).map_err(|e| e.to_string())?;
    fs::write(refs_file(app), content).map_err(|e| e.to_string())
}

// ---- Commands ----

#[tauri::command]
pub fn add_reference(
    app: tauri::AppHandle,
    source_path: String,
    target_subdir: String,
) -> Result<String, String> {
    let source = PathBuf::from(&source_path);

    // Validate
    if !source.exists() {
        return Err("源文件不存在".to_string());
    }
    if source.extension().and_then(|e| e.to_str()) != Some("md") {
        return Err("只支持引用 .md 文件".to_string());
    }

    let file_name = source
        .file_name()
        .ok_or("Invalid source path")?
        .to_string_lossy()
        .to_string();

    let target_dir = if target_subdir.is_empty() {
        workspace::files_dir(&app)
    } else {
        workspace::files_dir(&app).join(target_subdir.trim_start_matches('/'))
    };
    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    // Handle filename conflicts
    let target = if target_dir.join(&file_name).exists() {
        let stem = source.file_stem().unwrap_or_default().to_string_lossy();
        let ts = chrono::Utc::now().format("%Y%m%d_%H%M%S");
        target_dir.join(format!("{}_{}.md", stem, ts))
    } else {
        target_dir.join(&file_name)
    };

    // Record source mtime before copy
    let mtime = source
        .metadata()
        .ok()
        .and_then(|m| m.modified().ok())
        .map(|t| {
            let secs = t
                .duration_since(SystemTime::UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs();
            chrono::DateTime::from_timestamp(secs as i64, 0)
                .unwrap_or_default()
                .to_rfc3339()
        })
        .unwrap_or_default();

    // Copy to workspace
    fs::copy(&source, &target)
        .map_err(|e| format!("复制文件失败: {}", e))?;

    let rel_path = target
        .strip_prefix(workspace::files_dir(&app))
        .unwrap_or(&target)
        .to_string_lossy()
        .to_string()
        .replace('\\', "/");

    // Record tracking entry
    let mut refs = load_references(&app)?;
    refs.insert(
        rel_path.clone(),
        ReferenceInfo {
            source_path: source_path,
            source_modified_at: mtime,
        },
    );
    save_references(&app, &refs)?;

    Ok(rel_path)
}

#[tauri::command]
pub fn convert_reference(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let mut refs = load_references(&app)?;
    if !refs.contains_key(&file_path) {
        return Err("该文件不是引用文件".to_string());
    }
    refs.remove(&file_path);
    save_references(&app, &refs)
}

#[tauri::command]
pub fn delete_reference(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let mut refs = load_references(&app)?;
    if !refs.contains_key(&file_path) {
        return Err("该文件不是引用文件".to_string());
    }
    // Delete workspace copy
    let full = workspace::files_dir(&app).join(&file_path);
    if full.exists() {
        fs::remove_file(&full).map_err(|e| e.to_string())?;
    }
    refs.remove(&file_path);
    save_references(&app, &refs)
}

#[tauri::command]
pub fn check_references(app: tauri::AppHandle) -> Result<Vec<ReferenceCheckResult>, String> {
    let refs = load_references(&app)?;
    if refs.is_empty() {
        return Ok(Vec::new());
    }

    let entries: Vec<(String, ReferenceInfo)> = refs.into_iter().collect();
    let chunk_size = entries.len().div_ceil(10).max(1);
    let (tx, rx) = mpsc::channel();
    let timeout = Duration::from_secs(1);

    for chunk in entries.chunks(chunk_size) {
        let chunk: Vec<(String, ReferenceInfo)> = chunk.to_vec();
        let tx = tx.clone();
        std::thread::spawn(move || {
            for (path, info) in &chunk {
                let result = match std::fs::metadata(&info.source_path) {
                    Ok(meta) => {
                        let current_mtime = meta
                            .modified()
                            .ok()
                            .map(|t| {
                                let secs = t
                                    .duration_since(SystemTime::UNIX_EPOCH)
                                    .unwrap_or_default()
                                    .as_secs();
                                chrono::DateTime::from_timestamp(secs as i64, 0)
                                    .unwrap_or_default()
                                    .to_rfc3339()
                            })
                            .unwrap_or_default();
                        ReferenceCheckResult {
                            path: path.clone(),
                            is_updated: current_mtime > info.source_modified_at,
                            is_missing: false,
                        }
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                        ReferenceCheckResult {
                            path: path.clone(),
                            is_updated: false,
                            is_missing: true,
                        }
                    }
                    Err(_) => ReferenceCheckResult {
                        path: path.clone(),
                        is_updated: false,
                        is_missing: false,
                    },
                };
                tx.send(result).ok();
            }
        });
    }
    drop(tx);

    let mut results = Vec::new();
    while let Ok(result) = rx.recv_timeout(timeout) {
        results.push(result);
    }
    // Collect any stragglers
    while let Ok(result) = rx.try_recv() {
        results.push(result);
    }

    Ok(results)
}

#[tauri::command]
pub fn get_reference_info(
    app: tauri::AppHandle,
    file_path: String,
) -> Result<Option<ReferenceInfo>, String> {
    let refs = load_references(&app)?;
    Ok(refs.get(&file_path).cloned())
}
