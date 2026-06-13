use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use super::workspace;

fn meta_dir(app: &tauri::AppHandle) -> PathBuf {
    workspace::meta_dir(app)
}

fn references_file(app: &tauri::AppHandle) -> PathBuf {
    meta_dir(app).join("references.json")
}

pub fn load_references(app: &tauri::AppHandle) -> Result<HashMap<String, serde_json::Value>, String> {
    let path = references_file(app);
    if !path.exists() {
        return Ok(HashMap::new());
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

pub fn save_references(app: &tauri::AppHandle, refs: &HashMap<String, serde_json::Value>) -> Result<(), String> {
    fs::create_dir_all(meta_dir(app)).map_err(|e| e.to_string())?;
    let content = serde_json::to_string_pretty(refs).map_err(|e| e.to_string())?;
    fs::write(references_file(app), content).map_err(|e| e.to_string())
}
