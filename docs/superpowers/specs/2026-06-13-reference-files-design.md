# Reference Files — Design Spec

**Date:** 2026-06-13
**Status:** Approved (revised)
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

pub struct ReferenceInfo {
    pub source_path: String,
    pub source_modified_at: String, // ISO 8601
}

pub struct ReferenceCheckResult {
    pub path: String,           // workspace-relative
    pub is_updated: bool,       // source mtime > recorded
    pub is_missing: bool,       // source file no longer exists
}
```

### Frontend Model Extensions

```typescript
// models.ts

interface ReferenceInfo {
  source_path: string
  source_modified_at: string
}

interface ReferenceCheckResult {
  path: string
  is_updated: boolean
  is_missing: boolean
}

// Extend existing:
interface FileInfo {
  // ... existing fields
  is_referenced: boolean   // NEW
}

interface TreeNode {
  // ... existing fields
  is_referenced: boolean           // NEW
  is_referenced_updated: boolean   // NEW
  is_referenced_missing: boolean   // NEW
}

// AppState additions:
interface AppState {
  // ... existing
  currentFileReference: ReferenceInfo | null   // NEW — source path + mtime for open file
  addReference: () => Promise<void>            // NEW
  convertToLocal: (path: string) => Promise<void>  // NEW
  deleteReference: (path: string) => Promise<void> // NEW
  checkReferenceUpdates: () => Promise<void>       // NEW
}
```

---

## Rust Commands

### New: `commands/references.rs`

Helper — load references.json once, reuse as HashMap:

```rust
fn load_references(app: &tauri::AppHandle) -> Result<ReferenceMap, String>
fn save_references(app: &tauri::AppHandle, map: &ReferenceMap) -> Result<(), String>
```

| Command | Input | Output | Key Logic |
|---------|-------|--------|-----------|
| `add_reference` | `source_path, target_subdir` | `String` (rel path) | Copy source → workspace (timestamp suffix if conflict), record mtime + path → references.json, return rel path |
| `convert_reference` | `file_path` | `()` | Remove entry from references.json (file stays) |
| `delete_reference` | `file_path` | `()` | Remove entry from references.json, delete workspace copy |
| `check_references` | — | `Vec<ReferenceCheckResult>` | For each entry, stat source. **Timeout 3s per stat** — if timeout, mark `is_missing: false, is_updated: false` (skip). Only flag `is_updated` if mtime strictly later. |
| `get_reference_info` | `file_path` | `Option<ReferenceInfo>` | Single key lookup in references.json |

### Modified: `commands/files.rs`

| Function | Change |
|----------|--------|
| `FileInfo` struct | Add `is_referenced: bool` field |
| `list_directory` | Load references.json once at top → HashMap lookup per file |
| `write_file` | Check references.json — return `Err("引用文件不可编辑")` if referenced |
| `delete_file` | **Files:** reject if referenced. **Directories:** before deleting, scan references.json for any keys under the directory prefix → remove those entries after successful delete |
| `rename_file` | Reject if referenced — `Err("引用文件不可重命名")` |

### Wiring

- `commands/mod.rs` — `pub mod references;`
- `lib.rs` — import + register all 5 commands

---

## Frontend Data Flow

### Update Detection Merge (in AppContext)

```
refreshFileTree() / switchWorkspace()
  ├─ buildFileTree()         → TreeNode[] with is_referenced set
  └─ checkReferenceUpdates()
       ├─ invoke check_references → ReferenceCheckResult[]
       └─ merge into TreeNode[]:  patch is_referenced_updated, is_referenced_missing
```

Merge helper exists in `FileManager` or inline in AppContext (simple key lookup — no need for a Manager):

```typescript
function mergeReferenceStatus(
  tree: TreeNode[],
  checks: ReferenceCheckResult[]
): TreeNode[] {
  const map = new Map(checks.map(c => [c.path, c]))
  function walk(nodes: TreeNode[]) {
    for (const n of nodes) {
      const status = map.get(n.path)
      n.is_referenced_updated = status?.is_updated ?? false
      n.is_referenced_missing = status?.is_missing ?? false
      if (n.children) walk(n.children)
    }
  }
  walk(tree)
  return tree
}
```

### When `checkReferenceUpdates` is Called

| Trigger | When |
|---------|------|
| App init | After `refreshFileTree()` in the init effect |
| Workspace switch | After all reloads in `switchWorkspace` |
| After `addReference` | After refreshing tree |
| After `convertToLocal` | After refreshing tree |
| After `deleteReference` | After refreshing tree |
| **NOT** on every `refreshFileTree` | Only call when reference list may have changed |

### `openFile` for Referenced Files

```typescript
const openFile = useCallback(async (path: string, name: string) => {
  const [content, tags, refInfo] = await Promise.all([
    fileManager.current.readFile(path),
    tagManager.getTags(path),
    getReferenceInfoCmd(path),  // NEW
  ])
  // ... existing state updates
  setCurrentFileReference(refInfo ?? null)  // NEW
}, [])
```

---

## UI States

### File Tree (5 states)

| # | State | Icon | Text style | Badge |
|---|-------|------|------------|-------|
| 1 | 本地文件 | 📄 | normal | — |
| 2 | 引用文件 (正常) | 🔗 | dotted underline (#3B82F6), bg `rgba(59,130,246,0.08)` | "引用" |
| 3 | 引用有更新 | 🔗 | same as #2 + 🔴 8px dot after name | "有更新" |
| 4 | 源缺失 | ⚠️ | strikethrough + dotted underline, bg `rgba(239,68,68,0.06)` | "源缺失" |
| 5 | 转回本地 | 📄 | normal | "本地" |


### Editor Toolbar

| File type | Top row (badge) | Action row |
|-----------|-----------------|------------|
| 本地文件 | (unchanged — 文件名编辑 + 标签 + 删除) | 保存状态 + 文件名 + 标签管理 + 删除按钮 |
| 引用文件 (正常) | `🔗 引用 · 只读` chip + `源: D:\...path...` | `📝 只读` + `转为本地文件` + 删除按钮(disabled) |
| 引用文件 (有更新) | same + 🔴 `源已更新` text | same as above |
| 源缺失 | `⚠️ 源不存在` chip + source path in gray | `📝 只读` + `转为本地文件` + `删除引用` (danger outline) |

**引用文件编辑器行为:**
- `onChange` → 不触发（不调用 `setCurrentFileContent`）
- 自动保存 debounce → 不启动
- ByteMD editor `readOnly` prop → `true`
- 文件名不可编辑（`startEditName` 对引用文件不生效）

### Sidebar Action Bar

```
①新建文件  ②新建文件夹  ③导入文件  ④🔗添加引用  ⑤导出ZIP
```

"添加引用"按钮用 Tauri 文件对话框选择外部 `.md` → 调用 `addReference`。

### FileTree Context Menu

**本地文件 (现有逻辑不变):** 目录右键 → 新建文件/新建文件夹/删除
**引用文件 (NEW):** 文件右键 → `转为本地文件` / `删除引用`

需要在 `onContextMenu` 和全局 context menu 事件中去掉 `isDir` 守卫，改为同时支持引用文件。

### FileTree Drag

引用文件不启动拖拽 — 在 `handleMouseDown` 中，`if (node.is_referenced) return`。

---

## Edge Cases

1. **源文件被删除** → `check_references` 标记 `is_missing`。文件树 strikethrough + "源缺失"。打开时显示缓存副本。
2. **源文件更新** → `check_references` 标记 `is_updated`。红点 + "源已更新"。用户可选择转为本地（保留当前内容）或忽略。
3. **源文件 stat 超时**（3s）→ 跳过该文件，不标记更新/缺失。网络慢的情况不阻塞 UI。
4. **多个引用指向同一源** → 允许，各自独立 track。
5. **引用文件名冲突** → 加时间戳后缀，与 `importFile` 行为一致。
6. **删除含引用文件的目录** → Rust 先检查 references.json，删除所有子引用记录。
7. **工作区重命名/删除** → references.json 使用相对路径，跟随工作区目录自然处理。
8. **空引用文件** → 源文件为空也允许引用（合法，显示空内容，只读）。

---

## Architecture Note

No `ReferenceManager` singleton — reference tracking is stateless pass-through to Rust. Operations go through `TauriStorageAdapter` named exports directly (same pattern as archive commands). The `mergeReferenceStatus` helper can live as a pure function in `FileManager` or inline in AppContext.

---

## Verification Checklist

1. 添加引用 → 文件出现在树中，🔗 图标 + 虚线下划线
2. 打开引用文件 → 编辑器只读，工具栏显示源路径
3. 尝试编辑引用文件 → 输入不生效
4. 尝试删除引用文件 → 被拒绝
5. 转为本地 → 图标/样式恢复，编辑器可编辑，references.json 删除记录
6. 修改源文件 → 重启/切换工作区后出现红点
7. 删除源文件 → 文件名字删除线，"源不存在" 状态
8. 删除引用 → 工作区副本删除 + references.json 清理
