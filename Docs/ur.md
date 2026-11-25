# 开发计划：ByteMD 集成

## Context

Dev 分支已完成渲染层替换（remark + rehype 替代 simpleMarkdown）。现在在 Dev-ByteMD 分支尝试集成 ByteMD 完整编辑器组件，目标是获得语法高亮、插件生态和更好的编辑体验。

## 开发步骤（粗略）

### Step 1: 安装 & 基础验证

- `npm install @bytemd/react @bytemd/plugin-gfm @bytemd/plugin-highlight`
- 引入 ByteMD CSS（`@bytemd/react/dist/index.css`）
- 用 `<Editor>` 组件替换现有 `<textarea>`
- 保留 `mode` prop 对应现有三种模式

**关键验证点：**
- 组件能否渲染不报错（React 19 兼容性第一关）
- 输入内容是否正常
- 中文输入法是否正常

### Step 2: 对接业务逻辑

- 用 ByteMD 的 `value` + `onChange` 替换现有 `<textarea value={currentFileContent} onChange={...}>`
- 保留 2s debounce 自动保存逻辑
- 适配 `editorMode`（edit/preview/split）到 ByteMD 的 `mode` prop

### Step 3: 工具栏定制

- ByteMD 自带基础工具栏（加粗/斜体/表格/代码块等），先评估默认工具栏是否够用
- 将现有的文件名编辑、标签管理、删除按钮等移到 ByteMD 上方/自定义 slot
- 移入 ByteMD 自带的模式切换，或保留现有的模式切换按钮

### Step 4: 移除冗余代码

- 删除 `simpleMarkdown()` 逻辑（Dev 分支已删）
- 删除 `remark/rehype` 手动调用（ByteMD 内部已含）
- 简化 Editor.tsx，只保留 ByteMD 包装 + 业务 shell

### Step 5: 样式 & 插件调优

- 解决 ByteMD CSS 与 Tamagui 设计 token 冲突
- 按需引入插件（highlight、mermaid 等）
- 适配暗色模式

### Step 6: 测试 & 提交

- `tsc --noEmit` + `vite build` 验证
- 手动测试：创建文件、编辑、预览、分屏、保存、删除
- commit + push 到 Dev-ByteMD

## 风险点

- React 19 兼容性：如果 Step 1 就跑不起来，回退到 `@uiw/react-md-editor` 或保留 remark 方案
- 样式冲突：可能需要用 CSS 变量覆盖 ByteMD 默认样式
