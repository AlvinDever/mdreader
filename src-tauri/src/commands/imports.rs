use std::fs;
use std::io::Write;
use std::path::PathBuf;
fn files_dir(_app: &tauri::AppHandle) -> PathBuf {
    let home = dirs_next().unwrap_or_else(|| PathBuf::from("."));
    home.join(".mdreader").join("files")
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
    Ok(())
}

#[tauri::command]
pub fn import_file(app: tauri::AppHandle, source_path: String, target_subdir: String) -> Result<String, String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let source = PathBuf::from(&source_path);
    let file_name = source
        .file_name()
        .ok_or("Invalid source file path")?
        .to_string_lossy()
        .to_string();

    let target_dir = if target_subdir.is_empty() {
        files_dir(&app)
    } else {
        files_dir(&app).join(target_subdir.trim_start_matches('/'))
    };

    fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

    let target = target_dir.join(&file_name);

    // Handle duplicate filenames
    let target = if target.exists() {
        let stem = source.file_stem().unwrap_or_default().to_string_lossy();
        let ext = source.extension().unwrap_or_default().to_string_lossy();
        let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
        if ext.is_empty() {
            target_dir.join(format!("{}_{}", stem, timestamp))
        } else {
            target_dir.join(format!("{}_{}.{}", stem, timestamp, ext))
        }
    } else {
        target
    };

    fs::copy(&source, &target)
        .map_err(|e| format!("Failed to import '{}': {}", source.display(), e))?;

    // Return relative path
    let rel_path = target
        .strip_prefix(files_dir(&app))
        .unwrap_or(&target)
        .to_string_lossy()
        .to_string()
        .replace('\\', "/");

    Ok(rel_path)
}

#[tauri::command]
pub async fn fetch_url(app: tauri::AppHandle, url: String, file_name: String) -> Result<String, String> {
    ensure_dirs(&app).map_err(|e| e.to_string())?;
    let target = files_dir(&app).join(&file_name);

    // Use the tauri shell plugin to make an HTTP request
    let response = reqwest::get(&url)
        .await
        .map_err(|e| format!("Failed to fetch URL: {}", e))?;

    let content = response
        .text()
        .await
        .map_err(|e| format!("Failed to read response: {}", e))?;

    let mut file = fs::File::create(&target)
        .map_err(|e| format!("Failed to create file: {}", e))?;

    file.write_all(content.as_bytes())
        .map_err(|e| format!("Failed to write file: {}", e))?;

    Ok(target
        .strip_prefix(files_dir(&app))
        .unwrap_or(&target)
        .to_string_lossy()
        .to_string()
        .replace('\\', "/"))
}
