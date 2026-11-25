<div align="center">

# 📝 MDReader

**A local-first Markdown knowledge base for your desktop**

*本地优先的 Markdown 知识库桌面应用*

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Rust-1.77+-DEA584?style=flat&logo=rust&logoColor=white" alt="Rust 1.77+" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat" alt="MIT License" />
</p>

<p align="center">
  <a href="./README.md">简体中文</a> | <b>English</b>
</p>

</div>

---

## Introduction

**MDReader** is a local-first Markdown knowledge base desktop app. It turns the `.md` files scattered across your disk into a searchable, taggable, workspace-organized knowledge base — no cloud, no database, no lock-in. Your notes are always just plain Markdown files.

- 🔒 **Fully local data** — everything is stored in `~/.mdreader/`, never uploaded or sent over the network
- 📄 **Plain file storage** — no proprietary format; open your notes with any other tool at any time
- ⚡ **Native and lightweight** — built on Tauri v2 with a small installer and low memory footprint
- 🌏 **Bilingual UI** — switch between Simplified Chinese and English with one click

## ✨ Features

| Feature | Description |
|---------|-------------|
| **WYSIWYG Markdown editing** | A two-pane editor powered by ByteMD, supporting GFM, syntax highlighting, and Mermaid diagrams; changes auto-save 2 seconds after you stop typing |
| **Full-text search** | Rust walks the filesystem while the frontend builds a MiniSearch index; multiple keywords are space-separated with AND logic and a 300ms debounce, and results include filename matches and content snippets |
| **Search archives** | Save a set of search results as an archive to revisit later; up to 50 archives are kept |
| **Tag system** | Add multiple tags to a file, maintain a reverse `tag → file` index, and browse files through a dedicated tag search view |
| **Workspace isolation** | Each workspace has its own files and metadata directories; create, rename, delete, drag to reorder, and switch quickly. The `Default` workspace always exists |
| **External file references** | Reference a `.md` file anywhere on disk without copying it; referenced files open read-only, you're warned if the source goes missing, and you can convert a reference into a local copy with one click |
| **File management** | The file tree supports creating files/folders, renaming, deleting, and dragging files into a target folder or the root |
| **Import and export** | Import local `.md` files, export an entire workspace as ZIP, or export a single file as HTML |
| **Dark mode** | Light/dark theme switching that follows the system preference by default and remembers your choice, including the native title bar theme |
| **Internationalization** | App-wide Chinese/English switching with dictionaries fully decoupled from the UI |

<img width="1920" height="1038" alt="image" src="https://github.com/user-attachments/assets/aed8468a-d9b5-4727-a828-a14b2c6701f1" />

## 🚀 Quick Start

### Requirements

| Dependency | Version | Purpose |
|------------|---------|---------|
| [Node.js](https://nodejs.org/) | ≥ 20 | Frontend build |
| [Rust](https://rustup.rs/) | ≥ 1.77 | Tauri backend compilation |
| System dependencies | — | See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) |

### Run

```bash
# 1. Clone the repository
git clone https://github.com/AlvinDever/mdreader.git
cd mdreader

# 2. Install frontend dependencies
npm install

# 3. Start the desktop app in development mode (Vite port is fixed at 5173)
npm run tauri dev
```

### Build

```bash
npm run tauri build
```

Installers are generated under `src-tauri/target/release/bundle/`. You can also build the frontend alone with `npm run build`.

## 📖 Usage Guide

### Files and folders

- The sidebar toolbar lets you create files/folders, add references, import files, and export ZIP
- Drag files in the file tree to move them to another folder or the root
- Click a filename to rename it in place; duplicate names are auto-renamed with a notice

### Search and archives

Press `Ctrl/Cmd + K` to open search and enter multiple space-separated keywords for an AND search. Turn on "Save search results" in the search bar to save the current search as an archive, then revisit it later under "Search archives" in the sidebar.

### Tags

1. Open a file in the editor and click the tag button in the toolbar
2. Type tags separated by spaces to add several at once
3. Use "Tag search" at the bottom of the sidebar to filter files by tag

### Workspaces

Workspaces keep different projects completely separated:

- **Create**: click `+` in the "Workspaces" section at the bottom of the sidebar
- **Switch**: click a workspace name
- **Rename / delete**: click the corresponding icon or use the context menu
- **Reorder**: drag workspace entries directly

On first launch a `Default` workspace is created automatically, and the legacy `files/` directory is migrated into it.

### Referenced files

Click the 🔗 button in the sidebar and pick any `.md` file on disk to create a reference. Referenced files are **read-only** in the editor and show their source path; if the source file is moved or deleted, the reference is marked "Source missing" and you can convert it to a local copy or remove the reference link.

### Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Open / close search |
| `Ctrl/Cmd + J` | Toggle dark / light mode |
| `Ctrl/Cmd + S` | Save the current file |

## 🧱 Tech Stack

| Layer | Technology | Role |
|-------|------------|------|
| Desktop shell | [Tauri v2](https://v2.tauri.app/) | Native window, filesystem access, system dialogs |
| Frontend | [React 19](https://react.dev/) + [TypeScript 6](https://www.typescriptlang.org/) | Components and state management |
| Build | [Vite 8](https://vite.dev/) | Dev server and production build |
| Editor | [ByteMD](https://github.com/bytedance/bytemd) | Split-pane Markdown editing (GFM / highlighting / Mermaid) |
| Search | [MiniSearch](https://github.com/lucaong/minisearch) | Frontend full-text search |
| Theming | [Tamagui](https://tamagui.dev/) | Light/dark themes based on CSS variables |
| Icons | [Lucide](https://lucide.dev/) | Consistent icon set |
| Backend | [Rust](https://www.rust-lang.org/) | File I/O, index building, ZIP / HTML export, reference tracking |

## 🏗️ Architecture

```
React UI → AppContext → Core Managers → TauriStorageAdapter → Rust Commands → ~/.mdreader/
```

| Layer | Directory | Responsibility |
|-------|-----------|----------------|
| UI components | `src/components/` | Editor, file tree, search, tags, archives, sidebar, dialogs |
| Global state | `src/context/AppContext.tsx` | A single Context holding the current file, file tree, search results, tags, archives, workspaces, and all mutations |
| Business logic | `src/core/` | Framework-agnostic manager singletons: `FileManager`, `SearchEngine`, `TagManager`, `WorkspaceManager`, `ImportExport` |
| IPC bridge | `src/core/TauriStorageAdapter.ts` | `invoke()` wrappers around Rust commands |
| Rust backend | `src-tauri/src/commands/` | `files` / `search` / `tags` / `archive` / `workspace` / `references` / `imports` / `exports` command modules |

### Data storage

```
~/.mdreader/
├── workspaces/
│   ├── Default/
│   │   ├── *.md              # Markdown files of the active workspace
│   │   └── .meta/            # Metadata such as tags and search archives (JSON)
│   └── <workspace-name>/
├── meta/
│   ├── active_workspace.json # Currently active workspace
│   └── workspace_order.json  # Workspace ordering
└── files/                    # Legacy directory (auto-migrated to Default on first launch)
```

## 📁 Project Structure

```
├── src/
│   ├── components/            # UI components
│   ├── context/AppContext.tsx # Global state hub
│   ├── core/                  # Business managers and IPC wrappers
│   ├── hooks/useDarkMode.ts   # Theme management
│   ├── i18n/                  # Chinese/English dictionaries
│   └── styles/tokens.ts       # Design tokens
├── src-tauri/
│   ├── src/commands/          # Rust command modules
│   ├── capabilities/          # Tauri permission configuration
│   └── tauri.conf.json        # App configuration
└── tamagui.config.ts          # Theme variable configuration
```

## 🛠️ Development

```bash
npm run dev       # Start the Vite dev server only (port 5173)
npm run build     # TypeScript compile + Vite production build
npm run lint      # ESLint check
npm run tauri     # Tauri CLI
```

The project currently has **no automated tests**. Before submitting, at least run `npm run build` (which includes type checking) and `npm run lint`, and verify the functionality manually.

### Contributing

Issues and pull requests are welcome:

1. Branch off `main` with a descriptive name, e.g. `feat/xxx` or `fix/xxx`
2. Keep changes focused; avoid unrelated refactors
3. Follow the existing code style: 2-space indentation, no semicolons in TypeScript, PascalCase for components
4. Use the `type(scope): description` commit message format, where type is one of `feat / fix / docs / style / refactor / chore`

## 🗺️ Roadmap

- [ ] File encryption — optional at-rest encryption for sensitive knowledge bases
- [ ] Git integration — commit, diff viewing, and history browsing inside the app
- [ ] Plugin system — extend editor and sidebar capabilities

## 📄 License

This project is open source under the [MIT License](./LICENSE).

```
MIT License

Copyright (c) 2026 Alvin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

<div align="center">
  <sub>If MDReader helps you, a ⭐ would be much appreciated</sub>
</div>
