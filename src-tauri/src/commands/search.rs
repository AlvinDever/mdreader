use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use super::workspace;

fn files_dir(app: &tauri::AppHandle) -> PathBuf {
    workspace::files_dir(app)
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SearchIndexEntry {
    pub name: String,
    pub path: String,
    pub content_preview: String, // first 10KB of content for indexing
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SearchResult {
    pub name: String,
    pub path: String,
    pub score: usize,
    pub snippet: String,
    pub matched_in_filename: bool,
}

const MAX_CONTENT_PREVIEW: usize = 10_240; // 10KB per file for indexing

/// Walk the files directory and return all .md files with content previews.
/// This data is sent to the frontend for MiniSearch indexing.
#[tauri::command]
pub fn build_search_index(app: tauri::AppHandle) -> Result<Vec<SearchIndexEntry>, String> {
    let base = files_dir(&app);
    if !base.exists() {
        return Ok(Vec::new());
    }

    let mut entries = Vec::new();

    for entry in walkdir::WalkDir::new(&base)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        let path = entry.path();
        if path.is_file() {
            let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
            if ext.eq_ignore_ascii_case("md") {
                let rel_path = path
                    .strip_prefix(&base)
                    .unwrap_or(path)
                    .to_string_lossy()
                    .to_string()
                    .replace('\\', "/");

                let name = path
                    .file_name()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_string();

                // Read up to MAX_CONTENT_PREVIEW bytes for indexing
                // Must truncate at a UTF-8 char boundary to avoid panics
                let content_preview = fs::read_to_string(path)
                    .map(|s| {
                        if s.len() > MAX_CONTENT_PREVIEW {
                            let truncated = &s.as_bytes()[..MAX_CONTENT_PREVIEW];
                            let valid_end = std::str::from_utf8(truncated)
                                .map(|_| MAX_CONTENT_PREVIEW)
                                .unwrap_or_else(|e| e.valid_up_to());
                            s[..valid_end].to_string()
                        } else {
                            s
                        }
                    })
                    .unwrap_or_default();

                entries.push(SearchIndexEntry {
                    name,
                    path: rel_path,
                    content_preview,
                });
            }
        }
    }

    Ok(entries)
}

/// Simple server-side search fallback (used when MiniSearch is unavailable or for verification).
/// Searches file names and content previews with AND logic.
#[tauri::command]
pub fn search_files(
    app: tauri::AppHandle,
    keywords: Vec<String>,
) -> Result<Vec<SearchResult>, String> {
    let entries = build_search_index(app)?;
    if keywords.is_empty() {
        return Ok(Vec::new());
    }

    let lower_keywords: Vec<String> = keywords.iter().map(|k| k.to_lowercase()).collect();
    let mut results = Vec::new();

    for entry in &entries {
        let mut score: usize = 0;
        let mut all_matched = true;
        let lower_name = entry.name.to_lowercase();
        let lower_content = entry.content_preview.to_lowercase();

        for kw in &lower_keywords {
            let mut kw_matched = false;

            // Filename exact match (highest weight)
            let name_stem = lower_name.strip_suffix(".md").unwrap_or(&lower_name);
            if name_stem == kw.as_str() {
                score += 100;
                kw_matched = true;
            }
            // Filename partial match
            else if lower_name.contains(kw.as_str()) {
                score += 50;
                kw_matched = true;
            }
            // Content match
            else if lower_content.contains(kw.as_str()) {
                let count = lower_content.matches(kw.as_str()).count();
                score += count.min(10);
                kw_matched = true;
            }

            if !kw_matched {
                all_matched = false;
                break;
            }
        }

        if all_matched {
            let snippet = generate_snippet(&entry.content_preview, &lower_keywords);
            results.push(SearchResult {
                name: entry.name.clone(),
                path: entry.path.clone(),
                score,
                snippet,
                matched_in_filename: lower_keywords.iter().any(|kw| lower_name.contains(kw)),
            });
        }
    }

    // Sort by score descending
    results.sort_by(|a, b| b.score.cmp(&a.score));
    Ok(results)
}

fn generate_snippet(content: &str, keywords: &[String]) -> String {
    let lower = content.to_lowercase();
    let mut best_pos = content.len();

    for kw in keywords {
        if let Some(pos) = lower.find(kw) {
            if pos < best_pos {
                best_pos = pos;
            }
        }
    }

    if best_pos >= content.len() {
        best_pos = 0;
    }

    let start = if best_pos > 30 { best_pos - 30 } else { 0 };
    let end = (best_pos + 80).min(content.len());

    let prefix = if start > 0 { "..." } else { "" };
    let suffix = if end < content.len() { "..." } else { "" };

    format!("{}{}{}", prefix, &content[start..end], suffix)
}
