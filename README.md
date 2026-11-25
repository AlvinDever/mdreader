<div align="center">

# 📝 MDReader

**本地优先的 Markdown 知识库桌面应用**

*A local-first Markdown knowledge base for your desktop*

<p align="center">
  <img src="https://img.shields.io/badge/Tauri-v2-FFC131?style=flat&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Rust-1.77+-DEA584?style=flat&logo=rust&logoColor=white" alt="Rust 1.77+" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=flat" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat" alt="MIT License" />
</p>

<p align="center">
  <b>简体中文</b> | <a href="./README.en.md">English</a>
</p>

</div>

---

## 简介

**MDReader** 是一个本地优先的 Markdown 知识库桌面应用。它把散落在磁盘上的 `.md` 文件组织成可搜索、可标记、可分工作区管理的知识库——没有云端、没有数据库、没有锁定，你的笔记始终就是普通 Markdown 文件。

- 🔒 **数据完全本地** —— 所有内容保存在 `~/.mdreader/`，不联网、不上传
- 📄 **纯文件存储** —— 没有任何私有格式，随时可以用其他工具打开
- ⚡ **原生轻量** —— 基于 Tauri v2，安装包小、内存占用低
- 🌏 **中英双语** —— 界面支持简体中文 / English 一键切换

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| **所见即所得的 Markdown 编辑** | 基于 ByteMD 的双栏编辑器，支持 GFM、代码高亮与 Mermaid 图表，编辑 2 秒后自动保存 |
| **全文搜索** | Rust 遍历文件系统，前端用 MiniSearch 建立索引；多关键词空格分隔、默认 AND 逻辑、300ms 防抖，结果包含文件名匹配与内容片段 |
| **搜索归档** | 可将一次搜索结果保存为归档，随时回看历史检索结果，最多保留 50 条 |
| **标签系统** | 为文件添加多个标签，维护 `标签 → 文件` 反向索引，提供独立的标签搜索视图 |
| **工作区隔离** | 每个工作区拥有独立的文件与元数据目录；支持新建、重命名、删除、拖拽排序与快速切换，`Default` 工作区始终存在 |
| **引用外部文件** | 直接引用磁盘任意位置的 `.md` 文件而不复制，引用文件以只读方式打开，源文件丢失时会给出提示，也可一键转为本地副本 |
| **文件管理** | 文件树支持新建文件 / 文件夹、重命名、删除，以及拖拽文件到目标目录或根目录 |
| **导入与导出** | 导入本地 `.md` 文件、将整个工作区导出为 ZIP、或将单个文件导出为 HTML |
| **深色模式** | 亮 / 暗主题切换，默认跟随系统偏好并记住选择，同时同步原生标题栏主题 |
| **国际化** | 全应用的中英文切换，词典与 UI 完全解耦 |

<img width="1920" height="1038" alt="image" src="https://github.com/user-attachments/assets/aed8468a-d9b5-4727-a828-a14b2c6701f1" />

## 🚀 快速开始

### 环境要求

| 依赖 | 版本 | 用途 |
|------|------|------|
| [Node.js](https://nodejs.org/) | ≥ 20 | 前端构建 |
| [Rust](https://rustup.rs/) | ≥ 1.77 | Tauri 后端编译 |
| 系统依赖 | — | 参考 [Tauri 前置条件](https://v2.tauri.app/start/prerequisites/) |

### 运行

```bash
# 1. 克隆仓库
git clone https://github.com/AlvinDever/mdreader.git
cd mdreader

# 2. 安装前端依赖
npm install

# 3. 以开发模式启动桌面应用（Vite 端口固定为 5173）
npm run tauri dev
```

### 打包

```bash
npm run tauri build
```

安装包会生成在 `src-tauri/target/release/bundle/`。也可以只构建前端：`npm run build`。

## 📖 使用指南

### 文件与文件夹

- 侧边栏操作栏可新建文件 / 文件夹、添加引用、导入文件、导出 ZIP
- 在文件树中拖拽文件即可移动到其他目录或根目录
- 文件名可直接点击修改，重名时会自动重命名并提示

### 搜索与归档

按 `Ctrl/Cmd + K` 打开搜索，输入多个关键词（空格分隔）进行 AND 检索。在搜索栏中开启「保存搜索结果」，即可把当前检索保存为归档，之后在侧边栏「搜索归档」中回看。

### 标签

1. 在编辑器中打开文件，点击工具栏的标签按钮
2. 输入标签，空格分割即可批量添加
3. 通过侧边栏底部「标签搜索」按标签筛选文件

### 工作区

工作区用于把不同项目彻底隔离开：

- **新建**：侧边栏底部「工作区」区域点击 `+`
- **切换**：点击工作区名称
- **重命名 / 删除**：点击对应图标或右键菜单
- **排序**：直接拖拽工作区条目

首次启动会自动创建 `Default` 工作区，旧版 `files/` 目录也会自动迁移到其中。

### 引用文件

点击侧边栏的 🔗 按钮，选择磁盘上任意 `.md` 文件即可建立引用。引用文件在编辑器中为**只读**状态，并显示源文件路径；源文件被移动或删除时会标记为「源不存在」，你可以把它转为本地副本或删除引用链接。

### 键盘快捷键

| 快捷键 | 操作 |
|--------|------|
| `Ctrl/Cmd + K` | 打开 / 关闭搜索 |
| `Ctrl/Cmd + J` | 切换深色 / 浅色模式 |
| `Ctrl/Cmd + S` | 保存当前文件 |

## 🧱 技术栈

| 层次 | 技术 | 作用 |
|------|------|------|
| 桌面外壳 | [Tauri v2](https://v2.tauri.app/) | 原生窗口、文件系统访问、系统对话框 |
| 前端 | [React 19](https://react.dev/) + [TypeScript 6](https://www.typescriptlang.org/) | 组件与状态管理 |
| 构建 | [Vite 8](https://vite.dev/) | 开发服务器与生产构建 |
| 编辑器 | [ByteMD](https://github.com/bytedance/bytemd) | 分栏 Markdown 编辑（GFM / 高亮 / Mermaid） |
| 搜索 | [MiniSearch](https://github.com/lucaong/minisearch) | 前端全文检索 |
| 主题 | [Tamagui](https://tamagui.dev/) | 基于 CSS 变量的亮 / 暗主题 |
| 图标 | [Lucide](https://lucide.dev/) | 统一图标体系 |
| 后端 | [Rust](https://www.rust-lang.org/) | 文件 I/O、索引构建、ZIP / HTML 导出、引用跟踪 |

## 🏗️ 架构

```
React UI → AppContext → Core Managers → TauriStorageAdapter → Rust Commands → ~/.mdreader/
```

| 层 | 目录 | 职责 |
|----|------|------|
| UI 组件 | `src/components/` | 编辑器、文件树、搜索、标签、归档、侧边栏、对话框 |
| 全局状态 | `src/context/AppContext.tsx` | 单一 Context 承载当前文件、文件树、搜索结果、标签、归档、工作区及全部变更操作 |
| 业务逻辑 | `src/core/` | 与框架无关的管理器单例：`FileManager`、`SearchEngine`、`TagManager`、`WorkspaceManager`、`ImportExport` |
| IPC 桥接 | `src/core/TauriStorageAdapter.ts` | 对 Rust 命令的 `invoke()` 封装 |
| Rust 后端 | `src-tauri/src/commands/` | `files` / `search` / `tags` / `archive` / `workspace` / `references` / `imports` / `exports` 命令模块 |

### 数据存储

```
~/.mdreader/
├── workspaces/
│   ├── Default/
│   │   ├── *.md              # 当前工作区的 Markdown 文件
│   │   └── .meta/            # 标签、搜索归档等元数据（JSON）
│   └── <工作区名>/
├── meta/
│   ├── active_workspace.json # 当前活动工作区
│   └── workspace_order.json  # 工作区排序
└── files/                    # 旧版目录（首次启动自动迁移至 Default）
```

## 📁 项目结构

```
├── src/
│   ├── components/            # UI 组件
│   ├── context/AppContext.tsx # 全局状态中枢
│   ├── core/                  # 业务管理器与 IPC 封装
│   ├── hooks/useDarkMode.ts   # 主题管理
│   ├── i18n/                  # 中英文词典
│   └── styles/tokens.ts       # 设计令牌
├── src-tauri/
│   ├── src/commands/          # Rust 命令模块
│   ├── capabilities/          # Tauri 权限配置
│   └── tauri.conf.json        # 应用配置
└── tamagui.config.ts          # 主题变量配置
```

## 🛠️ 开发

```bash
npm run dev       # 仅启动 Vite 开发服务器（端口 5173）
npm run build     # TypeScript 编译 + Vite 生产构建
npm run lint      # ESLint 检查
npm run tauri     # Tauri CLI
```

项目目前**没有自动化测试**，提交前请至少执行 `npm run build`（含类型检查）与 `npm run lint`，并手动验证功能。

### 贡献

欢迎提交 Issue 与 Pull Request：

1. 从 `main` 拉出描述性的分支，例如 `feat/xxx`、`fix/xxx`
2. 保持改动聚焦，不做无关重构
3. 遵循现有代码风格：2 空格缩进、TypeScript 不使用分号、组件使用 PascalCase 命名
4. 提交信息使用 `类型(范围): 描述` 格式，类型取 `feat / fix / docs / style / refactor / chore`

## 🗺️ 路线图

- [ ] 文件加密 —— 为敏感知识库提供可选的静态加密
- [ ] Git 集成 —— 在应用内完成提交、差异查看与历史回溯
- [ ] 插件系统 —— 扩展编辑器与侧边栏能力

## 📄 许可证

本项目基于 [MIT License](./LICENSE) 开源。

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
  <sub>如果 MDReader 对你有帮助，欢迎点个 ⭐</sub>
</div>
