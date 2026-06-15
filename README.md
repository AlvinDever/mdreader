

<div align="center">

# 📝 ByteMd 2

**Local-first Markdown Knowledge Base — Manage, Search, and Organize Your `.md` Files with Ease**

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2.11-FFC131?style=flat&logo=tauri&logoColor=white" alt="Tauri v2.11" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Rust-1.77+-DEA584?style=flat&logo=rust&logoColor=white" alt="Rust 1.77+" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript 6.0" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat" alt="MIT License" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat" alt="Cross Platform" />
</p>

**English** · [简体中文](./README.zh-CN.md)

---

</div>

## 🚀 Overview

**ByteMd** is a desktop application that turns your local Markdown files into a powerful, searchable knowledge base. Built with **Tauri v2** for a native, lightweight experience, it combines a **ByteMD editor** with **full-text search**, **tagging**, **workspaces**, and **reference file management**.

> All your data stays on your machine — no cloud, no servers, no lock-in.

![Screenshot placeholder](https://via.placeholder.com/800x500/1a1a2e/e0e0e0?text=ByteMd+Editor+%7C+Screenshot+Coming+Soon)

---

## ✨ Core Features

### 📄 **Rich Markdown Editing**
Split-pane editing with **ByteMD** — GitHub Flavored Markdown, syntax highlighting, and Mermaid diagram support in both edit and preview views.

### 🔍 **Full-Text Search**
Powered by **MiniSearch** with AND logic, instant 300ms debounced search across all your files. Search results include snippets and filename matching with scoring.

### 🏷️ **Tag Management**
Flexible tagging system with a reverse-index structure. Add, remove, and search by tags. Every file can carry multiple tags for cross-cutting organization.

### 📂 **Workspace Isolation**
Multiple workspaces keep your projects separate. Each workspace lives in its own directory (`~/.ByteMd/workspaces/<name>/`). Fast switching, rename, and reorder support.

### 📎 **Reference File Linking**
Reference external `.md` files from anywhere on your filesystem without copying them. Visual indicators show when a referenced file has been updated or gone missing.

### 🗂️ **Virtual Folder Organization**
Logical groupings that sit above the physical file tree — organize files across directories without moving them on disk.

### 🌙 **Dark Mode**
Built-in dark/light theme toggle with smooth CSS variable transitions. Easy on the eyes, day or night.

### 🔧 **Import & Export**
Import `.md` files from anywhere on disk, export your workspace as a ZIP archive, or export a single file as HTML.

---

## 🖥️ Screenshots

> *Screenshots coming soon — the project is in active early development.*

| Editor View | Search View | Tags View |
|:---:|:---:|:---:|
| ![Editor](https://via.placeholder.com/300x200/1a1a2e/ffffff?text=Editor) | ![Search](https://via.placeholder.com/300x200/1a1a2e/ffffff?text=Search) | ![Tags](https://via.placeholder.com/300x200/1a1a2e/ffffff?text=Tags) |

---

## 📦 Installation

### Prerequisites

| Dependency | Version | Purpose |
|-----------|---------|---------|
| [Node.js](https://nodejs.org/) | ≥ 20 | Frontend build tooling |
| [Rust](https://rustup.rs/) | ≥ 1.77 | Tauri backend compilation |
| System dependencies | — | See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) |

### Step-by-step

```bash
# 1. Clone the repository
git clone https://github.com/<your-org>/ByteMd-desktop.git
cd ByteMd-desktop

# 2. Install frontend dependencies
npm install

# 3. Run in development mode
npm run tauri dev
```

The app window will open with hot-reload enabled. Edit files in `src/` and the UI updates instantly.

### Production Build

```bash
npm run tauri build
```

The bundled installer will be available in `src-tauri/target/release/bundle/`.

---

## 🎯 Usage

### Creating Your First File

Navigate to the sidebar and click the **+** button (or right-click the file tree):

- `New File` — creates an untitled markdown file in the current folder
- `New Folder` — creates a subdirectory in the current folder
- Files are auto-saved 2 seconds after the last keystroke

### Searching Files

Press `Ctrl+K` (`Cmd+K` on macOS) to toggle search. Type keywords separated by spaces — the search uses AND logic, so `react hooks` finds files containing both terms.

### Using Tags

1. Open a file in the editor
2. Click the tag icon to open the tag manager
3. Add tags like `#project-alpha` or `#meeting-notes`
4. Use the **Tag Search** in the sidebar footer to find all files with a specific tag

### Managing Workspaces

Workspaces keep different projects isolated:

- **Create**: Click `+` at the bottom of the sidebar
- **Switch**: Click a workspace name
- **Rename**: Click the ✏ icon next to a workspace
- **Reorder**: Drag and drop workspaces by their handle

The **Default** workspace is created automatically on first launch.

### Reference Files

```bash
# 1. Click the link icon 🔗 in the sidebar toolbar
# 2. Select an .md file from anywhere on your filesystem
# 3. The file appears in your tree with a dotted underline
# 4. Right-click to convert it to a local copy or remove the reference
```

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Toggle search view |
| `Ctrl/Cmd + J` | Toggle dark/light mode |
| `Ctrl/Cmd + S` | Save current file |

---

### Key Tech Stack

| Layer | Technology | Role |
|-------|-----------|------|
| **Desktop Shell** | [Tauri v2](https://v2.tauri.app/) | Native window, system APIs, filesystem access |
| **Frontend** | [React 19](https://react.dev/) + [TypeScript 6](https://www.typescriptlang.org/) | UI components and state |
| **Editor** | [ByteMD](https://github.com/bytedance/bytemd) | Split-pane markdown editing with GFM, highlight, Mermaid |
| **Search** | [MiniSearch](https://github.com/lucaong/minisearch) | Client-side full-text search engine |
| **Icons** | [Lucide](https://lucide.dev/) | Clean, consistent iconography |
| **Theme** | [Tamagui](https://tamagui.dev/) | CSS variable-based dark/light theming |
| **Backend** | [Rust](https://www.rust-lang.org/) | File I/O, search indexing, ZIP archive, reference tracking |

---

## 🤝 Contributing

We welcome contributions! Whether it's a bug fix, a new feature, or better documentation.

### Getting Started

```bash
# Fork and clone
git clone https://github.com/<your-org>/ByteMd-desktop.git
cd ByteMd-desktop

# Install dependencies
npm install

# Start development
npm run tauri dev
```

### Development Workflow

1. **Pick an issue** — look for [good first issues](https://github.com/<your-org>/ByteMd-desktop/labels/good%20first%20issue) or open one to discuss your idea first.
2. **Branch off `main`** — use a descriptive name: `feat/virtual-folder-drag`, `fix/search-debounce`.
3. **Keep changes surgical** — touch only what you must. No refactoring of unrelated code.
4. **Match the style** — the codebase uses 2-space indentation, no semicolons in TypeScript, and PascalCase for components.
5. **Test manually** — open the app, verify your change works end-to-end. There are no automated tests yet.
6. **Open a PR** — describe what you changed and why.

### Code Conventions

- **React Components**: Named exports, functional components with hooks
- **State**: AppContext is the single source of truth; avoid adding local state for cross-component concerns
- **Rust**: `snake_case` commands in `src-tauri/src/commands/`, each module is a `#[tauri::command]` group
- **Styling**: Inline `React.CSSProperties` objects for component-level styles; `src/styles/tokens.ts` for shared design tokens

### PR Checklist

- [ ] Change is minimal and focused
- [ ] No new unused imports or variables
- [ ] Linter passes (`npm run lint`)
- [ ] TypeScript compiles (`npm run build`)
- [ ] Tested manually in the running app

---

## 🗺️ Roadmap

- [ ] **File Encryption** — optional at-rest encryption for sensitive workspaces
- [ ] **Git Integration** — commit, diff, and history within the app
- [ ] **Plugin System** — extend the editor and sidebar with community plugins

---

## 📄 License

**GPL v3.0** — see [LICENSE](./GPL-3.0 LICENSE) for details.

Built with ❤️ for the Markdown community.

---

<div align="center">
  <sub>If you find ByteMd useful, give it a ⭐! Contributions and feedback are always welcome.</sub>
</div>