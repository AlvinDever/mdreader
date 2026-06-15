use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

/// Managed state: the currently active workspace name (in-memory cache).
/// Persisted to disk so it survives restarts.
pub struct ActiveWorkspace(pub Mutex<Option<String>>);

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WorkspaceInfo {
    pub name: String,
    pub file_count: usize,
}

// ---- Path helpers ----

pub fn app_dir() -> PathBuf {
    let home = dirs_next().unwrap_or_else(|| PathBuf::from("."));
    home.join(".mdreader")
}

pub fn dirs_next() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        std::env::var("USERPROFILE").ok().map(PathBuf::from)
    }
    #[cfg(not(target_os = "windows"))]
    {
        std::env::var("HOME").ok().map(PathBuf::from)
    }
}

fn workspace_dir(name: &str) -> PathBuf {
    app_dir().join("workspaces").join(name)
}

fn active_workspace_file() -> PathBuf {
    app_dir().join("meta").join("active_workspace.json")
}

fn workspace_order_file() -> PathBuf {
    app_dir().join("meta").join("workspace_order.json")
}

/// Resolve files directory for the active workspace (from managed state cache).
pub fn files_dir(app: &tauri::AppHandle) -> PathBuf {
    let base = app_dir();
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        if let Some(ref ws) = *state.0.lock().unwrap() {
            return base.join("workspaces").join(ws);
        }
    }
    base.join("files")
}

/// Resolve workspace-scoped meta directory for tags / archives.
pub fn meta_dir(app: &tauri::AppHandle) -> PathBuf {
    let base = app_dir();
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        if let Some(ref ws) = *state.0.lock().unwrap() {
            return base.join("workspaces").join(ws).join(".meta");
        }
    }
    base.join("meta")
}

/// Ensure Default workspace exists. On first run, migrate legacy `files/` if present.
fn ensure_default_workspace() -> Result<(), String> {
    let ws_root = app_dir().join("workspaces");
    let default_dir = ws_root.join("Default");
    if default_dir.exists() {
        return Ok(());
    }

    fs::create_dir_all(&ws_root).map_err(|e| e.to_string())?;

    let legacy_files = app_dir().join("files");
    if legacy_files.exists() {
        // Migrate legacy files/ to Default workspace
        fs::rename(&legacy_files, &default_dir).map_err(|e| e.to_string())?;
    } else {
        fs::create_dir_all(&default_dir).map_err(|e| e.to_string())?;
    }

    // Create .meta inside the Default workspace
    fs::create_dir_all(default_dir.join(".meta")).ok();
    Ok(())
}

fn persist_active_workspace(name: &Option<String>) {
    let path = active_workspace_file();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).ok();
    }
    if let Ok(content) = serde_json::to_string(name) {
        fs::write(&path, content).ok();
    }
}

fn load_persisted_active_workspace() -> Option<String> {
    let path = active_workspace_file();
    if path.exists() {
        fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or(Some("Default".to_string()))
    } else {
        Some("Default".to_string())
    }
}

// ---- Workspace CRUD commands ----

#[tauri::command]
pub fn list_workspaces(_app: tauri::AppHandle) -> Result<Vec<WorkspaceInfo>, String> {
    ensure_default_workspace()?;

    let ws_dir = app_dir().join("workspaces");
    let mut workspaces = Vec::new();
    for entry in fs::read_dir(&ws_dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        if entry.path().is_dir() {
            if let Some(name) = entry.file_name().to_str() {
                if !name.starts_with('.') {
                    let file_count = count_md_files(&entry.path());
                    workspaces.push(WorkspaceInfo {
                        name: name.to_string(),
                        file_count,
                    });
                }
            }
        }
    }

    // Apply custom order (from workspace_order.json) with "Default" always pinned first
    let order = load_workspace_order();
    if !order.is_empty() {
        let mut ordered: Vec<WorkspaceInfo> = Vec::new();
        // Default always first
        if let Some(idx) = workspaces.iter().position(|w| w.name == "Default") {
            ordered.push(workspaces.remove(idx));
        }
        // Append in custom order
        for name in &order {
            if let Some(idx) = workspaces.iter().position(|w| &w.name == name) {
                if workspaces[idx].name != "Default" {
                    ordered.push(workspaces.remove(idx));
                }
            }
        }
        // Append any remaining (new workspaces not yet in order)
        ordered.extend(workspaces);
        workspaces = ordered;
    } else {
        // Fallback: "Default" first, then alphabetical
        workspaces.sort_by(|a, b| {
            if a.name == "Default" {
                std::cmp::Ordering::Less
            } else if b.name == "Default" {
                std::cmp::Ordering::Greater
            } else {
                a.name.to_lowercase().cmp(&b.name.to_lowercase())
            }
        });
    }

    Ok(workspaces)
}

fn count_md_files(dir: &PathBuf) -> usize {
    let mut count = 0;
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                if !path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .map_or(false, |n| n.starts_with('.'))
                {
                    count += count_md_files(&path);
                }
            } else if path.extension().and_then(|e| e.to_str()) == Some("md") {
                count += 1;
            }
        }
    }
    count
}

#[tauri::command]
pub fn create_workspace(_app: tauri::AppHandle, name: String) -> Result<WorkspaceInfo, String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("工作区名称不能为空".to_string());
    }
    if name.len() > 50 {
        return Err("工作区名称不能超过50个字符".to_string());
    }
    if !name
        .chars()
        .all(|c| c.is_alphanumeric() || c == '-' || c == '_' || c == ' ')
    {
        return Err("工作区名称只能包含字母、数字、空格、连字符和下划线".to_string());
    }

    let ws_dir = workspace_dir(&name);
    if ws_dir.exists() {
        return Err("工作区已存在".to_string());
    }
    fs::create_dir_all(&ws_dir).map_err(|e| e.to_string())?;

    Ok(WorkspaceInfo {
        name,
        file_count: 0,
    })
}

#[tauri::command]
pub fn delete_workspace(app: tauri::AppHandle, name: String) -> Result<(), String> {
    if name == "Default" {
        return Err("不能删除 Default 工作区".to_string());
    }

    let ws_dir = workspace_dir(&name);
    if !ws_dir.exists() {
        return Err("工作区不存在".to_string());
    }

    // Prevent deletion of workspaces with files
    if count_md_files(&ws_dir) > 0 {
        return Err("工作区中有文件，不能删除".to_string());
    }
    // Also check if there are non-.md files or subdirectories
    if has_any_content(&ws_dir) {
        return Err("工作区中有文件，不能删除".to_string());
    }

    // Clear active workspace if it's the one being deleted
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        let mut guard = state.0.lock().unwrap();
        if guard.as_ref() == Some(&name) {
            *guard = Some("Default".to_string());
            persist_active_workspace(&guard);
        }
    }

    fs::remove_dir_all(&ws_dir).map_err(|e| e.to_string())?;
    Ok(())
}

/// Check if directory contains anything other than .meta/
fn has_any_content(dir: &PathBuf) -> bool {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
            if name != ".meta" {
                return true;
            }
        }
    }
    false
}

#[tauri::command]
pub fn rename_workspace(app: tauri::AppHandle, old_name: String, new_name: String) -> Result<(), String> {
    let new_name = new_name.trim().to_string();
    if new_name.is_empty() {
        return Err("工作区名称不能为空".to_string());
    }
    if new_name.len() > 50 {
        return Err("工作区名称不能超过50个字符".to_string());
    }
    if !new_name
        .chars()
        .all(|c| c.is_alphanumeric() || c == '-' || c == '_' || c == ' ')
    {
        return Err("工作区名称只能包含字母、数字、空格、连字符和下划线".to_string());
    }

    let old_dir = workspace_dir(&old_name);
    let new_dir = workspace_dir(&new_name);

    if !old_dir.exists() {
        return Err("工作区不存在".to_string());
    }
    if new_dir.exists() {
        return Err("目标名称已存在".to_string());
    }

    fs::rename(&old_dir, &new_dir).map_err(|e| e.to_string())?;

    // If renaming away from "Default", auto-recreate a new empty Default
    if old_name == "Default" {
        let default_dir = workspace_dir("Default");
        fs::create_dir_all(&default_dir).map_err(|e| e.to_string())?;
    }

    // Update active workspace reference if needed
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        let mut guard = state.0.lock().unwrap();
        if guard.as_ref() == Some(&old_name) {
            *guard = Some(new_name);
            persist_active_workspace(&guard);
        }
    }

    Ok(())
}

#[tauri::command]
pub fn get_active_workspace(app: tauri::AppHandle) -> Result<Option<String>, String> {
    // In-memory state takes precedence
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        let guard = state.0.lock().unwrap();
        if guard.is_some() {
            return Ok(guard.clone());
        }
    }
    // Fall back to persisted state (survives restarts)
    Ok(load_persisted_active_workspace())
}

fn load_workspace_order() -> Vec<String> {
    let path = workspace_order_file();
    if path.exists() {
        fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    } else {
        Vec::new()
    }
}

#[tauri::command]
pub fn get_workspace_order() -> Result<Vec<String>, String> {
    Ok(load_workspace_order())
}

#[tauri::command]
pub fn save_workspace_order(order: Vec<String>) -> Result<(), String> {
    let path = workspace_order_file();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let content = serde_json::to_string(&order).map_err(|e| e.to_string())?;
    fs::write(&path, content).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn set_active_workspace(app: tauri::AppHandle, name: Option<String>) -> Result<(), String> {
    if let Some(state) = app.try_state::<ActiveWorkspace>() {
        *state.0.lock().unwrap() = name.clone();
    }
    // Persist to disk
    persist_active_workspace(&name);
    Ok(())
}
