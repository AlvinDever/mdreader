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

#[tauri::command]
pub fn export_zip(app: tauri::AppHandle, output_path: String) -> Result<String, String> {
    let source_dir = files_dir(&app);

    if !source_dir.exists() {
        return Err("No files to export. The files directory is empty.".to_string());
    }

    let output = PathBuf::from(&output_path);

    let file = fs::File::create(&output)
        .map_err(|e| format!("Cannot create ZIP file '{}': {}", output.display(), e))?;

    let mut zip_writer = zip::ZipWriter::new(file);
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);

    // Add root MDReader directory entry
    zip_writer
        .add_directory("MDReader/", options)
        .map_err(|e| format!("Failed to add root directory: {}", e))?;

    let mut file_count = 0;
    add_dir_to_zip(
        &mut zip_writer,
        &source_dir,
        &source_dir,
        "MDReader/",
        options,
        &mut file_count,
    )
    .map_err(|e| e.to_string())?;

    zip_writer
        .finish()
        .map_err(|e| format!("Failed to finalize ZIP: {}", e))?;

    Ok(format!("Exported {} files to {}", file_count, output.display()))
}

fn add_dir_to_zip<W: Write + std::io::Seek>(
    zip: &mut zip::ZipWriter<W>,
    dir: &PathBuf,
    base: &PathBuf,
    prefix: &str,
    options: zip::write::SimpleFileOptions,
    count: &mut usize,
) -> zip::result::ZipResult<()> {
    use std::io::Read;

    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        let rel_path = path.strip_prefix(base).unwrap_or(&path);
        let zip_path = format!("{}{}", prefix, rel_path.to_string_lossy());

        if path.is_dir() {
            zip.add_directory(&format!("{}/", zip_path), options)?;
            add_dir_to_zip(zip, &path, base, prefix, options, count)?;
        } else {
            zip.start_file(&zip_path, options)?;
            let mut file = fs::File::open(&path)?;
            let mut buffer = Vec::new();
            file.read_to_end(&mut buffer)?;
            zip.write_all(&buffer)?;
            *count += 1;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn export_html(
    app: tauri::AppHandle,
    file_path: String,
    output_path: String,
    options: ExportHtmlOptions,
) -> Result<(), String> {
    let full_path = files_dir(&app).join(file_path.trim_start_matches('/'));
    let md_content =
        fs::read_to_string(&full_path).map_err(|e| format!("Cannot read file: {}", e))?;

    // Simple Markdown to HTML conversion
    let html_body = simple_md_to_html(&md_content);

    let css = if options.embed_css {
        r#"<style>
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; line-height: 1.8; color: #1A1A18; }
h1 { font-size: 1.8rem; border-bottom: 2px solid #E0E0DD; padding-bottom: 0.5rem; }
h2 { font-size: 1.4rem; margin-top: 1.5rem; }
h3 { font-size: 1.1rem; }
code { background: #F0F0ED; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
pre { background: #F8F8F7; padding: 1rem; border-radius: 8px; overflow-x: auto; }
pre code { background: none; padding: 0; }
blockquote { border-left: 3px solid #3B82F6; margin: 0; padding-left: 1rem; color: #8E8E88; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #E0E0DD; padding: 8px 12px; text-align: left; }
th { background: #F8F8F7; }
</style>"#.to_string()
    } else {
        String::new()
    };

    let toc = if options.generate_toc {
        generate_toc_html(&md_content)
    } else {
        String::new()
    };

    let html = format!(
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{title}</title>
{css}
</head>
<body>
{toc}
{body}
</body>
</html>"#,
        title = full_path.file_stem().unwrap_or_default().to_string_lossy(),
        css = css,
        toc = toc,
        body = html_body,
    );

    fs::write(&output_path, html)
        .map_err(|e| format!("Cannot write HTML file '{}': {}", output_path, e))?;

    Ok(())
}

#[derive(Debug, serde::Deserialize)]
pub struct ExportHtmlOptions {
    pub embed_css: bool,
    pub generate_toc: bool,
}

// ---- Simple Markdown to HTML (lightweight, no dependency) ----

fn simple_md_to_html(md: &str) -> String {
    let mut html = String::new();
    let mut in_code_block = false;
    let mut _code_lang = String::new();
    let mut code_content = String::new();

    for line in md.lines() {
        // Code blocks
        if line.starts_with("```") {
            if in_code_block {
                html.push_str("<pre><code>");
                html.push_str(&escape_html(&code_content));
                html.push_str("</code></pre>\n");
                code_content.clear();
                in_code_block = false;
            } else {
                in_code_block = true;
                _code_lang = line[3..].trim().to_string();
            }
            continue;
        }

        if in_code_block {
            if !code_content.is_empty() {
                code_content.push('\n');
            }
            code_content.push_str(line);
            continue;
        }

        // Headers
        if line.starts_with("### ") {
            html.push_str(&format!("<h3>{}</h3>\n", escape_html(&line[4..])));
        } else if line.starts_with("## ") {
            html.push_str(&format!("<h2>{}</h2>\n", escape_html(&line[3..])));
        } else if line.starts_with("# ") {
            html.push_str(&format!("<h1>{}</h1>\n", escape_html(&line[2..])));
        }
        // Unordered list
        else if line.starts_with("- ") || line.starts_with("* ") {
            html.push_str(&format!("<li>{}</li>\n", process_inline(&line[2..])));
        }
        // Blockquote
        else if line.starts_with("> ") {
            html.push_str(&format!("<blockquote>{}</blockquote>\n", process_inline(&line[2..])));
        }
        // Empty line
        else if line.trim().is_empty() {
            html.push('\n');
        }
        // Paragraph
        else {
            html.push_str(&format!("<p>{}</p>\n", process_inline(line)));
        }
    }

    // Wrap consecutive <li> in <ul>
    html = html
        .replace("</li>\n<li>", "</li>\n<li>")
        .replace("</li>\n\n<li>", "</li>\n</ul>\n\n<ul>\n<li>");
    // Simple approach: wrap all <li> groups
    let mut result = String::new();
    let mut in_list = false;
    for line in html.lines() {
        if line.starts_with("<li>") {
            if !in_list {
                result.push_str("<ul>\n");
                in_list = true;
            }
            result.push_str(line);
            result.push('\n');
        } else {
            if in_list {
                result.push_str("</ul>\n");
                in_list = false;
            }
            result.push_str(line);
            result.push('\n');
        }
    }
    if in_list {
        result.push_str("</ul>\n");
    }

    result
}

fn process_inline(text: &str) -> String {
    let mut result = escape_html(text);
    // Bold
    let mut processed = String::new();
    let _in_bold = false;
    for ch in result.chars() {
        // Manual bold processing
        processed.push(ch);
    }
    // Use regex-like approach for **bold** and `code`
    result = processed;
    result = bold_replace(&result);
    result = code_replace(&result);
    result
}

fn bold_replace(text: &str) -> String {
    let parts: Vec<&str> = text.split("**").collect();
    if parts.len() == 1 {
        return text.to_string();
    }
    let mut result = String::new();
    for (i, part) in parts.iter().enumerate() {
        if i % 2 == 1 {
            result.push_str(&format!("<strong>{}</strong>", part));
        } else {
            result.push_str(part);
        }
    }
    result
}

fn code_replace(text: &str) -> String {
    let parts: Vec<&str> = text.split('`').collect();
    if parts.len() == 1 {
        return text.to_string();
    }
    let mut result = String::new();
    for (i, part) in parts.iter().enumerate() {
        if i % 2 == 1 {
            result.push_str(&format!("<code>{}</code>", part));
        } else {
            result.push_str(part);
        }
    }
    result
}

fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn generate_toc_html(md: &str) -> String {
    let mut toc = String::from("<nav><h2>目录</h2><ul>\n");
    for line in md.lines() {
        if line.starts_with("## ") {
            let title = &line[3..];
            let anchor = title.to_lowercase().replace(' ', "-");
            toc.push_str(&format!("  <li><a href=\"#{}\">{}</a></li>\n", anchor, escape_html(title)));
        } else if line.starts_with("# ") {
            let title = &line[2..];
            let anchor = title.to_lowercase().replace(' ', "-");
            toc.push_str(&format!("  <li><a href=\"#{}\">{}</a></li>\n", anchor, escape_html(title)));
        }
    }
    toc.push_str("</ul></nav>\n");
    toc
}
