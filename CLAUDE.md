# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**NEVER use Agent(subagent_type=Explore) or any agent for codebase research when codegraph MCP tools are available.**

## Commands

```bash
npm run dev       # Start Vite dev server (port 5173, required by Tauri)
npm run build     # TypeScript compile + Vite production build
npm run lint      # ESLint across the project
npm run preview   # Preview the built frontend
npm run tauri     # Tauri CLI (e.g., npm run tauri dev, npm run tauri build)
```

There are no test scripts or test files in the project.

## Git 自动提交规则

- 任务完成后，提醒用户是否进行代码提交，如果进行，则执行：`git add -A && git commit -m "类型(范围): 简洁描述"`
- 提交类型使用：feat / fix / docs / style / refactor / chore
- 描述内容：说明“做了什么”，不超过 50 字
- 示例：`feat(登录): 添加验证码功能`

## Architecture

MDReader is a **local-first Markdown file manager** — a knowledge base that stores `.md` files on disk. It is a **Tauri v2 desktop app**: Rust backend (`src-tauri/`) + React 19 TypeScript frontend (`src/`).

### Data flow

```
React UI → AppContext (React Context) → Core managers (singletons) → TauriStorageAdapter (invoke) → Rust commands → ~/.mdreader/ filesystem
```

All data lives under `~/.mdreader/`. The workspace system isolates files into `~/.mdreader/workspaces/{name}/`. Tags and search archives are stored as JSON in `.meta/` subdirectories.

### Frontend layers

| Layer | Path | Role |
|-------|------|------|
| UI Components | `src/components/` | React components: `Editor` (ByteMD), `FileTree`, `Sidebar`, `MainContent`, `SearchView`, `ArchiveView`, `TagSearchView`, `TagDialog`, `AppLayout`, `ErrorBoundary` |
| State management | `src/context/AppContext.tsx` | Single React Context holding ALL app state: current file, file tree, search results, tags, archives, workspaces, dialog states, and all mutation callbacks. ~500 lines — the central nervous system of the app. |
| Core managers | `src/core/` | Framework-agnostic business logic, exported as singletons: `FileManager`, `SearchEngine`, `TagManager`, `WorkspaceManager`, `ImportExport`, `VirtualFolderManager` |
| IPC bridge | `src/core/TauriStorageAdapter.ts` | Thin `invoke()` wrappers for every Rust command. Does NOT implement `IStorageAdapter` meaningfully — KV methods are no-ops; use the named exports directly. |
| Design tokens | `src/styles/tokens.ts` | Spacing, font sizes, radii, toolbar heights. Used for non-Tamagui inline styles. |
| Tamagui config | `tamagui.config.ts` | Custom light/dark color tokens (`--color-*` CSS variables). Tamagui is used primarily for its CSS variable theme system, not its component library. |

### Core managers

- **FileManager** — CRUD on markdown files and directories via Rust commands. `buildFileTree()` recursively expands directories (depth-limited to 5) for the sidebar tree.
- **SearchEngine** — Wraps MiniSearch for in-memory full-text search. Rust walks the filesystem and returns file content previews; the frontend builds the MiniSearch index. Supports incremental updates (`updateFile`, `removeFile`). `search()` uses AND logic with 300ms debounce at the UI layer.
- **TagManager** — File tagging with a reverse index (`tag → file paths`). Tags persist as JSON via Rust commands. Caches in memory; call `initialize()` on startup.
- **WorkspaceManager** — Multi-workspace lifecycle (create, delete, rename, switch, reorder). The active workspace is managed both in Rust state (`Mutex<Option<String>>`) and persisted to `meta/active_workspace.json`. "Default" workspace always exists and is pinned first.
- **ImportExport** — Import `.md` files from the local filesystem; export workspace as ZIP or single file as HTML.
- **VirtualFolderManager** — Virtual folder structure (logical groupings). Partially implemented; `buildTree()` is a stub.

### Rust backend (`src-tauri/`)

Command modules under `src-tauri/src/commands/`: `files`, `imports`, `exports`, `search`, `tags`, `archive`, `workspace`. Each is a `#[tauri::command]` module.

Key Rust patterns:
- `files_dir(app)` / `meta_dir(app)` resolve the active workspace's files/meta paths from managed state
- `ActiveWorkspace(Mutex<Option<String>>)` is Tauri managed state, synced to disk on change
- `ensure_default_workspace()` auto-creates "Default" workspace and migrates legacy `files/` on first run

### View modes

The app has 4 view modes defined by `ViewMode` type: `'editor' | 'search' | 'archive' | 'tagSearch'`. `MainContent` switches between them. The editor uses ByteMD in split mode (edit + preview panes).

### Keyboard shortcuts (global, in `App.tsx`)

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Toggle search view |
| `Ctrl/Cmd + J` | Toggle dark/light mode |
| `Ctrl/Cmd + S` | Save current file |

### Key patterns

- **No routing library** — view switching is purely state-driven via `viewMode` in AppContext.
- **Auto-save** — the Editor auto-saves 2 seconds after the last change via debounced `setTimeout`.
- **Drag and drop** — workspace reordering uses raw Pointer Events (not a library). Sidebar width is resizable via a drag handle.
- **Dialogs** — all dialogs (new folder, delete confirm, tag management) are inline conditional renders, not a modal system.
- **Plugin dialogs** — Tauri dialog plugin (`@tauri-apps/plugin-dialog`) is dynamically imported only when needed to avoid blocking the initial bundle.

## Coding guidelines (from CodingRule.md)

1. **Think before coding** — state assumptions explicitly. If multiple interpretations exist, present them. If something is unclear, ask.
2. **Simplicity first** — minimum code that solves the problem. No abstractions for single-use code. No unrequested features.
3. **Surgical changes** — touch only what you must. Don't refactor adjacent code. Match existing style. Remove only imports/variables your changes made unused.
4. **Goal-driven execution** — define verifiable success criteria. For multi-step tasks, state a brief plan with verification steps.

## CodeGraph — Code Intelligence

This project is indexed by **CodeGraph** (39 files, 405 nodes, 774 edges). Use the CodeGraph MCP tools for codebase exploration instead of grep/glob — they provide structural awareness of the codebase.

> Index stale? Run `codegraph sync` or `codegraph index` from the project root.

### Available MCP Tools

| Tool | Use for |
|------|---------|
| `codegraph_search` | Search for symbols by name or concept |
| `codegraph_node` | Get full details of a specific node (file, function, struct, etc.) |
| `codegraph_callers` | Find all functions/methods that call a given symbol |
| `codegraph_callees` | Find all functions/methods called by a given symbol |
| `codegraph_impact` | Analyze blast radius — what is affected by changing a symbol |
| `codegraph_files` | Get project file structure from the index |
| `codegraph_explore` | Explore codebase structure and relationships |
| `codegraph_status` | Check index freshness and statistics |

### Usage Guidelines

- **Prefer CodeGraph over grep/glob** when exploring code structure, finding callers/callees, or understanding dependencies.
- **Run `codegraph_impact` before refactoring** a function that has many callers — check the blast radius first.
- **Use `codegraph_search`** to find relevant symbols when approaching unfamiliar code, rather than guessing file names.
- **Use `codegraph_node`** to get full context on a symbol (definition, references, type info) in one call.
