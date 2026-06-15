use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant, SystemTime};
use tauri::Manager;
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

// ---- Reference cache (avoids reloading references.json per-directory) ----

pub struct ReferenceCache {
    data: Mutex<Option<(Instant, PathBuf, ReferenceMap)>>,
}

impl ReferenceCache {
    pub fn new() -> Self {
        Self { data: Mutex::new(None) }
    }


    const TTL: Duration = Duration::from_secs(2);

    fn get(&self, key: &PathBuf) -> Option<ReferenceMap> {
        if let Some((ts, cached_key, map)) = self.data.lock().unwrap().as_ref() {
            if cached_key == key && ts.elapsed() < Self::TTL {
                return Some(map.clone());
            }
        }
        None
    }

    fn set(&self, key: PathBuf, map: ReferenceMap) {
        *self.data.lock().unwrap() = Some((Instant::now(), key, map));
    }

    fn invalidate(&self) {
        *self.data.lock().unwrap() = None;
    }
}

// ---- Path helpers ----

fn refs_file(app: &tauri::AppHandle) -> PathBuf {
    workspace::meta_dir(app).join("references.json")
}

pub fn load_references(app: &tauri::AppHandle) -> Result<ReferenceMap, String> {
    let path = refs_file(app);

    // Check cache first (short-lived, avoids per-directory I/O in buildFileTree)
    if let Some(cache) = app.try_state::<ReferenceCache>() {
        if let Some(cached) = cache.get(&path) {
            return Ok(cached);
        }
    }

    if !path.exists() {
        let map = HashMap::new();
        if let Some(cache) = app.try_state::<ReferenceCache>() {
            cache.set(path.clone(), map.clone());
        }
        return Ok(map);
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let map: ReferenceMap = serde_json::from_str(&content).map_err(|e| e.to_string())?;
    if let Some(cache) = app.try_state::<ReferenceCache>() {
        cache.set(path, map.clone());
    }
    Ok(map)
}

pub fn save_references(app: &tauri::AppHandle, map: &ReferenceMap) -> Result<(), String> {
    let meta = workspace::meta_dir(app);
    fs::create_dir_all(&meta).map_err(|e| e.to_string())?;
    let content = serde_json::to_string_pretty(map).map_err(|e| e.to_string())?;
    fs::write(refs_file(app), content).map_err(|e| e.to_string())?;
    // Invalidate cache after write
    if let Some(cache) = app.try_state::<ReferenceCache>() {
        cache.invalidate();
    }
    Ok(())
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

    // Handle filename conflicts: use original name, add YYYYMMDDHHmmss suffix if conflict
    let target = if target_dir.join(&file_name).exists() {
        let stem = source.file_stem().unwrap_or_default().to_string_lossy();
        let ts = chrono::Utc::now().format("%Y%m%d%H%M%S");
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
pub fn convert_reference(app: tauri::AppHandle, file_path: String) -> Result<String, String> {
    let mut refs = load_references(&app)?;
    if !refs.contains_key(&file_path) {
        return Err("该文件不是引用文件".to_string());
    }
    refs.remove(&file_path);
    save_references(&app, &refs)?;

    // Rename file with MMDDHHmmss timestamp suffix
    let full = workspace::files_dir(&app).join(&file_path);
    let stem = full.file_stem().unwrap_or_default().to_string_lossy();
    let ext = full.extension().unwrap_or_default().to_string_lossy();
    let ts = chrono::Utc::now().format("%m%d%H%M%S");
    let new_name = if ext.is_empty() {
        format!("{}_{}.md", stem, ts)
    } else {
        format!("{}_{}.{}", stem, ts, ext)
    };
    let new_full = full.parent().unwrap_or(&full).join(&new_name);
    fs::rename(&full, &new_full).map_err(|e| format!("重命名失败: {}", e))?;

    let new_rel = new_full
        .strip_prefix(workspace::files_dir(&app))
        .unwrap_or(&new_full)
        .to_string_lossy()
        .to_string()
        .replace('\\', "/");

    Ok(new_rel)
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
    const CHUNK_SIZE: usize = 10;
    let (tx, rx) = mpsc::channel();
    let timeout = Duration::from_secs(1);

    for chunk in entries.chunks(CHUNK_SIZE) {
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
