# Reference Files — Design Spec

**Date:** 2026-06-13
**Status:** Approved (revised v3)
**Branch:** Dev-ByteMD

## Overview

Allow importing external `.md` files as **referenced files** — read-only copies that track their source for updates. Users can later convert a referenced file to a local file, removing the tracking and enabling full editing.

---

## Data Model

### Tracking Table

`~/.mdreader/workspaces/{name}/.meta/references.json`:

```json
{
  "relative/path/in/workspace.md": {
    "source_path": "D:\\Projects\\docs\\original.md",
    "source_modified_at": "2026-06-13T10:30:00.000Z"
  }
}
```

Key = workspace-relative file path. File is **copied** into workspace at import time (not symlinked).

### Rust Structs

```rust
pub type ReferenceMap = HashMap<String, ReferenceInfo>;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ReferenceInfo {
    pub source_path: String,
    pub source_modified_at: String, // ISO 8601
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ReferenceCheckResult {
    pub path: String,           // workspace-relative
    pub is_updated: bool,       // source mtime > recorded (strict)
    pub is_missing: bool,       // source file no longer exists
}
```

### Frontend Model Extensions

```typescript
// models.ts

export interface ReferenceInfo {
  source_path: string
  source_modified_at: string
}

export interface ReferenceCheckResult {
  path: string
  is_updated: boolean
  is_missing: boolean
}

// Extend:
export interface FileInfo {
  // ... existing fields (name, path, size, modified_at, is_dir)
  is_referenced: boolean   // NEW
}

export interface TreeNode {
  // ... existing fields (name, path, is_dir, is_virtual, children, file_count?, expanded?)
  is_referenced: boolean           // NEW
  is_referenced_updated: boolean   // NEW
  is_referenced_missing: boolean   // NEW
}
```

### AppState additions (AppContext.tsx)

```typescript
interface AppState {
  // ... existing fields
  currentFileReference: ReferenceInfo | null   // NEW — source path + mtime for currently open file
  addReference: () => Promise<void>            // NEW
  convertToLocal: (path: string) => Promise<void>  // NEW
  deleteReference: (path: string) => Promise<void> // NEW (only for missing source)
}
```

> **Note:** No `checkReferenceUpdates` in AppState — it's an internal helper, not exposed as a user action. Called automatically on init / workspace switch / opening a referenced file (single-file check).

---

## Rust Commands

### New: `commands/references.rs`

```rust
use super::workspace;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, SystemTime};

const STAT_TIMEOUT: Duration = Duration::from_secs(1);
const MAX_PARALLEL_STATS: usize = 10;
```

Helpers:

```rust
fn refs_file(app: &tauri::AppHandle) -> PathBuf {
    workspace::meta_dir(app).join("references.json")
}

fn load_references(app: &tauri::AppHandle) -> Result<ReferenceMap, String> { ... }

fn save_references(app: &tauri::AppHandle, map: &ReferenceMap) -> Result<(), String> { ... }
```

**Commands:**

| Command | Input | Output | Key Logic |
|---------|-------|--------|-----------|
| `add_reference` | `source_path: String, target_subdir: String` | `String` (rel path) | ① Validate source exists + is `.md`; ② stat source, record mtime; ③ copy to workspace (timestamp suffix if filename conflict); ④ insert into references.json; ⑤ return rel path |
| `convert_reference` | `file_path: String` | `()` | Remove entry from references.json. File stays in workspace. If currently open file IS this path → frontend must call `setCurrentFileReference(null)` |
| `delete_reference` | `file_path: String` | `()` | Remove entry from references.json, delete the workspace copy. Only valid when source is missing — frontend guards this. |
| `check_references` | — | `Vec<ReferenceCheckResult>` | Load all entries. **Parallel stat** (spawn up to 10 tokio tasks), each with **1s timeout**. `is_updated = true` only if `actual_mtime > recorded_mtime`. `is_missing = true` if ENOENT. Timeout → both false (skip). |
| `get_reference_info` | `file_path: String` | `Option<ReferenceInfo>` | Single key lookup in references.json. Also re-stats source file — if source is gone, returns `None` (file is no longer a valid reference). If mtime changed, returns the **existing** recorded info (update status comes from `check_references`). |

### Modified: `commands/files.rs`

| Function | Change |
|----------|--------|
| `FileInfo` struct | Add `is_referenced: bool` field |
| `list_directory` | Load references.json once per call → HashMap; set `is_referenced` per file by lookup |
| `write_file` | Reject if referenced → `Err("引用文件不可编辑")` |
| `delete_file` | **Regular file:** reject if referenced. **Directory:** ① scan references.json for all keys under `dir_path/`; ② attempt directory deletion; ③ only on success, remove those reference entries; ④ return error if any referenced files exist inside |
| `rename_file` | Reject if referenced → `Err("引用文件不可重命名")` |

### Wiring

- `commands/mod.rs` — `pub mod references;`
- `lib.rs` — import + register all 5 reference commands

---

## Frontend Data Flow

### `openFile` — fetches reference info for the opened file

```typescript
const openFile = useCallback(async (path: string, name: string) => {
  const [content, tags, refInfo, refCheck] = await Promise.all([
    fileManager.current.readFile(path),
    tagManager.getTags(path),
    getReferenceInfoCmd(path),
    checkReferencesCmd(),  // single file check is faster than full check
  ])
  // existing state updates...
  setCurrentFileReference(refInfo ?? null)
  // Update tree: merge reference check status
  if (refCheck) {
    setFileTree(prev => mergeReferenceStatus(prev, refCheck))
  }
}, [])
```

### `refreshFileTree` — builds tree + checks reference status

```
buildFileTree() → TreeNode[] (with is_referenced from FileInfo)
  └─ check_references() → ReferenceCheckResult[]
       └─ merge() → TreeNode[] (with is_referenced_updated, is_referenced_missing)
```

### `switchWorkspace` — same as refreshFileTree + reset currentFileReference

### Merge helper (pure function in FileManager.ts)

```typescript
function mergeReferenceStatus(
  tree: TreeNode[],
  checks: ReferenceCheckResult[]
): TreeNode[] {
  const map = new Map(checks.map(c => [c.path, c]))
  function walk(nodes: TreeNode[]) {
    for (const n of nodes) {
      if (n.is_referenced) {
        const status = map.get(n.path)
        n.is_referenced_updated = status?.is_updated ?? false
        n.is_referenced_missing = status?.is_missing ?? false
      }
      if (n.children) walk(n.children)
    }
  }
  walk(tree)
  return tree
}
```

### When `check_references` is called

| Trigger | When |
|---------|------|
| App init | After `refreshFileTree()` in the init effect |
| Workspace switch | After all reloads in `switchWorkspace` |
| Opening referenced file | In `openFile`, alongside getReferenceInfoCmd |
| **NOT** on regular `refreshFileTree` | Avoids stat-ing external files on every CRUD |
| **NOT** after add/convert/delete | Reference list just changed — no pending updates to check; tree refresh alone is sufficient |

---

## UI States

### FileTree — 5 States

| # | State | Icon | Text style | Badge | Menu items |
|---|-------|------|------------|-------|-------------|
| 1 | 本地文件 | 📄 | normal | — | — |
| 2 | 引用 (正常) | 🔗 | dotted underline (#3B82F6), bg `rgba(59,130,246,0.08)` | "引用" | `转为本地文件` |
| 3 | 引用有更新 | 🔗 | same + 🔴 8px dot after name | "有更新" | `转为本地文件` |
| 4 | 源缺失 | ⚠️ | strikethrough + dotted underline, bg `rgba(239,68,68,0.06)` | "源缺失" | `转为本地文件` + `删除引用` |
| 5 | 转回本地 | 📄 | normal | "本地" | — (同 #1) |

> State 5 is transient — after convert, the file immediately becomes state 1. The "转回本地" badge is just the moment after conversion before tree refreshes.

### Editor Toolbar

| File type | Top row (badge) | Action row |
|-----------|-----------------|------------|
| 本地文件 | (unchanged) | 保存状态 + 文件名编辑 + 标签管理 + 删除按钮 |
| 引用 (正常) | `🔗 引用 · 只读` chip + `源: D:\...` | `📝 只读` + `转为本地文件` + 删除(disabled) |
| 引用有更新 | same + 🔴 `源已更新` | same as above |
| 源缺失 | `⚠️ 源不存在` chip + gray source path | `📝 只读` + `转为本地文件` + `删除引用`(danger outline) |

### Editor behavior for referenced files

- `onChange` → **skip** (don't call `setCurrentFileContent`)
- Auto-save debounce → **not started** (check `currentFileReference !== null` before starting timer)
- File name editing → **disabled** (`startEditName` returns early for referenced files)
- `readOnly` → if ByteMD supports `readonly` prop, use it. **Fallback:** wrap editor div with `pointer-events: none` CSS + overlay with partial opacity and "只读模式" text
- `currentFileReference` is **cleared to null** when: file is converted to local, reference is deleted, workspace is switched, or a different non-referenced file is opened

### Sidebar Action Bar

```
①新建文件  ②新建文件夹  ③导入文件  ④🔗添加引用  ⑤导出ZIP
```

"添加引用" → Tauri `open()` dialog (`.md` filter) → `invoke("add_reference", { sourcePath, targetSubdir: currentFolder })` → `refreshFileTree()`.

### FileTree ContextMenu — `ContextMenuState` extension

```typescript
interface ContextMenuState {
  x: number
  y: number
  path: string
  isDir: boolean
  isReferenced: boolean    // NEW
  isReferencedMissing: boolean  // NEW
  // fileCount only relevant for isDir
}
```

**Context menu rendering branches:**

| Condition | Items |
|-----------|-------|
| `isDir` (unchanged) | 新建文件 / 新建文件夹 / 删除 |
| `!isDir && isReferenced && !isReferencedMissing` | 转为本地文件 |
| `!isDir && isReferenced && isReferencedMissing` | 转为本地文件 / 删除引用 |
| `!isDir && !isReferenced` | _(no context menu, as before)_ |

**`onContextMenu` handler** — remove `if (isDir)` guard, dispatch for both directories and referenced files:

```typescript
onContextMenu={e => {
  if (isDir || node.is_referenced) {
    e.preventDefault()
    window.dispatchEvent(new CustomEvent('filetree-contextmenu', {
      detail: {
        x: e.clientX, y: e.clientY, path: node.path,
        isDir,
        isReferenced: node.is_referenced ?? false,
        isReferencedMissing: node.is_referenced_missing ?? false,
      }
    }))
  }
}}
```

### FileTree Drag

Referenced files do not initiate drag:
```typescript
const handleMouseDown = () => {
  if (node.is_referenced) return   // NEW guard
  if (!isDir) {
    dragSourceRef.current = node.path
    setDragSourcePath(node.path)
  }
}
```

---

## Edge Cases

1. **源文件被删除** → `check_references` marks `is_missing`. FileTree → strikethrough + ⚠️. Open → show cached copy. Context menu + Editor → "删除引用" available.
2. **源文件更新** → `check_references` marks `is_updated` (mtime strictly later). FileTree → 🔴 red dot + "有更新". User can convert to local (keeps snapshot) or ignore.
3. **源文件 stat 超时**（1s × 并行10）→ timeout → both flags false. Worst case: 50 files ÷ 10 parallel = 5 batches × 1s = 5s total. Acceptable for init/switch.
4. **多个引用指向同一源** → 允许，各自独立 track。各自独立判断 is_updated/is_missing。
5. **引用文件名冲突** → 加时间戳后缀 (`name_20260613_103000.md`)，与 `importFile` 行为一致。
6. **删除目录含引用文件** → Rust 先扫描该目录前缀的 references.json keys；目录删除成功后，从 references.json 移除这些 entries。
7. **`delete_file` of directory fails** (e.g. file locked) → references.json entries not removed (no orphan cleanup). App remains consistent — stale reference entries point to non-existent workspace files, which is detectable.
8. **空引用文件** → 源文件为空也允许引用（合法，显示空内容，只读）。
9. **`convertToLocal` while file is open** → Frontend must: `setCurrentFileReference(null)` → Editor immediately becomes editable; `refreshFileTree()` → tree updates icon/style.
10. **引用文件被外部修改**（源文件路径不变但内容变） → mtime 变化必然触发 is_updated。内容更新检测通过 mtime 即可，不做 content hash。

---

## Architecture Notes

- **No `ReferenceManager`** — stateless pass-through. IPC wrappers in `TauriStorageAdapter.ts`, merge helper as pure function in `FileManager.ts`.
- **`check_references` runs on init/switch/open only** — not on every `refreshFileTree`. Avoids stat-ing 50 network files on every file create/delete.
- **`delete_reference` is frontend-guarded** — only offered when `is_referenced_missing === true`. No new Rust guard needed beyond checking the file is tracked.
- **Workspace awareness** — `references.rs` uses `workspace::meta_dir(app)` for `references.json` and `workspace::files_dir(app)` for file operations. Fully compatible with the existing workspace system.

---

## Verification Checklist

1. 添加引用 → 🔗 图标 + 虚线下划线 + "引用" badge
2. 打开引用文件 → 只读，工具栏显示源路径
3. 尝试编辑 → 输入不生效
4. 尝试删除/重命名引用文件 → 被拒绝
5. 转为本地（正常引用） → 图标/样式恢复，编辑器可编辑，references.json 移除
6. 修改源文件 → 重启/切换工作区后红点 + "有更新"
7. 删除源文件 → 文件名删除线 + ⚠️ + "源缺失" + "删除引用"按钮
8. 删除引用（源缺失时） → 工作区副本删除 + references.json 清理
9. 拖拽引用文件 → 不触发（拖拽被阻止）
10. 引用文件右键 → 正常引用只显示"转为本地文件"，源缺失显示"转为本地文件"+"删除引用"
11. 目录内含引用文件 → 删除目录时 references.json 同步清理
