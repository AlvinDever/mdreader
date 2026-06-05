use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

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

fn tags_file(app: &tauri::AppHandle) -> PathBuf {
    meta_dir(app).join("tags.json")
}

fn load_tags(app: &tauri::AppHandle) -> Result<HashMap<String, Vec<String>>, String> {
    let path = tags_file(app);
    if !path.exists() {
        return Ok(HashMap::new());
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_tags(app: &tauri::AppHandle, tags: &HashMap<String, Vec<String>>) -> Result<(), String> {
    fs::create_dir_all(meta_dir(app)).map_err(|e| e.to_string())?;
    let content = serde_json::to_string_pretty(tags).map_err(|e| e.to_string())?;
    fs::write(tags_file(app), content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_tags(app: tauri::AppHandle, file_path: String) -> Result<Vec<String>, String> {
    let tags = load_tags(&app)?;
    Ok(tags.get(&file_path).cloned().unwrap_or_default())
}

#[tauri::command]
pub fn set_tags(app: tauri::AppHandle, file_path: String, tag_list: Vec<String>) -> Result<(), String> {
    let mut tags = load_tags(&app)?;
    if tag_list.is_empty() {
        tags.remove(&file_path);
    } else {
        // Deduplicate
        let mut unique = tag_list;
        unique.sort();
        unique.dedup();
        tags.insert(file_path, unique);
    }
    save_tags(&app, &tags)
}

#[tauri::command]
pub fn get_all_tags(app: tauri::AppHandle) -> Result<HashMap<String, Vec<String>>, String> {
    load_tags(&app)
}

#[tauri::command]
pub fn build_tag_index(app: tauri::AppHandle) -> Result<HashMap<String, Vec<String>>, String> {
    // Reverse index: tag → list of file paths
    let all_tags = load_tags(&app)?;
    let mut index: HashMap<String, Vec<String>> = HashMap::new();
    for (file_path, file_tags) in &all_tags {
        for tag in file_tags {
            index.entry(tag.clone()).or_default().push(file_path.clone());
        }
    }
    // Sort file lists for determinism
    for files in index.values_mut() {
        files.sort();
    }
    Ok(index)
}
