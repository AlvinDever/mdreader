# MDReader 应用设计文档

> **版本** 7.0 | **最后更新** 2026-06-04 | **双平台独立系统（Android + Tauri 桌面端）**

基于 React Native（Android）+ Tauri（Windows 桌面端）的本地优先 Markdown 文件管理器，覆盖 Android 手机与 Windows 桌面双端，各自独立运行。

**核心特性：** 私有沙盒存储、双端独立内容区、Tauri 桌面应用（系统 WebView + Rust 后端，包体积 ~5MB）、全文检索（文件名 + 内容摘要）、标签系统、一键导出 ZIP。

---

## 目录

- [一、项目概述](#一项目概述)
- [二、需求规格](#二需求规格)
- [三、技术架构](#三技术架构)
- [四、平台设计](#四平台设计)
- [五、数据模型](#五数据模型)
- [六、模块设计](#六模块设计)
- [七、用户界面设计](#七用户界面设计)
- [八、技术栈与依赖](#八技术栈与依赖)
- [九、开发路线图](#九开发路线图)
- [十、风险评估](#十风险评估)
- [十一、附录](#十一附录)

---

## 一、项目概述

### 1.1 项目背景

参考 [zakirullin/files.md](https://github.com/zakirullin/files.md) 的设计理念——纯本地优先、数据所有权归用户、纯文本 MD 文件承载内容。MDReader 将其扩展为**双端（Android + Windows 桌面）**的 Markdown 管理工具，双端各自独立运行，无网络依赖。

### 1.2 核心目标

| 目标 | 描述 |
|------|------|
| 双端覆盖 | Android 手机 App（React Native CLI）+ Windows 桌面应用（Tauri + React），各自独立运行 |
| 私有存储 | 所有文件保存在各设备私有目录，零额外权限 |
| 内容隔离 | 手机端与 PC 端各自维护独立的内容区和数据库，互不干扰 |
| 轻量桌面壳 | PC 端基于 Tauri（系统原生 WebView + Rust 后端），包体积 ~5MB，无需额外运行时 |
| 文件管理 | 树形结构浏览、Markdown 编辑 + 实时预览、虚拟文件夹管理 |
| 全文搜索 | 文件名 + 文件内容关键字搜索，展示匹配摘要，支持搜索归档 |
| 标签系统 | 文件标签管理 + 标签反向搜索 |
| 多源导入 | 本地文件选择导入、远程 URL 下载导入 |
| 打包导出 | 一键将私有目录打包为 ZIP 导出 |

### 1.3 目标用户

- 重度 Markdown 使用者，在手机或 PC 上需要管理笔记/文档
- 注重数据所有权，希望文件可随时导出、迁移，不依赖云服务
- 需要全文检索和标签系统来管理大量 Markdown 笔记的用户
- 偏好轻量工具，不愿安装几百 MB 的桌面应用壳

### 1.4 非目标（V1 不包含）

| 非目标 | 说明 |
|--------|------|
| iOS 支持 | 仅 Android，显著降低原生模块开发量 |
| 跨设备同步 | 双端各自独立系统，不做局域网/云端同步 |
| 远端编辑 | 仅本地编辑，不跨设备操作 |
| 自动设备发现 | 无网络通信需求 |
| macOS / Linux 支持 | V1 仅 Windows + Android，Tauri 具备跨平台能力，V2 可扩展 |
| Electron | Tauri 替代 Electron，系统 WebView 无需捆绑 Chromium |
| Android 5 年前版本 | 最低支持 Android 12（API 31，2021 年发布） |

---

## 二、需求规格

### 2.1 功能需求（按优先级）

#### P0 — 核心功能（MVP 必须）

| 编号 | 功能 | 平台 | 描述 |
|------|------|------|------|
| F01 | 私有目录文件浏览 | 双端 | 树形结构展示所有文件夹和 MD 文件 |
| F02 | MD 文件编辑 | 双端 | 编辑器 + 实时预览（分屏/切换模式） |
| F03 | 文件 CRUD | 双端 | 新建、重命名、删除文件/文件夹 |
| F04 | 虚拟文件夹管理 | 双端 | 创建/重命名/删除虚拟文件夹，拖入/移出文件 |
| F05 | `.files.md` 结构持久化 | 双端 | 自动维护虚拟文件夹配置 |
| F06 | 本地 MD 导入 | 双端 | Android 通过系统文件选择器；PC 通过原生文件对话框 |
| F07 | ZIP 打包导出 | 双端 | 打包私有目录为 ZIP 并保存 |
| F08 | 全文搜索 | 双端 | 文件名 + 内容关键字搜索，展示摘要高亮 |
| F09 | 侧边栏 + 主内容区布局 | 双端 | 参考 files.md 设计；移动端支持自动隐藏 |

#### P1 — 重要功能

| 编号 | 功能 | 平台 | 描述 |
|------|------|------|------|
| F10 | 远程 URL 导入 | 双端 | 输入 URL 下载 .md 文件 |
| F11 | 搜索归档管理 | 双端 | 保存搜索结果，侧边栏固定入口，支持回看和删除 |
| F12 | 文件标签管理 | 双端 | 为文件添加/删除标签，空格自动分割 |
| F13 | 标签搜索 | 双端 | 通过标签反向查找关联文件 |

#### P2 — 增强功能

| 编号 | 功能 | 平台 | 描述 |
|------|------|------|------|
| F14 | 深色模式 | 双端 | 跟随系统或手动切换 |
| F15 | 响应式侧边栏 | PC | 屏幕宽度 ≥ 900px 时侧边栏常驻 |
| F16 | 导出为 HTML | 双端 | 将 .md 文件导出为自包含 HTML 文档 |
| F17 | PC 端 .msi/.exe 分发 | PC | Tauri bundler 生成原生安装包 |

### 2.2 非功能需求

| 类别 | 要求 |
|------|------|
| 平台-Android | Android 12（API 31）及以上，覆盖最近 5 年设备 |
| 平台-Windows | Windows 10 1809+ 或 Windows 11，WebView2 已内置 |
| 性能-搜索 | 100 个文件内搜索结果 < 500ms，500 个文件内 < 2s |
| 性能-编辑器 | 打开 < 1MB 的 MD 文件 < 1s |
| 安全性-存储 | 所有文件在应用私有目录内，不申请外部存储权限 |
| 离线可用 | 纯本地应用，不依赖网络连接 |

### 2.3 平台功能矩阵

| 功能 | Android | Windows (Tauri) |
|------|:---:|:---:|
| 文件本地编辑 | ✅ | ✅ |
| 虚拟文件夹 | ✅ | ✅ |
| 全文搜索 | ✅ | ✅（WebView，MiniSearch） |
| 标签管理 | ✅ | ✅ |
| 文件系统直接访问 | ✅（私有目录） | ✅（Rust std::fs，用户目录） |
| 文件选择器导入 | ✅（DocumentPicker） | ✅（原生文件对话框） |
| ZIP 导出 | ✅（SAF） | ✅（原生保存对话框） |
| 远程 URL 导入 | ✅ | ✅ |
| 导出为 HTML | ✅ | ✅ |
| 深色模式 | ✅ | ✅ |
| 侧边栏自动隐藏 | ✅（< 600dp） | ❌（常驻可折叠） |
| 手势滑动 | ✅ | ❌（使用鼠标点击） |
| 原生窗口/应用启动 | — | ✅（Tauri 原生窗口） |

---

## 三、技术架构

### 3.1 整体架构图

```
┌──────────────────────────────────────────────────────────────────────────┐
│                       共享业务逻辑层 (TypeScript)                          │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────┐ ┌──────────┐ │
│  │ 文件管理   │ │ MD配置管理 │ │ 导入导出   │ │ 虚拟目录  │ │ 搜索引擎 │ │
│  └────────────┘ └────────────┘ └────────────┘ └──────────┘ └──────────┘ │
│  ┌────────────┐ ┌────────────────────────────────────────────────────┐  │
│  │ 标签管理   │ │              存储适配层 (IStorageAdapter)           │  │
│  └────────────┘ └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
                                    │
          ┌─────────────────────────┴─────────────────────────┐
          ▼                                                   ▼
┌──────────────────────────┐                   ┌──────────────────────────┐
│    Android 平台层         │                   │   Tauri 桌面平台层        │
│                          │                   │                          │
│  React Native 0.85       │                   │  ┌────────────────────┐   │
│  + New Architecture      │                   │  │ Tauri WebView      │   │
│                          │                   │  │ (系统 WebView2)    │   │
│  ┌────────────────────┐  │                   │  │ React + Tamagui    │   │
│  │ 文件系统            │  │                   │  └────────┬───────────┘   │
│  │ react-native-      │  │                   │           │ IPC (invoke)  │
│  │ file-access        │  │                   │  ┌────────▼───────────┐   │
│  └────────────────────┘  │                   │  │ Rust 后端           │   │
│  ┌────────────────────┐  │                   │  │                    │   │
│  │ AsyncStorage       │  │                   │  │ · 文件系统 (std::fs)│   │
│  │ (元数据键值存储)    │  │                   │  │ · JSON 元数据存储   │   │
│  └────────────────────┘  │                   │  │ · Tauri Commands    │   │
└──────────────────────────┘                   └──────────────────────┘   │
                                               └──────────────────────────┘
```

### 3.2 架构决策记录（ADR）

| 决策点 | 选择 | 理由 |
|--------|------|------|
| 移动端框架 | React Native CLI（非 Expo） | 需要原生文件系统访问能力，Expo 受限 |
| PC 端架构 | **Tauri（Rust 后端 + 系统 WebView 前端）** | 包体积 ~5MB，系统原生 WebView2 无需捆绑 Chromium；Rust 提供原生性能的文件系统操作；前端通过 IPC（invoke）调用 Rust 命令 |
| UI 组件库 | Tamagui | 天然支持 React Native + React DOM 双端，统一 Design Token 系统 |
| Web 构建工具 | Vite | Tauri 官方推荐，快速 HMR，开箱即用的 React + TypeScript 支持 |
| 跨平台策略 | 共享业务逻辑 + 适配平台层 | 通过 IStorageAdapter 接口隔离平台差异；Tauri 端通过 IPC 桥接 Rust 与前端 |
| 代码组织 | Monorepo（Yarn Workspaces） | `packages/shared` / `packages/mobile` / `packages/desktop` |
| PC 端分发 | Tauri 原生打包（`.msi` / `.exe`） | Tauri 内置 bundler，生成系统原生安装包，无需用户安装任何运行时 |
| 双端关系 | 各自独立系统 | 手机端和 PC 端无网络通信，各自维护独立内容区 |

### 3.3 Monorepo 代码组织

```
MDReader/
├── package.json                    # workspace root
├── tsconfig.base.json
├── packages/
│   ├── shared/                     # 共享业务逻辑（纯 TS，零平台依赖）
│   │   ├── src/
│   │   │   ├── core/               # 文件管理、虚拟文件夹、搜索、标签、导入导出
│   │   │   ├── storage/            # IStorageAdapter 接口定义
│   │   │   ├── models/             # 数据模型（FileInfo, SearchResult 等）
│   │   │   └── utils/              # 工具函数（tokenize, debounce, UUID 等）
│   │   └── package.json
│   ├── mobile/                     # Android React Native 应用
│   │   ├── src/
│   │   │   ├── ui/                 # UI 组件（Tamagui，与桌面端共享）
│   │   │   ├── platform/           # 平台适配（AndroidFileSystem）
│   │   │   └── App.tsx
│   │   └── package.json
│   └── desktop/                    # Tauri 桌面应用
│       ├── src-tauri/              # Rust 后端
│       │   ├── src/
│       │   │   ├── main.rs         # Tauri 入口
│       │   │   ├── commands/       # Tauri Commands（文件操作、导入导出等）
│       │   │   └── storage/        # 文件系统 + JSON 元数据存储
│       │   ├── Cargo.toml
│       │   └── tauri.conf.json
│       ├── src/                    # Web 前端（React + Tamagui）
│       │   ├── ui/                 # UI 组件（与 mobile 共享 Tamagui 组件）
│       │   ├── platform/           # Tauri 平台适配（TauriStorageAdapter）
│       │   ├── App.tsx
│       │   └── index.html
│       └── package.json
└── docs/
    └── design.md
```

**代码复用路径：**

```
packages/shared  ──┬──► packages/mobile (import 共享逻辑)
                   │
                   └──► packages/desktop/src (import 共享逻辑)
                         │
                         └──► IPC (invoke) → src-tauri (Rust 后端：文件系统 + ZIP 打包)
```

---

## 四、平台设计

### 4.1 Android 平台

| 属性 | 规格 |
|------|------|
| 最低 SDK | API 31（Android 12，2021 年发布） |
| 目标 SDK | API 35（Android 15） |
| 架构 | New Architecture（Fabric + TurboModules） |
| 存储路径 | `context.filesDir` / `Dirs.DocumentDir` |
| 本地存储 | AsyncStorage（元数据）+ 文件系统（MD 文件） |
| 导出 | SAF（Storage Access Framework），用户自选目录 |

**Android 特有模块：**

| 模块 | 原生实现 | 用途 |
|------|----------|------|
| `FileAccessModule` | `react-native-file-access` | 私有目录 CRUD |
| `SafExportModule` | `react-native-saf-x` | ZIP 导出到用户目录 |
| `DocumentPicker` | `react-native-document-picker` | 导入本地 .md 文件 |

### 4.2 Tauri 桌面端（Windows）

#### 4.2.1 架构概览

```
┌──────────────────────────────────────────────────────┐
│                    Windows PC                         │
│                                                      │
│  用户启动方式：双击 mdreader.exe（或 .msi 安装）       │
│         │                                            │
│         ▼                                            │
│  ┌──────────────────────────────────────────────┐    │
│  │            Tauri 应用（单进程）                 │    │
│  │                                              │    │
│  │  ┌──────────────────────────────────────┐    │    │
│  │  │  Tauri WebView（系统 WebView2）       │    │    │
│  │  │                                      │    │    │
│  │  │  React + Tamagui Web 应用             │    │    │
│  │  │    · 侧边栏 + 编辑器 + 搜索 + 标签    │    │    │
│  │  │    · CodeMirror 6 Web 版编辑器        │    │    │
│  │  │    · MiniSearch 搜索引擎              │    │    │
│  │  │    · IPC → Tauri Commands (invoke)     │    │    │
│  │  └──────────────┬───────────────────────┘    │    │
│  │                 │ IPC                        │    │
│  │  ┌──────────────▼───────────────────────┐    │    │
│  │  │         Rust 后端                      │    │    │
│  │  │                                      │    │    │
│  │  │  文件系统 (std::fs)                    │    │    │
│  │  │    · 存储路径: ~/.mdreader/files/     │    │    │
│  │  │    · JSON 元数据: ~/.mdreader/meta/   │    │    │
│  │  │                                      │    │    │
│  │  │  Tauri Commands                      │    │    │
│  │  │    · read_file / write_file          │    │    │
│  │  │    · list_directory                  │    │    │
│  │  │    · import_file / export_zip        │    │    │
│  │  │    · manage_tags / search_archive    │    │    │
│  │  └──────────────────────────────────────┘    │    │
│  └──────────────────────────────────────────────┘    │
│                                                      │
└──────────────────────────────────────────────────────┘
```

#### 4.2.2 关键设计决策

| 属性 | 规格 | 理由 |
|------|------|------|
| 运行时 | 系统 WebView2（Windows 10+ 内置） | 无需捆绑 Chromium，包体积 ~5MB；Windows 10 1809+ 已预装 |
| 后端语言 | Rust | 内存安全、原生性能；Tauri 官方语言；文件系统操作直接高效 |
| 前端构建 | Vite | Tauri 官方推荐，快速 HMR，React + TypeScript 开箱即用 |
| IPC 通信 | Tauri `invoke` API | 前端调用 Rust 命令，类型安全（可生成 TS 类型绑定） |
| 存储路径 | `%USERPROFILE%/.mdreader/files/` | 用户目录，无权限问题 |
| 元数据存储 | JSON 文件（`~/.mdreader/meta/`） | 零依赖，直接可读，易于备份迁移 |
| 编辑器 | CodeMirror 6（WebView 原生运行） | 在 WebView 中运行，与浏览器体验一致 |
| 窗口管理 | Tauri 原生窗口 | 系统标题栏、菜单、托盘（V2） |
| 窗口管理 | Tauri 原生窗口 | 系统标题栏、菜单、托盘（V2） |
| 分发方式 | Tauri bundler → `.msi` / `.exe` | 系统原生安装包，自动处理 WebView2 依赖检测 |

#### 4.2.3 与 Android 端的差异

| 差异点 | Android | Tauri 桌面端 |
|--------|---------|---------|
| 文件系统 API | `react-native-file-access` | Rust `std::fs`（通过 IPC 调用） |
| 键值存储 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/`） |
| 编辑器 | `react-native-lite-text-editor`（WebView） | CodeMirror 6（WebView 原生运行） |
| 文件导入 | DocumentPicker | Tauri 原生文件对话框 |
| 文件导出 | SAF 框架 | Tauri 原生保存对话框 + Rust ZIP 打包 |
| 应用启动 | 点击 App 图标 | 点击桌面快捷方式 / 开始菜单 |
| 窗口管理 | 全屏 Activity | 可缩放原生窗口（支持最小尺寸限制） |

#### 4.2.4 分发方案

Tauri 内置 bundler 自动生成系统原生安装包：

| 方案 | 目标用户 | 包体积 | 前提条件 |
|------|----------|:---:|----------|
| `.msi` 安装包 | 普通用户 | ~5MB | WebView2（Win10 1809+ 已预装，否则自动下载） |
| `.exe` 安装程序 | 普通用户（便携） | ~5MB | 同上 |
| `cargo tauri build` | 开发者 | — | Rust + Node.js 开发环境 |

> Tauri 打包的 .msi 体积约 5MB，远小于 Electron（150MB+）和 Node.js SEA（40MB+）。

---

## 五、数据模型

### 5.1 核心实体

```
FileInfo (文件)
├── path: string (相对私有目录根)
├── name: string
├── size: number
├── modifiedAt: timestamp
├── virtualFolderId: string | null
└── tags: string[]

VirtualFolder (虚拟文件夹)
├── id: string
├── name: string
├── parentId: string | null
└── order: number

SearchArchive (搜索归档)
├── id: string
├── keywords: string
├── resultCount: number
└── createdAt: timestamp
```

### 5.2 存储方案

| 数据类型 | Android | Windows |
|----------|---------|---------|
| MD 文件内容 | 文件系统（`Dirs.DocumentDir`） | 文件系统（`~/.mdreader/files/`） |
| `.files.md` 配置 | 文件系统（同目录） | 文件系统（同目录） |
| 文件元数据缓存 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/filemeta.json`） |
| 标签数据 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/tags.json`） |
| 搜索归档 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/archives.json`） |
| 搜索索引（缓存） | 文件系统（JSON） | 文件系统（`~/.mdreader/meta/index.json`） |
| 设备信息 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/device.json`） |
| 连接历史 | `AsyncStorage` | JSON 文件（`~/.mdreader/meta/connections.json`） |
| HTML 导出缓存 | — | 文件系统（临时目录，会话级别） |

### 5.3 存储适配层接口

```typescript
interface IStorageAdapter {
  // 文件操作
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  listFiles(dirPath: string): Promise<FileInfo[]>;
  fileExists(path: string): Promise<boolean>;
  makeDir(path: string): Promise<void>;

  // 键值存储（元数据）
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
```

| 平台 | 文件操作实现 | 键值存储实现 |
|------|------------|------------|
| Android | `react-native-file-access` | `AsyncStorage` |
| Windows (Node.js) | `fs/promises` | JSON 文件读写（`~/.mdreader/meta/`） |

---

## 六、模块设计

### 6.1 模块总览

| 模块 | 所属层 | 职责 |
|------|--------|------|
| FileManager | 共享业务逻辑 | 文件 CRUD、目录扫描、文件树构建 |
| ConfigManager | 共享业务逻辑 | `.files.md` 读写、虚拟文件夹解析与序列化 |
| VirtualFolderManager | 共享业务逻辑 | 虚拟文件夹 CRUD、文件与虚拟文件夹关联 |
| SearchEngine | 共享业务逻辑 | 全文索引构建、关键词搜索、摘要生成、排序 |
| TagManager | 共享业务逻辑 | 标签 CRUD、标签-文件双向关联 |
| ImportExport | 共享业务逻辑 | 本地导入、URL 导入、ZIP 导出、HTML 导出 |
| IStorageAdapter | 平台抽象 | 文件系统和键值存储的平台抽象（见 5.3） |

### 6.2 模块依赖关系

```
                     ┌────────────────┐
                     │   UI Layer     │
                     │ (Tamagui)      │
                     └───────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
    ┌─────────▼──┐  ┌───────▼──────┐  ┌─────▼────────┐
    │ FileManager │  │ SearchEngine │  │ ImportExport │
    │ ConfigMgr   │  │ TagManager   │  │ (ZIP, HTML)  │
    │ VirtualFldr │  │              │  │              │
    └──────┬──────┘  └──────┬──────┘  └──────┬────────┘
           │                │                │
           └────────────────┼────────────────┘
                            │
                   ┌────────▼────────┐
                   │ IStorageAdapter │  ← 平台抽象接口
                   └────────┬────────┘
                            │
            ┌───────────────┴───────────────┐
            │                               │
   ┌────────▼────────┐            ┌────────▼────────┐
   │ AndroidAdapter   │            │ TauriAdapter     │
   │ (file-access +   │            │ (Rust fs +       │
   │  AsyncStorage)   │            │  JSON files)     │
   └─────────────────┘            └─────────────────┘
```

### 6.3 代码复用率估算

| 层次 | 复用率 | 说明 |
|------|:---:|------|
| 数据模型 (models/) | 100% | 纯 TypeScript 类型定义 |
| 业务逻辑 (core/) | 100% | 双端均可 import `packages/shared` |
| UI 组件 (Tamagui) | 75-85% | 布局组件复用；交互按平台适配（手势 vs 鼠标点击） |
| 平台适配 (platform/) | 0% | 每个平台独立实现 |
| **整体代码复用** | **~65%** | 前端 UI 和业务逻辑可复用；Rust 后端代码不共享 |

---

## 七、用户界面设计

### 7.1 设计系统

基于 Tamagui Design Token 体系，配色与 files.md 网页版保持一致。

| Token | 浅色模式 | 深色模式 |
|-------|----------|----------|
| 侧边栏背景 | `#F8F8F7` | `#262624` |
| 主内容区背景 | `#FFFFFF` | `#1C1C1A` |
| 主文字 | `#1A1A18` | `#EDEDEA` |
| 次要文字 | `#8E8E88` | `#9A9A94` |
| 边框 | `#E0E0DD` | `#3A3A38` |
| 强调色 | `#3B82F6` | `#60A5FA` |
| 高亮色 | `#FEF08A` | `#854D0E` |

### 7.2 主界面布局（双端通用）

```
┌──────────────────────────────────────────────────────────────────────┐
│                           主界面                                      │
│  ┌───────────────────┐    ┌─────────────────────────────────────────┐│
│  │    侧边栏          │    │           主内容区                       ││
│  │  宽度: 280px       │    │                                         ││
│  │                    │    │  ┌─────────────────────────────────────┐││
│  │ ┌────────────────┐ │    │  │        顶部操作栏                   │││
│  │ │ 工具栏          │ │    │  │  编辑/预览切换 | 🏷标签 | 更多操作  │││
│  │ │ [+][📂][📥]    │ │    │  └─────────────────────────────────────┘││
│  │ │ [🔍][📡]       │ │    │  ┌─────────────────────────────────────┐││
│  │ └────────────────┘ │    │  │                                     │││
│  │ ┌────────────────┐ │    │  │      编辑器 / 预览区                 │││
│  │ │                │ │    │  │      (或搜索界面 / 归档列表 /       │││
│  │ │  📱 本机内容    │ │    │  │       标签搜索 / 归档列表)          │││
│  │ │   ├──📂 文件夹A │ │    │  │                                     │││
│  │ │   ├──📂 文件夹B │ │    │  └─────────────────────────────────────┘││
│  │ │   └──📄 文件.md │ │    │  ┌─────────────────────────────────────┐││
│  │ │                │ │    │  │       底部状态栏                     │││
│  │ ├────────────────┤ │    │  │  文件路径 | 字数 | 修改时间          │││
│  │ │ 🔖 标签搜索     │ │    │  └─────────────────────────────────────┘││
│  │ │ 📦 搜索归档     │ │    └─────────────────────────────────────────┘│
│  │ └────────────────┘ │                                               │
│  └───────────────────┘                                               │
└──────────────────────────────────────────────────────────────────────┘
```

### 7.3 侧边栏结构

| 区域 | 内容 | 说明 |
|------|------|------|
| **工具栏** | 新建文件、新建文件夹、导入文件、🔍 搜索 | 固定于顶部 |
| **本机文件树** | 虚拟文件夹和 MD 文件的树形结构，「📱 本机内容」标签 | 可滚动 |
| **固定菜单** | 🔖 标签搜索、📦 搜索归档 | 不可删除，固定于文件树下方 |

### 7.4 响应式行为

| 屏幕宽度 | 行为 | 适用端 |
|----------|------|:---:|
| < 600px（手机竖屏） | 默认隐藏，菜单图标或左边缘右滑展开；点击主内容区关闭 | Android |
| 600-900px（手机横屏 / 小平板） | 折叠为窄条（仅图标），点击展开完整侧边栏 | Android |
| ≥ 900px（PC 大屏） | 常驻显示，支持手动折叠 | Windows 浏览器 |

### 7.5 核心交互界面

#### 7.5.1 编辑器模式（默认）

- **顶部操作栏：** 编辑/预览/分屏切换 + 🏷 标签按钮 + 已保存标签 Chip 展示
- **编辑区：** Android 用 WebView 编辑器；Web 用 CodeMirror 6 原生
- **预览区：** Markdown 渲染，与编辑区可左右分屏
- **底部状态栏：** 文件路径 + 字数统计 + 修改时间

#### 7.5.2 搜索界面

```
┌──────────────────────────────────────────────────────────────┐
│  ← 返回    🔍 [请输入搜索关键词...]          [保存搜索] ○    │
├──────────────────────────────────────────────────────────────┤
│  📄 React 入门.md                          🏷 react, 前端    │
│     /tech/                                                    │
│     ...React 是一个用于构建**用户界面**的 JavaScript 库...   │
│                                ↑ 关键字高亮                    │
├──────────────────────────────────────────────────────────────┤
│  📄 状态管理.md                                               │
│     /tech/                                                    │
│     ...前端**用户界面**开发中的常见难题...                    │
├──────────────────────────────────────────────────────────────┤
│  共 2 条结果 · 搜索耗时 120ms · 已保存 ✓                      │
└──────────────────────────────────────────────────────────────┘
```

- 触发：侧边栏搜索图标 / 快捷键 `Ctrl+K`
- Debounce：300ms
- 排序：相关度优先（文件名匹配 > 内容匹配次数），可按修改时间切换
- 点击结果 → 打开文件并跳转到第一个匹配位置

#### 7.5.3 标签搜索界面

```
┌──────────────────────────────────────────────────────────────┐
│  ← 返回                     🔖 标签搜索                       │
├──────────────────────────────────────────────────────────────┤
│  🔍 [搜索标签...]                                              │
├──────────────────────────────────────────────────────────────┤
│  🏷 react                     3 个文件                        │
│  🏷 前端                       2 个文件                        │
│  🏷 笔记                       5 个文件                        │
│  🏷 周报                       1 个文件                        │
│  ...                                                         │
├──────────────────────────────────────────────────────────────┤
│  共 6 个标签                                                  │
└──────────────────────────────────────────────────────────────┘
```

每个标签可展开，显示关联的文件列表，点击文件跳转到编辑器。

#### 7.5.4 导出 HTML 界面

```
┌──────────────────────────────────────────────────────────────┐
│  ← 返回                     📄 导出 HTML                      │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  源文件: React 入门.md                                        │
│  路径: /tech/                                                 │
│                                                              │
│  导出选项:                                                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  ☑ 嵌入 CSS 样式                                     │    │
│  │  ☑ 生成目录（TOC）                                   │    │
│  │  ☑ 代码语法高亮                                      │    │
│  │  ☐ base64 内联图片                                   │    │
│  └──────────────────────────────────────────────────────┘    │
│                                                              │
│  输出路径:                                                    │
│  ┌──────────────────────────────────────────────────────┐    │
│  │  C:\Users\...\Downloads\React 入门.html    [选择...]  │    │
│  └──────────────────────────────────────────────────────┘    │
│                                                              │
│                              [导出 HTML]   [预览]            │
└──────────────────────────────────────────────────────────────┘
```

---

## 八、技术栈与依赖

### 8.1 共享依赖（packages/shared）

| 包名 | 版本 | 用途 |
|------|------|------|
| `typescript` | ^5.4 | 类型系统 |
| `minisearch` | ^7.2 | 轻量全文搜索引擎（纯 JS，双端可用，原生 Unicode/CJK 支持，前缀搜索、模糊搜索、BM25+ 评分） |
| `uuid` | ^9.0 | 设备 ID 生成 |

### 8.2 Android 端依赖（packages/mobile）

| 包名 | 版本 | 用途 |
|------|------|------|
| `react-native` | ^0.85.1 | 核心框架（New Architecture） |
| `react-native-file-access` | ^3.2 | 私有目录文件 CRUD |
| `react-native-saf-x` | ^2.2 | SAF 框架导出 ZIP |
| `react-native-document-picker` | ^9.1 | 导入本地 MD 文件 |
| `react-native-zip-archive` | ^6.0 | 递归压缩目录 |
| `react-native-reanimated` | ^3.10 | 侧边栏动效 |
| `react-native-gesture-handler` | ^2.16 | 手势交互 |
| `react-native-vector-icons` | ^10.0 | 图标库 |
| `@react-native-async-storage/async-storage` | ^1.23 | 键值存储 |
| `react-native-webview` | ^13.0 | WebView 容器（编辑器底层依赖） |
| `react-native-final-tree-view` | ^1.2 | 文件树虚拟化组件 |
| `react-native-lite-text-editor` | ^0.1 | MD 编辑器（WebView 封装） |
| `react-native-markdown-renderer` | ^4.0 | MD 渲染 |
| `tamagui` | ^1.100 | UI 框架（Design Token 系统） |
| `@tamagui/metro-plugin` | ^1.100 | Tamagui Metro 编译优化 |

### 8.3 Tauri 桌面端依赖（packages/desktop）

#### Rust 后端（src-tauri）

| Crate | 版本 | 用途 |
|------|------|------|
| `tauri` | ^2.0 | Tauri 核心框架 |
| `tauri-plugin-fs` | ^2.0 | 文件系统操作（读写、目录遍历） |
| `tauri-plugin-dialog` | ^2.0 | 原生文件选择/保存对话框 |
| `tauri-plugin-store` | ^2.0 | 键值存储（元数据持久化） |
| `serde` | ^1.0 | JSON 序列化/反序列化 |
| `serde_json` | ^1.0 | JSON 文件读写 |
| `uuid` | ^1.0 | UUID 生成 |
| `zip` | ^2.0 | ZIP 打包导出 |
| `walkdir` | ^2.0 | 递归目录遍历（索引构建） |

#### Web 前端

| 包名 | 版本 | 用途 |
|------|------|------|
| `react` | ^18.2 | UI 渲染 |
| `react-dom` | ^18.2 | DOM 渲染 |
| `tamagui` | ^1.100 | UI 框架（与 Android 同版本） |
| `@tamagui/vite-plugin` | ^1.100 | Tamagui Vite 编译优化 |
| `vite` | ^5.0 | 构建工具（Tauri 官方推荐） |
| `@vitejs/plugin-react` | ^4.0 | Vite React 插件 |
| `@tauri-apps/api` | ^2.0 | Tauri 前端 API（invoke, event 等） |
| `@tauri-apps/plugin-fs` | ^2.0 | 前端文件操作（调用 Rust 后端） |
| `@tauri-apps/plugin-dialog` | ^2.0 | 前端对话框（导入/导出） |
| `codemirror` | ^6.0 | 编辑器核心 |
| `@codemirror/lang-markdown` | ^6.0 | Markdown 语法支持 |
| `marked` | ^12.0 | Markdown 渲染（预览面板，支持 GFM、代码高亮） |
| `@codemirror/theme-one-dark` | ^6.0 | 编辑器深色主题 |

### 8.4 开发工具（全平台）

| 工具 | 用途 |
|------|------|
| `Yarn Workspaces` | Monorepo 包管理 |
| `ESLint` + `Prettier` | 代码规范 |
| `Vitest` | 共享层 + Web 前端单元测试 |
| `React Native Testing Library` | Android UI 组件测试 |
| `Detox` | Android E2E 测试 |
| `Cargo test` | Rust 后端单元测试 |
| `tauri-driver` + `WebDriver` | Tauri 桌面端 E2E 测试 |

---

## 九、开发路线图

### 9.1 里程碑概览

移动端与桌面端**分开开发**，共享业务逻辑层先行，两线并行推进：

| 阶段 | 周期 | 产出 |
|------|------|------|
| **M1** — 项目初始化与核心架构 | 1 周 | Monorepo 搭建、IStorageAdapter 抽象、双端 Hello World |
| **M2** — 共享业务逻辑 | 2 周 | FileManager、ConfigManager、VirtualFolder、SearchEngine、TagManager、ImportExport |
| **M3** — Android UI + 业务集成 | 2.5 周 | 侧边栏、文件树、编辑器、预览、搜索界面、标签、归档 |
| **M4** — Android 导入导出 | 1.5 周 | 本地导入、URL 导入、ZIP 导出、HTML 导出 |
| **M5** — Tauri 桌面端 | 2.5 周 | Rust 后端（文件系统、元数据存储）、WebView 前端（复用 Tamagui 组件 + CodeMirror 6）、IPC 桥接 |
| **M6** — 测试打磨与分发 | 1.5 周 | Tauri bundler 打包 .msi/.exe、E2E 测试、性能调优、深色模式、文档 |

> **总计：约 11 周**（双端独立系统，无跨设备联调需求，开发周期缩短约 2.5 周）

### 9.2 关键路径

```
M1 ──► M2 ──┬──► M3 ──► M4 ──► Android MVP
             │
             └──► M5 ──────────► Tauri 桌面 MVP

                                 两线汇合 ──► M6 ──► v1.0 发布
```

### 9.3 可交付增量

| 版本 | 阶段 | 用户可用的功能 |
|------|------|---------------|
| **v0.1-alpha** | M3 完成 | Android 单机版：文件管理 + 编辑 + 搜索 + 标签 |
| **v0.2-alpha** | M4 完成 | Android 全功能版：导入导出（ZIP、HTML） |
| **v0.3-beta** | M5 完成 | Tauri 桌面版：独立使用，功能与 Android 对齐 |
| **v1.0** | M6 完成 | 双端全功能发布版（含 .msi / .exe 分发） |

---

## 十、风险评估

### 10.1 技术风险

| 风险 | 概率 | 影响 | 缓解措施 |
|------|:---:|:---:|----------|
| Rust 后端开发学习曲线 | 中 | 中 | M2 阶段即开始 Rust 基础培训；文件系统使用成熟 crate（`std::fs`、`serde_json`、`zip`） |
| Tamagui 在 React Native 和 React DOM 之间部分组件行为不一致 | 低 | 中 | M3 阶段即建立双端 UI 对比测试；对不一致组件建立平台 wrapper |
| 大文件（>5MB）在低端 Android 设备上编辑卡顿 | 低 | 中 | 限制打开文件大小上限（默认 5MB），提供警告；大文件分页加载 |
| Android 端 `react-native-lite-text-editor` 维护活跃度低 | 低 | 中 | 备选：直接集成 CodeMirror 6 WebView（与桌面端统一编辑器） |
| WebView2 未预装（Windows 10 早期版本） | 低 | 低 | Tauri bundler 自动检测并引导安装 WebView2；Win10 1809+ 已内置 |

### 10.2 产品风险

| 风险 | 概率 | 影响 | 缓解措施 |
|------|:---:|:---:|----------|
| 双端内容分离导致用户困惑 | 低 | 中 | 双端独立系统，各自维护内容区；文档明确说明双端无同步功能 |
| Tauri 桌面应用缺少后台运行能力（V1） | 低 | 低 | V1 窗口关闭即退出；V2 可选加入系统托盘最小化 |

### 10.3 依赖风险

| 依赖 | 风险 | 缓解措施 |
|------|------|----------|
| `react-native-lite-text-editor` | 维护活跃度低，大文件性能问题 | 备选：直接集成 CodeMirror 6 WebView（与桌面端统一编辑器） |
| `react-native-final-tree-view` | 大目录性能未验证 | 限制首层展开节点数；虚拟化列表兜底 |
| `minisearch` | 默认分词器对中文仅做 Unicode 边界分割（非语义分词），可能影响中文长词检索精度 | 通过自定义 `tokenize` 函数补充中文 bigram 分词；大文件量场景可降级为纯文件名搜索 |
| `tauri-plugin-fs` | Tauri 2.x 插件生态仍在快速迭代，API 可能变动 | 锁定 minor 版本；关注 Tauri 官方迁移指南 |
| `marked` | GFM 扩展语法支持不完整（如脚注），导出 HTML 时缺少 TOC 生成 | 备选 `markdown-it` + 插件组合，已列入 V2 评估 |

---

## 十一、附录

### A. 与 files.md 网页版的差异

| 维度 | files.md 网页版 | MDReader |
|------|-----------------|----------|
| 平台 | Web（浏览器） | Android + Tauri 桌面端 |
| 存储 | 浏览器 LocalStorage + File System Access API | Android 私有目录 + 文件系统（Rust `std::fs`） |
| 网络 | 纯单机 | 纯本地应用，无网络通信 |
| 内容隔离 | 无 | 手机/PC 独立内容区 |
| 搜索 | 基础 | 全文索引 + 摘要高亮 + 搜索归档 |
| 标签 | 无 | 标签管理 + 标签反向搜索 |
| UI | 单栏 | 侧边栏 + 主内容区（响应式） |
| 桌面壳 | 无（纯浏览器） | Tauri（系统 WebView，包体积 ~5MB） |

### B. 关键设计约束

- 所有 MD 文件和 `.files.md` 配置均存储在应用私有目录，不依赖系统存储权限（Android）
- `.files.md` 文件格式保持与 files.md 网页版兼容，便于迁移
- 双端各自独立系统，无跨设备通信——纯本地应用，不依赖网络
- Tauri 桌面端禁止 WebView 中的外部网络请求（仅允许 localhost IPC）

### C. 参考资源

- [files.md 网页版源码](https://github.com/zakirullin/files.md)
- [Tamagui 文档](https://tamagui.dev/)
- [React Native New Architecture](https://reactnative.dev/docs/the-new-architecture/landing-page)
- [Tauri 官方文档](https://v2.tauri.app/)
- [CodeMirror 6 文档](https://codemirror.net/docs/)
- [MiniSearch — JavaScript 全文搜索库](https://github.com/lucaong/minisearch)
- [Vite 文档](https://vitejs.dev/)
- [Tauri Plugins](https://v2.tauri.app/plugin/)

---

> **文档版本** 7.0 | **最后更新** 2026-06-04 | **双端独立系统 · Android + Tauri 桌面端 · 纯本地应用**
