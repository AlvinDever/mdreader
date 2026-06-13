# 引用文件机制 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现引用文件功能 — 外部 `.md` 文件只读引用，跟踪源文件更新，支持转为本地文件

**Architecture:** Rust 端新增 `references.rs` 命令模块，references.json 作为追踪表。前端通过 IPC 包装 + AppContext actions + FileTree/Editor UI 条件渲染实现

**Tech Stack:** Rust (std::thread 并行 stat) + TypeScript React 19 + Tauri v2 IPC

---

### Task 1: Rust — commands/references.rs 新建

**Files:**
- Create: `src-tauri/src/commands/references.rs`

- [ ] **Step 1: 创建 files/references.rs，包含数据结构、helper、5 个命令**

```rust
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

fn load_references(app: &tauri::AppHandle) -> Result<ReferenceMap, String> {
    let path = refs_file(app);
    if !path.exists() {
        return Ok(HashMap::new());
    }
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_references(app: &tauri::AppHandle, map: &ReferenceMap) -> Result<(), String> {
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
```

- [ ] **Step 2: 验证 Rust 编译**

```bash
cd src-tauri && cargo build 2>&1
```
Expected: 编译成功（但因尚未注册模块，会报 unused warning — 正常）

---

### Task 2: Rust — commands/files.rs 修改

**Files:**
- Modify: `src-tauri/src/commands/files.rs`

- [ ] **Step 1: FileInfo 添加 is_referenced 字段**

在 `FileInfo` struct 中 `is_dir` 后添加：

```rust
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FileInfo {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub modified_at: String,
    pub is_dir: bool,
    pub is_referenced: bool,   // NEW
}
```

- [ ] **Step 2: 在 list_directory 中设置 is_referenced**

在 `list_directory` 函数中，`ensure_dirs` 之后、遍历目录之前，加载 references.json：

```rust
use super::references;
use std::collections::HashMap;

// In list_directory, after ensure_dirs:
let ref_map = references::load_references(&app).unwrap_or_default();

// In the entry loop, after building the rel_path:
let is_referenced = ref_map.contains_key(&rel_path);

entries.push(FileInfo {
    name: file_name,
    path: rel_path,
    size: metadata.len(),
    modified_at: /* existing code */,
    is_dir: metadata.is_dir(),
    is_referenced,   // NEW
});
```

- [ ] **Step 3: write_file 拒绝引用文件**

在 `write_file` 函数开头添加：

```rust
#[tauri::command]
pub fn write_file(app: tauri::AppHandle, file_path: String, content: String) -> Result<(), String> {
    let clean_path = file_path.trim_start_matches('/');
    // Reject writes to referenced files
    if references::load_references(&app)?.contains_key(clean_path) {
        return Err("引用文件不可编辑".to_string());
    }
    // ... existing code
}
```

- [ ] **Step 4: delete_file 拒绝引用文件 + 目录清理**

在 `delete_file` 中，区分文件和目录：

```rust
#[tauri::command]
pub fn delete_file(app: tauri::AppHandle, file_path: String) -> Result<(), String> {
    let clean = file_path.trim_start_matches('/');
    let full_path = files_dir(&app).join(clean);

    if full_path.is_dir() {
        // Scan and remove child reference entries
        let mut refs = references::load_references(&app)?;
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
            references::save_references(&app, &refs)?;
        }
        fs::remove_dir_all(&full_path)
            .map_err(|e| format!("Cannot delete directory '{}': {}", full_path.display(), e))
    } else {
        // Reject if referenced
        if references::load_references(&app)?.contains_key(clean) {
            return Err("引用文件不可删除".to_string());
        }
        fs::remove_file(&full_path)
            .map_err(|e| format!("Cannot delete file '{}': {}", full_path.display(), e))
    }
}
```

- [ ] **Step 5: rename_file 拒绝引用文件**

在 `rename_file` 开头添加：

```rust
#[tauri::command]
pub fn rename_file(app: tauri::AppHandle, old_path: String, new_path: String) -> Result<(), String> {
    let clean_old = old_path.trim_start_matches('/');
    if references::load_references(&app)?.contains_key(clean_old) {
        return Err("引用文件不可重命名".to_string());
    }
    // ... existing code
}
```

---

### Task 3: Rust — Wiring (mod.rs + lib.rs)

**Files:**
- Modify: `src-tauri/src/commands/mod.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: mod.rs 添加 references 模块**

在 `src-tauri/src/commands/mod.rs` 末尾添加：

```rust
pub mod references;
```

- [ ] **Step 2: lib.rs 导入并注册 5 个 commands**

在 `lib.rs` 的 import 区域，workspace imports 之后添加：

```rust
use commands::references::{
    add_reference, check_references, convert_reference, delete_reference, get_reference_info,
};
```

在 `invoke_handler` 宏中，workspace commands 之后添加：

```rust
// References
add_reference,
convert_reference,
delete_reference,
check_references,
get_reference_info,
```

- [ ] **Step 3: 验证编译**

```bash
cd src-tauri && cargo build 2>&1
```
Expected: 编译成功

---

### Task 4: Frontend — models.ts + FileManager.ts

**Files:**
- Modify: `src/core/models.ts`
- Modify: `src/core/FileManager.ts`

- [ ] **Step 1: models.ts 添加新类型 + 扩展现有类型**

在 `src/core/models.ts` 末尾添加：

```typescript
/** Reference file tracking info */
export interface ReferenceInfo {
  source_path: string
  source_modified_at: string
}

/** Result from check_references command */
export interface ReferenceCheckResult {
  path: string
  is_updated: boolean
  is_missing: boolean
}
```

在 `FileInfo` 接口中添加字段：

```typescript
export interface FileInfo {
  name: string
  path: string
  size: number
  modified_at: string
  is_dir: boolean
  is_referenced: boolean   // NEW
}
```

在 `TreeNode` 接口中添加字段：

```typescript
export interface TreeNode {
  name: string
  path: string
  is_dir: boolean
  is_virtual: boolean
  children: TreeNode[]
  file_count?: number
  expanded?: boolean
  is_referenced: boolean           // NEW
  is_referenced_updated: boolean   // NEW
  is_referenced_missing: boolean   // NEW
}
```

- [ ] **Step 2: FileManager.listDirectoryNodes 映射 is_referenced**

修改 `src/core/FileManager.ts` 中的 `listDirectoryNodes`:

```typescript
async listDirectoryNodes(dirPath: string = ''): Promise<TreeNode[]> {
    const files = await listDirectory(dirPath)
    return files.map((f: FileInfo) => ({
      name: f.name,
      path: f.path,
      is_dir: f.is_dir,
      is_virtual: false,
      children: [],
      file_count: undefined,
      expanded: false,
      is_referenced: f.is_referenced ?? false,
      is_referenced_updated: false,
      is_referenced_missing: false,
    }))
  }
```

- [ ] **Step 3: FileManager 添加 mergeReferenceStatus 纯函数**

在 `FileManager.ts` 文件末尾（class 外）添加：

```typescript
/**
 * Merge reference check results into the tree node structure.
 * Pure function — no side effects.
 */
export function mergeReferenceStatus(
  tree: TreeNode[],
  checks: import('./models').ReferenceCheckResult[]
): TreeNode[] {
  const map = new Map(checks.map(c => [c.path, c]))
  function walk(nodes: TreeNode[]) {
    for (const n of nodes) {
      if (n.is_referenced) {
        const status = map.get(n.path)
        n.is_referenced_updated = status?.is_updated ?? false
        n.is_referenced_missing = status?.is_missing ?? false
      }
      if (n.children && n.children.length > 0) walk(n.children)
    }
  }
  walk(tree)
  return tree
}
```

---

### Task 5: Frontend — TauriStorageAdapter.ts + index.ts

**Files:**
- Modify: `src/core/TauriStorageAdapter.ts`
- Modify: `src/core/index.ts`

- [ ] **Step 1: TauriStorageAdapter.ts 添加 5 个 IPC 包装**

在 workspace order commands 之后添加：

```typescript
// ---- Reference commands ----

export async function addReferenceCmd(sourcePath: string, targetSubdir: string): Promise<string> {
  return invoke<string>('add_reference', { sourcePath, targetSubdir })
}

export async function convertReferenceCmd(filePath: string): Promise<void> {
  return invoke<void>('convert_reference', { filePath })
}

export async function deleteReferenceCmd(filePath: string): Promise<void> {
  return invoke<void>('delete_reference', { filePath })
}

export async function checkReferencesCmd(): Promise<import('./models').ReferenceCheckResult[]> {
  return invoke<import('./models').ReferenceCheckResult[]>('check_references')
}

export async function getReferenceInfoCmd(filePath: string): Promise<import('./models').ReferenceInfo | null> {
  return invoke<import('./models').ReferenceInfo | null>('get_reference_info', { filePath })
}
```

- [ ] **Step 2: index.ts 导出新函数**

在 `src/core/index.ts` 的 Storage Adapter export block 中添加：

```typescript
  addReferenceCmd,
  convertReferenceCmd,
  deleteReferenceCmd,
  checkReferencesCmd,
  getReferenceInfoCmd,
```

同时导出 FileManager 中的 mergeReferenceStatus：

```typescript
export { FileManager, mergeReferenceStatus } from './FileManager'
```

---

### Task 6: Frontend — AppContext.tsx

**Files:**
- Modify: `src/context/AppContext.tsx`

- [ ] **Step 1: 导入新依赖**

在 import 区域添加：

```typescript
import type { ReferenceInfo } from '../core/models'
import { addReferenceCmd, convertReferenceCmd, deleteReferenceCmd, checkReferencesCmd, getReferenceInfoCmd } from '../core'
import { mergeReferenceStatus } from '../core/FileManager'
```

- [ ] **Step 2: 添加 currentFileReference 状态**

在 state 声明区域，`archives` 之后添加：

```typescript
const [currentFileReference, setCurrentFileReference] = useState<ReferenceInfo | null>(null)
```

- [ ] **Step 3: 添加 addReference / convertToLocal / deleteReference actions**

在 `reorderWorkspacesAction` 之后添加：

```typescript
const addReference = useCallback(async () => {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog')
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Markdown', extensions: ['md'] }],
      })
      if (!selected) return
      const sourcePath = typeof selected === 'string' ? selected : (selected as string)
      await addReferenceCmd(sourcePath, currentFolder)
      await refreshFileTree()
      // Check updates for the newly added reference
      const checks = await checkReferencesCmd()
      setFileTree(prev => mergeReferenceStatus(prev, checks))
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: '添加引用失败', kind: 'error' })
    }
  }, [currentFolder, refreshFileTree])

  const convertToLocal = useCallback(async (path: string) => {
    try {
      await convertReferenceCmd(path)
      if (currentFilePath === path) {
        setCurrentFileReference(null)
      }
      await refreshFileTree()
      // Re-check references to update status
      const checks = await checkReferencesCmd()
      setFileTree(prev => mergeReferenceStatus(prev, checks))
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: '转换失败', kind: 'error' })
    }
  }, [currentFilePath, refreshFileTree])

  const deleteReference = useCallback(async (path: string) => {
    try {
      await deleteReferenceCmd(path)
      if (currentFilePath === path) {
        setCurrentFilePath(null)
        setCurrentFileName('')
        setCurrentFileContent('')
        setCurrentFileReference(null)
        setIsDirty(false)
      }
      await refreshFileTree()
      // Re-check references to update status
      const checks = await checkReferencesCmd()
      setFileTree(prev => mergeReferenceStatus(prev, checks))
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: '删除引用失败', kind: 'error' })
    }
  }, [currentFilePath, refreshFileTree])
```

- [ ] **Step 4: 修改 openFile — 并行取 reference info**

修改 `openFile` 中的 `Promise.all`:

```typescript
const openFile = useCallback(async (path: string, name: string) => {
    try {
      const [content, tags, refInfo] = await Promise.all([
        fileManager.current.readFile(path),
        tagManager.getTags(path),
        getReferenceInfoCmd(path),
      ])
      const lastSep = path.lastIndexOf('/')
      const parentFolder = lastSep >= 0 ? path.substring(0, lastSep) : ''

      setCurrentFilePath(path)
      setCurrentFileName(name)
      setCurrentFileContent(content)
      setCurrentFileTags(tags)
      setCurrentFolder(parentFolder)
      setCurrentFileReference(refInfo ?? null)   // NEW
      setIsDirty(false)
      setViewMode('editor')

      // Also check reference updates for the tree
      if (refInfo) {
        const checks = await checkReferencesCmd()
        setFileTree(prev => mergeReferenceStatus(prev, checks))
      }
    } catch (e) {
      console.error('Failed to open file:', e)
    }
  }, [])
```

- [ ] **Step 5: 修改 switchWorkspace — 清理 + 检查 references**

在 `switchWorkspace` 中，`setCurrentFileTags([])` 之后添加：

```typescript
      setCurrentFileReference(null)
```

在 archives 加载之后、`refreshWorkspaces()` 之前添加：

```typescript
      // Check reference updates
      try {
        const checks = await checkReferencesCmd()
        setFileTree(prev => mergeReferenceStatus(prev, checks))
      } catch (e) {
        console.error('Failed to check references:', e)
      }
```

- [ ] **Step 6: 修改 init effect — 初始化时检查 references**

在 `useEffect` 的 `init` 函数中，`setTagIndex` 之后、`} catch` 之前添加：

```typescript
        // Check reference statuses
        try {
          const checks = await checkReferencesCmd()
          setFileTree(prev => mergeReferenceStatus(prev, checks))
        } catch (e) {
          console.error('Failed to check references:', e)
        }
```

- [ ] **Step 7: 修改 deleteCurrentFile — 拒绝引用文件**

在 `deleteCurrentFile` 开头，`if (!currentFilePath) return` 之后添加：

```typescript
    if (currentFileReference) {
      alert('引用文件不能删除，请先转为本地文件')
      return
    }
```

- [ ] **Step 8: 修改 deletePath — 拒绝引用文件**

在 `deletePath` 开头，`if (!path) return` 之后添加：

```typescript
    // Check if any referenced file would be affected
    const refs = await getReferenceInfoCmd(path)
    if (refs) {
      alert('引用文件不能删除，请先转为本地文件')
      return
    }
```

- [ ] **Step 9: 更新 AppState interface 和 value**

在 `AppState` interface 中添加：

```typescript
  currentFileReference: ReferenceInfo | null
  addReference: () => Promise<void>
  convertToLocal: (path: string) => Promise<void>
  deleteReference: (path: string) => Promise<void>
```

在 `value` 对象中添加对应字段：

```typescript
    currentFileReference,
    addReference,
    convertToLocal,
    deleteReference,
```

---

### Task 7: Frontend — Sidebar.tsx (添加引用按钮)

**Files:**
- Modify: `src/components/Sidebar.tsx`

- [ ] **Step 1: 在操作栏中添加引用按钮**

从 `useApp()` 解构 `addReference`:

```typescript
const {
    setViewMode, createNewFile, createNewFolder, importFile, tagIndex, archives,
    activeWorkspace, workspaceList,
    switchWorkspace, createWorkspace, deleteWorkspace, renameWorkspace, reorderWorkspaces,
    addReference,   // NEW
  } = useApp()
```

在 action bar 中，导入按钮之后、导出按钮之前插入：

```tsx
          <button style={toolbarBtnStyle} onClick={addReference} title="添加引用文件">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          </button>
```

---

### Task 8: Frontend — FileTree.tsx (视觉 + 右键菜单 + 拖拽)

**Files:**
- Modify: `src/components/FileTree.tsx`

- [ ] **Step 1: 扩展 ContextMenuState 接口**

```typescript
interface ContextMenuState {
  x: number
  y: number
  path: string
  isDir: boolean
  isReferenced: boolean        // NEW
  isReferencedMissing: boolean  // NEW
  fileCount?: number
}
```

- [ ] **Step 2: 扩展 TreeNodeItemProps + 解构**

在 `TreeNodeItemProps` 添加:

```typescript
interface TreeNodeItemProps {
  // ... existing
  onConvertToLocal: (path: string) => void     // NEW
  onDeleteReference: (path: string) => void    // NEW
}
```

在 `TreeNodeItem` 参数解构中添加 `onConvertToLocal, onDeleteReference`。

- [ ] **Step 3: 修改 onContextMenu 守卫**

将原来的 `onClick` 之后的 `onContextMenu` 改为同时支持目录和引用文件：

```tsx
        onContextMenu={e => {
          if (isDir || node.is_referenced) {
            e.preventDefault()
            window.dispatchEvent(new CustomEvent('filetree-contextmenu', {
              detail: {
                x: e.clientX, y: e.clientY, path: node.path,
                isDir: isDir,
                isReferenced: node.is_referenced ?? false,
                isReferencedMissing: node.is_referenced_missing ?? false,
                fileCount: node.file_count ?? 0,
              }
            }))
          }
        }}
```

- [ ] **Step 4: 修改 handleMouseDown 拖拽守卫**

```typescript
  const handleMouseDown = () => {
    if (node.is_referenced) return   // NEW — referenced files cannot be dragged
    if (!isDir) {
      dragSourceRef.current = node.path
      setDragSourcePath(node.path)
    }
  }
```

- [ ] **Step 5: 添加引用文件的视觉样式**

在 `TreeNodeItem` 中，在 `let bgColor` 之后添加引用样式计算：

```typescript
  const isReferenced = node.is_referenced ?? false
  const isReferencedUpdated = node.is_referenced_updated ?? false
  const isReferencedMissing = node.is_referenced_missing ?? false

  // Override background for referenced files
  if (isReferenced) {
    if (isReferencedMissing) {
      bgColor = 'rgba(239, 68, 68, 0.06)'
    } else if (bgColor === 'transparent' || bgColor === 'var(--color-sidebarActive)') {
      bgColor = 'rgba(59, 130, 246, 0.08)'
    }
  }
```

- [ ] **Step 6: 修改文件名渲染 — 引用样式 + 红点 + 删除线**

修改 `<span>` 渲染文件名的位置（在 `<FileIcon />` 之后），区分引用文件：

```tsx
        {node.is_dir ? <FolderIcon /> : (isReferenced ? (
          <span style={{ fontSize: 14, flexShrink: 0 }}>{isReferencedMissing ? '⚠️' : '🔗'}</span>
        ) : (
          <FileIcon />
        ))}
        <span style={{
          flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
          textDecoration: isReferencedMissing ? 'line-through' : 'none',
          textDecorationColor: '#AAA',
          borderBottom: isReferenced ? '1.5px dotted rgba(59, 130, 246, 0.5)' : 'none',
        }}>
          {node.name}
        </span>
        {isReferencedUpdated && (
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            backgroundColor: '#EF4444', flexShrink: 0,
          }} />
        )}
```

- [ ] **Step 7: 修改上下文菜单渲染**

在 context menu div 中，根据 `isReferenced` 分支渲染不同菜单项。将现有渲染改为：

```tsx
      {contextMenu && (
        <div onClick={() => setContextMenu(null)} style={{ /* existing overlay styles */ }}>
          <div onClick={e => e.stopPropagation()} style={{ /* existing menu card styles */ }}>
            {contextMenu.isDir ? (
              <>
                <button onClick={() => { createNewFile(); setContextMenu(null) }} style={contextMenuItemStyle}>新建文件</button>
                <button onClick={() => { createNewFolder(); setContextMenu(null) }} style={contextMenuItemStyle}>新建文件夹</button>
                <button onClick={() => { setConfirmDeletePath({ path: contextMenu.path, name: contextMenu.path.split('/').pop() || contextMenu.path }); setContextMenu(null) }} style={{ ...contextMenuItemStyle, color: 'var(--color-danger)' }}>删除</button>
              </>
            ) : contextMenu.isReferenced ? (
              <>
                <button onClick={() => { onConvertToLocal(contextMenu.path); setContextMenu(null) }} style={contextMenuItemStyle}>转为本地文件</button>
                {contextMenu.isReferencedMissing && (
                  <button onClick={() => { onDeleteReference(contextMenu.path); setContextMenu(null) }} style={{ ...contextMenuItemStyle, color: 'var(--color-danger)' }}>删除引用</button>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
```

- [ ] **Step 8: 修改 FileTree 组件 props 传递**

在 `FileTree` 中从 `useApp` 解构 `convertToLocal` 和 `deleteReference`，传递给 `TreeNodeItem`：

```typescript
const { fileTree, currentFilePath, isLoading, deletePath, moveFile, convertToLocal, deleteReference } = useApp()
```

在所有 `<TreeNodeItem>` 调用中添加 props:

```tsx
onConvertToLocal={convertToLocal}
onDeleteReference={deleteReference}
```

---

### Task 9: Frontend — Editor.tsx (只读模式 + 工具栏)

**Files:**
- Modify: `src/components/Editor.tsx`

- [ ] **Step 1: 导入 + 解构新状态**

从 `useApp()` 解构添加:

```typescript
const {
    currentFilePath, currentFileContent, currentFileName,
    setCurrentFileContent, saveFile, isDirty, deleteCurrentFile, renameCurrentFile,
    currentFileTags,
    currentFileReference,      // NEW
    convertToLocal,            // NEW
    deleteReference,           // NEW
  } = useApp()
```

- [ ] **Step 2: 添加 isReferenced 判断**

```typescript
const isReferenced = currentFileReference !== null
const isReferencedMissing = isReferenced && /* check via tree state or derive from ref info; actually we don't have tree state in Editor. We'll use the reference info itself and trust check_references has set flags. For Editor, isReferenced + content shown is sufficient. */

// For the "missing source" check in Editor, we need the tree node's flag.
// We'll pass it from AppContext via a new state: currentFileReferenceMissing
// OR: derive from the fact that we have currentFileReference but the source
// might be missing — but we can't check without the tree data.
//
// Simplest approach: add `currentFileReferenceMissing` boolean to AppState,
// set it in openFile alongside other state, derived from reference check.
//
// For now, the Editor only knows "isReferenced". The "missing" badge comes
// from tree merge. We add currentFileReferenceMissing next.
```

Wait — this is a gap. The Editor needs to know if the source is missing to show the "删除引用" button and the ⚠️ badge. But `currentFileReference` only has `source_path` and `source_modified_at`, not a "missing" flag. The `getReferenceInfoCmd` does a lookup in references.json — but that doesn't check if the source file exists.

**Fix:** Add `isReferencedMissing` to TreeNode, pass it as a prop or derive in openFile. Simplest approach: 

- In AppContext `openFile`, after getting `refInfo`, also check the tree for `is_referenced_missing`. OR 
- Add a simple flag check: if refInfo is non-null but the source file doesn't exist (which we can detect by trying to read it — but that's a network call).
- Or: `get_reference_info` in Rust can also check source existence. But the spec says it does a simple lookup.

**Best fix:** Pass `isReferencedMissing` as a separate state. In `openFile`, check the `checkReferencesCmd()` result for the opened file's path. OR simpler: the init/switch already ran `check_references` and merged into the tree. In `openFile`, we can look at the tree state for the opened file.

Actually the cleanest approach: Since the tree is in React state (`fileTree`), we can look up the opened file's status from the tree in a useEffect. But that's complex.

**Simplest approach:** Add a new state `currentFileReferenceMissing: boolean` to AppContext. In `openFile`, after getting refInfo, run `checkReferencesCmd()` (already done) and check the result for the just-opened file's path.

Actually, let me re-examine. In Task 6 Step 4, `openFile` already calls `checkReferencesCmd()` if `refInfo` is non-null. It merges the results into the tree. So after `openFile`, the tree has the correct `is_referenced_missing` flag for all referenced files, including the one just opened. The issue is — this is async and happens AFTER the initial state updates.

**Better approach for the plan:** Don't track `isReferencedMissing` in Editor state at all. Instead, have the Editor toolbar derive the "missing" visual from `currentFileReference` itself, by using a simple helper: if the source_path from `currentFileReference` was last seen as missing in reference checks. OR...

Let me just add a derived approach: The Editor currently gets `currentFileReference` (which is set to null when source is missing? No — the spec says `get_reference_info` returns the recorded info regardless).

OK, the cleanest fix: When `openFile` detects the file is referenced, run a single-file check. The `check_references` result includes the path. Check if the opened path has `is_missing: true`. Set a new state `currentFileReferenceMissing`.

Let me adjust the plan for this.

- [ ] **Step 1 revised: 导入 + 解构新状态**

```typescript
const {
    // ... existing
    currentFileReference,         // NEW
    currentFileReferenceMissing,  // NEW — from AppContext
    convertToLocal,               // NEW
    deleteReference,              // NEW
  } = useApp()
```

- [ ] **Step 1b: 需要在 AppContext 也添加 currentFileReferenceMissing**

This goes in Task 6 as an additional step.

Let me adjust... I'll add a step to Task 6 for this state, and continue with Editor tasks here.

Actually let me restructure. Let me just continue the plan. I'll note in Task 6 that we need to add `currentFileReferenceMissing` state.

OK, let me continue writing Editor steps.

- [ ] **Step 2: 修改 onChange — 引用文件禁用编辑**

```typescript
  const onChange = useCallback((value: string) => {
    if (currentFileReference) return   // NEW — referenced files are read-only
    setCurrentFileContent(value)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => saveFile(value), 2000)
  }, [setCurrentFileContent, saveFile, currentFileReference])
```

- [ ] **Step 3: 修改文件名编辑 — 引用文件禁用**

```typescript
  const startEditName = useCallback(() => {
    if (currentFileReference) return   // NEW
    setEditName(displayName)
    setIsEditingName(true)
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-name-input]')
      el?.select()
    }, 0)
  }, [displayName, currentFileReference])
```

- [ ] **Step 4: 修改工具栏 — 引用文件专属 UI**

将整个工具栏区域分为两个分支（本地 vs 引用）。保留本地文件现有 JSX 不变。在 return 的 JSX 中，在文件工具栏 `<div>` 之前添加条件判断。

完整修改编辑器 return 部分（自文件工具栏起）：

```tsx
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      {isReferenced ? (
        /* ── 引用文件工具栏 ── */
        <>
          {/* 第一行: badge + 源路径 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 20px', borderBottom: '1px solid var(--color-border)', background: currentFileReferenceMissing ? 'rgba(239,68,68,0.06)' : 'rgba(59,130,246,0.04)' }}>
            <span style={{
              padding: '2px 10px', borderRadius: 10, fontSize: tokens.fontSize.xs, fontWeight: 500,
              background: currentFileReferenceMissing ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: currentFileReferenceMissing ? '#EF4444' : '#3B82F6',
            }}>
              {currentFileReferenceMissing ? '⚠️ 源不存在' : '🔗 引用 · 只读'}
            </span>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              源: {currentFileReference?.source_path}
            </span>
          </div>

          {/* 第二行: 操作按钮 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, padding: '8px 20px', borderBottom: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)' }}>📝 只读</span>
            <span style={{ flex: 1 }} />
            <button onClick={async () => { await convertToLocal(currentFilePath!); }} style={{
              ...btnBase, background: 'var(--color-accent)', color: '#FFF',
            }}>转为本地文件</button>
            {currentFileReferenceMissing ? (
              <button onClick={async () => { await deleteReference(currentFilePath!); }} style={{
                ...btnBase, background: 'transparent', color: '#EF4444', border: '1px solid #EF4444',
              }}>删除引用</button>
            ) : (
              <button disabled style={{
                ...btnBase, background: '#E8E8E0', color: '#CCC', cursor: 'not-allowed',
              }}>删除</button>
            )}
          </div>
        </>
      ) : (
        /* ── 本地文件工具栏 (现有代码不变) ── */
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, padding: '8px 20px', borderBottom: '1px solid var(--color-border)' }}>
          {/* ... 现有: 保存状态 + 文件名编辑 + 标签 + 删除 */}
        </div>
      )}

      {/* ByteMD 编辑器 — 引用文件添加 readonly overlay */}
      <style>{`
        .bytemd { height: calc(100vh - 100px); border: none; }
        .bytemd-preview .markdown-body { line-height: 1.8; }
      `}</style>

      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <ByteMDEditor
          value={currentFileContent}
          onChange={onChange}
          plugins={plugins}
          mode="split"
          placeholder={isReferenced ? '引用文件 · 只读' : '在此编辑 Markdown...'}
        />
        {isReferenced && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 10,
            background: 'transparent',
          }} />
        )}
      </div>
      {/* ... 删除确认弹窗 (引用文件不显示) + TagDialog */}
    </div>
  )
```

- [ ] **Step 5: 引用文件隐藏删除确认弹窗**

将 `{confirming && (` 改为 `{confirming && !isReferenced && (`.

---

### Task 10: AppContext — 补充 currentFileReferenceMissing 状态

**Files:**
- Modify: `src/context/AppContext.tsx`

- [ ] **Step 1: 添加 currentFileReferenceMissing 状态**

```typescript
const [currentFileReferenceMissing, setCurrentFileReferenceMissing] = useState(false)
```

- [ ] **Step 2: 在 openFile 中设置**

在 `openFile` 的 reference check 部分：

```typescript
      if (refInfo) {
        const checks = await checkReferencesCmd()
        setFileTree(prev => mergeReferenceStatus(prev, checks))
        // Check if the opened file's source is missing
        const openedCheck = checks.find(c => c.path === path)
        setCurrentFileReferenceMissing(openedCheck?.is_missing ?? false)
      } else {
        setCurrentFileReferenceMissing(false)
      }
```

- [ ] **Step 3: 在 switchWorkspace 和 init 中重置**

在 `switchWorkspace` 中添加: `setCurrentFileReferenceMissing(false)`
在 `convertToLocal` 中添加: `setCurrentFileReferenceMissing(false)`

- [ ] **Step 4: 更新 AppState interface 和 value**

添加字段: `currentFileReferenceMissing: boolean`

---

### 构建验证

- [ ] **最后一步: 完整构建验证**

```bash
npm run tauri build 2>&1
```
Expected: Rust + TypeScript + Vite 全部通过

---

## Task Dependency Graph

```
Task 1 (references.rs)
  ↓
Task 2 (files.rs 修改) ──→ Task 3 (lib.rs wiring)
                                ↓
Task 4 (models + FileManager) ← Task 5 (IPC wrappers)
                ↓
Task 6 (AppContext 主体) → Task 10 (AppContext 补充)
                ↓
  ┌─────────────┼─────────────┐
  ↓             ↓             ↓
Task 7       Task 8          Task 9
(Sidebar)   (FileTree)     (Editor)
