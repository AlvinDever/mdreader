import { useRef, useCallback, useState } from 'react'
import { useApp } from '../context/AppContext'
import { TagDialog } from './TagDialog'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { Editor as ByteMDEditor } from '@bytemd/react'
import gfm from '@bytemd/plugin-gfm'
import highlight from '@bytemd/plugin-highlight'
import mermaid from '@bytemd/plugin-mermaid'
import 'bytemd/dist/index.css'
import { Link, TriangleAlert, Eye } from 'lucide-react'

const plugins = [gfm(), highlight(), mermaid()]

const btnBase: React.CSSProperties = {
  padding: '4px 12px', borderRadius: 6, fontSize: tokens.fontSize.xs,
  cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit',
}

export function Editor() {
  const {
    currentFilePath, currentFileContent, currentFileName,
    setCurrentFileContent, saveFile, isDirty, deleteCurrentFile, renameCurrentFile,
    currentFileTags,
    currentFileReference,          // NEW
    currentFileReferenceMissing,   // NEW
    convertToLocal,                // NEW
    deleteReference,               // NEW
  } = useApp()
  const { t } = useI18n()

  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const committingRef = useRef(false)
  const [confirming, setConfirming] = useState(false)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editName, setEditName] = useState('')
  const [showTagDialog, setShowTagDialog] = useState(false)

  // Derive display name: strip .md extension
  const displayName = currentFileName.endsWith('.md')
    ? currentFileName.slice(0, -3)
    : currentFileName

  const isReferenced = currentFileReference !== null

  const onChange = useCallback((value: string) => {
    if (currentFileReference) return   // referenced files are read-only
    setCurrentFileContent(value)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => saveFile(value), 2000)
  }, [setCurrentFileContent, saveFile, currentFileReference])

  const handleDelete = useCallback(async () => {
    await deleteCurrentFile()
    setConfirming(false)
  }, [deleteCurrentFile])

  // ---- Filename editing handlers ----
  const startEditName = useCallback(() => {
    if (currentFileReference) return   // referenced files cannot be renamed
    setEditName(displayName)
    setIsEditingName(true)
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-name-input]')
      el?.select()
    }, 0)
  }, [displayName, currentFileReference])

  const commitEditName = useCallback(async () => {
    if (committingRef.current) return
    committingRef.current = true
    const trimmed = editName.trim()
    if (trimmed && trimmed !== displayName) {
      await renameCurrentFile(trimmed)
    }
    setIsEditingName(false)
    committingRef.current = false
  }, [editName, displayName, renameCurrentFile])

  const cancelEditName = useCallback(() => {
    setIsEditingName(false)
    setEditName(displayName)
  }, [displayName])

  const onNameKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEditName()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEditName()
    }
  }, [commitEditName, cancelEditName])

  if (!currentFilePath) return null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      {isReferenced ? (
        <>
          {/* 引用文件 — badge行: 状态 + 源路径 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 20px', borderBottom: '1px solid var(--color-border)', background: currentFileReferenceMissing ? 'rgba(239,68,68,0.06)' : 'rgba(59,130,246,0.04)' }}>
            <span style={{
              padding: '2px 10px', borderRadius: 10, fontSize: tokens.fontSize.xs, fontWeight: 500,
              background: currentFileReferenceMissing ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: currentFileReferenceMissing ? '#EF4444' : '#3B82F6',
            }}>
              {currentFileReferenceMissing ? <><TriangleAlert size={12} strokeWidth={2} />{' '}{t.editor.sourceMissing}</> : <><Link size={12} strokeWidth={2} />{' '}{t.editor.referenceReadOnly}</>}
            </span>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t.editor.sourcePath}: {currentFileReference?.source_path}
            </span>
          </div>

          {/* 引用文件 — 操作行: 按钮 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, padding: '8px 20px', borderBottom: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)', display: 'flex', alignItems: 'center', gap: 4 }}><Eye size={12} strokeWidth={2} /> {t.editor.readOnly}</span>
            <span style={{ flex: 1 }} />
            <button onClick={async () => { await convertToLocal(currentFilePath!); }} style={{
              ...btnBase, background: 'var(--color-accent)', color: '#FFF',
            }}>{t.editor.convertToLocal}</button>
            {currentFileReferenceMissing ? (
              <button onClick={async () => { await deleteReference(currentFilePath!); }} style={{
                ...btnBase, background: 'transparent', color: '#EF4444', border: '1px solid #EF4444',
              }}>{t.editor.deleteReference}</button>
            ) : (
              <button disabled style={{
                ...btnBase, background: '#E8E8E0', color: '#CCC', cursor: 'not-allowed',
              }}>{t.common.delete}</button>
            )}
          </div>
        </>
      ) : (
        /* ── 本地文件工具栏 (keep EXISTING code unchanged) ── */
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, padding: '8px 20px', borderBottom: '1px solid var(--color-border)' }}>
          {/* 保存状态 */}
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)' }}>{t.editor.status}</span>
            <span style={{
              width: 6, height: 6, borderRadius: tokens.radius.full, display: 'inline-block',
              backgroundColor: isDirty ? 'var(--color-accent)' : 'var(--color-success)',
            }} />
            <span
              onClick={() => isDirty && saveFile()}
              style={{
                fontSize: tokens.fontSize.xs, cursor: isDirty ? 'pointer' : 'default',
                color: isDirty ? 'var(--color-accent)' : 'var(--color-textTertiary)',
              }}
            >{isDirty ? t.editor.unsaved : t.editor.saved}</span>
          </span>

          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)' }}>{t.editor.fileName}</span>
          {isEditingName ? (
            <input
              data-name-input
              value={editName}
              onChange={e => setEditName(e.target.value)}
              onBlur={commitEditName}
              onKeyDown={onNameKeyDown}
              style={{
                fontSize: tokens.fontSize.base, fontWeight: 500, fontFamily: 'inherit',
                color: 'var(--color-textPrimary)', background: 'var(--color-contentSurface)',
                border: '1px solid var(--color-accent)', borderRadius: 6,
                padding: '2px 8px', outline: 'none', width: 200,
              }}
            />
          ) : (
            <span
              onClick={startEditName}
              title={t.editor.clickToEditName}
              style={{
                fontSize: tokens.fontSize.base, fontWeight: 500,
                color: 'var(--color-textPrimary)', cursor: 'pointer',
                borderBottom: '2px dashed transparent', padding: '2px 4px', borderRadius: 4,
                transition: 'border-color 150ms ease, background 150ms ease',
              }}
              onMouseEnter={e => { (e.target as HTMLElement).style.background = 'var(--color-sidebarHover)' }}
              onMouseLeave={e => { (e.target as HTMLElement).style.background = 'none' }}
            >{displayName}</span>
          )}
          </span>

          {/* 标签管理 */}
          <button onClick={() => setShowTagDialog(true)} style={{
            ...btnBase, color: 'var(--color-textSecondary)', border: '1px solid var(--color-border)',
          }}>{t.editor.manageTags}</button>

          {/* 标签列表 */}
          {currentFileTags.length > 0 && (
            <span style={{ display: 'flex', gap: 4, overflow: 'hidden', maxWidth: 200 }}>
              {currentFileTags.map(tag => (
                <span key={tag} style={{
                  padding: '2px 8px', background: 'var(--color-tagBg)', color: 'var(--color-tagText)',
                  borderRadius: tokens.radius.full, fontSize: tokens.fontSize.xs, whiteSpace: 'nowrap',
                }}>{tag}</span>
              ))}
            </span>
          )}

          <span style={{ flex: 1 }} />

          {/* 删除 */}
          <button onClick={() => setConfirming(true)} style={{
            ...btnBase, background: 'var(--color-danger)', color: '#FFF',
          }}>{t.common.delete}</button>
        </div>
      )}

      <style>{`
        .bytemd { height: calc(100vh - 100px); border: none; }
        .bytemd-preview .markdown-body { line-height: 1.8; }

        /* ── Dark mode: ByteMD editor ── */
        [data-theme="dark"] .bytemd {
          color: var(--color-textPrimary);
          background-color: var(--color-contentBg);
          border-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd-toolbar {
          background-color: var(--color-contentSurface);
          border-bottom-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd-toolbar-icon:hover {
          background-color: var(--color-sidebarHover);
        }
        [data-theme="dark"] .bytemd-toolbar-tab-active,
        [data-theme="dark"] .bytemd-toolbar-icon-active {
          color: var(--color-accent);
        }
        [data-theme="dark"] .bytemd-dropdown {
          background-color: var(--color-contentBg);
          border-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd-dropdown-item:hover {
          background-color: var(--color-sidebarHover);
        }
        [data-theme="dark"] .bytemd-dropdown-title {
          color: var(--color-textSecondary);
          border-bottom-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd-status {
          border-top-color: var(--color-border);
          color: var(--color-textTertiary);
        }
        [data-theme="dark"] .bytemd-split .bytemd-preview {
          border-left-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd-sidebar {
          border-left-color: var(--color-border);
          color: var(--color-textPrimary);
          background-color: var(--color-contentBg);
        }
        [data-theme="dark"] .bytemd-help ul {
          color: var(--color-textTertiary);
        }
        [data-theme="dark"] .bytemd-toc-active {
          color: var(--color-accent);
          background-color: var(--color-sidebarHover);
        }

        /* ── Dark mode: CodeMirror editor ── */
        [data-theme="dark"] .bytemd .CodeMirror {
          color: var(--color-textPrimary);
          background-color: var(--color-contentBg);
        }
        [data-theme="dark"] .bytemd .CodeMirror-gutters {
          color: var(--color-textTertiary);
          background-color: var(--color-contentSurface);
          border-right-color: var(--color-border);
        }
        [data-theme="dark"] .bytemd .CodeMirror-cursor {
          border-left-color: var(--color-textPrimary);
        }
        [data-theme="dark"] .bytemd .CodeMirror-selected {
          background: var(--color-sidebarActive);
        }
        [data-theme="dark"] .bytemd .CodeMirror-focused .CodeMirror-selected {
          background: var(--color-sidebarHover);
        }
        [data-theme="dark"] .bytemd .CodeMirror-line::selection,
        [data-theme="dark"] .bytemd .CodeMirror-line > span::selection,
        [data-theme="dark"] .bytemd .CodeMirror-line > span > span::selection {
          background: var(--color-sidebarActive);
        }
        [data-theme="dark"] .bytemd-editor .CodeMirror pre.CodeMirror-placeholder {
          color: var(--color-textTertiary);
        }
        [data-theme="dark"] .bytemd .CodeMirror-activeline-background {
          background: var(--color-sidebarHover);
        }
        [data-theme="dark"] .bytemd .CodeMirror-guttermarker {
          color: var(--color-textPrimary);
        }
        [data-theme="dark"] .bytemd .CodeMirror-guttermarker-subtle {
          color: var(--color-textTertiary);
        }

        /* ── Dark mode: CodeMirror syntax highlighting ── */
        [data-theme="dark"] .cm-s-default .cm-header { color: var(--color-accent); }
        [data-theme="dark"] .cm-s-default .cm-quote { color: var(--color-success); }
        [data-theme="dark"] .cm-s-default .cm-keyword { color: #C792EA; }
        [data-theme="dark"] .cm-s-default .cm-atom { color: #F78C6C; }
        [data-theme="dark"] .cm-s-default .cm-number { color: #F78C6C; }
        [data-theme="dark"] .cm-s-default .cm-def { color: #82AAFF; }
        [data-theme="dark"] .cm-s-default .cm-variable { color: var(--color-textPrimary); }
        [data-theme="dark"] .cm-s-default .cm-variable-2 { color: #82AAFF; }
        [data-theme="dark"] .cm-s-default .cm-variable-3,
        [data-theme="dark"] .cm-s-default .cm-type { color: #C3E88D; }
        [data-theme="dark"] .cm-s-default .cm-comment { color: #676E95; }
        [data-theme="dark"] .cm-s-default .cm-string { color: #C3E88D; }
        [data-theme="dark"] .cm-s-default .cm-string-2 { color: #F78C6C; }
        [data-theme="dark"] .cm-s-default .cm-meta,
        [data-theme="dark"] .cm-s-default .cm-qualifier { color: var(--color-textTertiary); }
        [data-theme="dark"] .cm-s-default .cm-builtin { color: #C792EA; }
        [data-theme="dark"] .cm-s-default .cm-bracket { color: #89DDFF; }
        [data-theme="dark"] .cm-s-default .cm-tag { color: #F07178; }
        [data-theme="dark"] .cm-s-default .cm-attribute { color: #FFCB6B; }
        [data-theme="dark"] .cm-s-default .cm-hr { color: var(--color-textTertiary); }
        [data-theme="dark"] .cm-s-default .cm-link { color: var(--color-accent); }
        [data-theme="dark"] .cm-s-default .cm-error,
        [data-theme="dark"] .cm-invalidchar { color: var(--color-danger); }
        [data-theme="dark"] div.CodeMirror span.CodeMirror-matchingbracket { color: var(--color-success); }
        [data-theme="dark"] div.CodeMirror span.CodeMirror-nonmatchingbracket { color: var(--color-danger); }
        [data-theme="dark"] .CodeMirror-matchingtag { background: rgba(251, 146, 60, 0.2); }

        /* ── Dark mode: Markdown preview (github-markdown-css overrides) ── */
        [data-theme="dark"] .markdown-body {
          color: var(--color-textPrimary);
          background-color: var(--color-contentBg);
        }
        [data-theme="dark"] .markdown-body h1,
        [data-theme="dark"] .markdown-body h2,
        [data-theme="dark"] .markdown-body h3,
        [data-theme="dark"] .markdown-body h4,
        [data-theme="dark"] .markdown-body h5,
        [data-theme="dark"] .markdown-body h6 {
          color: var(--color-textPrimary);
          border-bottom-color: var(--color-border);
        }
        [data-theme="dark"] .markdown-body blockquote {
          color: var(--color-textSecondary);
          border-left-color: var(--color-accent);
        }
        [data-theme="dark"] .markdown-body code {
          color: var(--color-textPrimary);
          background-color: var(--color-contentSurface);
        }
        [data-theme="dark"] .markdown-body pre {
          background-color: var(--color-contentSurface);
          border-color: var(--color-border);
        }
        [data-theme="dark"] .markdown-body pre code {
          color: var(--color-textPrimary);
          background-color: transparent;
        }
        [data-theme="dark"] .markdown-body table th,
        [data-theme="dark"] .markdown-body table td {
          border-color: var(--color-border);
        }
        [data-theme="dark"] .markdown-body table tr {
          background-color: var(--color-contentBg);
          border-top-color: var(--color-border);
        }
        [data-theme="dark"] .markdown-body table tr:nth-child(2n) {
          background-color: var(--color-contentSurface);
        }
        [data-theme="dark"] .markdown-body table th {
          background-color: var(--color-contentSurface);
        }
        [data-theme="dark"] .markdown-body hr {
          background-color: var(--color-border);
        }
        [data-theme="dark"] .markdown-body a {
          color: var(--color-accent);
        }
        [data-theme="dark"] .markdown-body img {
          background-color: var(--color-contentBg);
        }
        [data-theme="dark"] .markdown-body .highlight pre,
        [data-theme="dark"] .markdown-body pre {
          background-color: var(--color-contentSurface);
        }
      `}</style>

      {/* ByteMD 编辑器 — 始终使用分屏模式，内置 tab/预览切换 */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <ByteMDEditor
          value={currentFileContent}
          onChange={onChange}
          plugins={plugins}
          mode="split"
          placeholder={isReferenced ? t.editor.referencedPlaceholder : t.editor.placeholder}
        />
        {isReferenced && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 10,
            background: 'transparent', pointerEvents: 'none',
          }} />
        )}
      </div>

      {/* 删除确认弹窗 */}
      {confirming && !isReferenced && (
        <div onClick={() => setConfirming(false)} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'var(--color-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 380, background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl, padding: 24, boxShadow: '0 16px 40px var(--color-shadow)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: tokens.fontSize.lg, color: 'var(--color-textPrimary)' }}>{t.editor.deleteConfirmTitle}</h3>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)' }}>{t.editor.deleteConfirmPrefix} <strong>{currentFileName}</strong> {t.editor.deleteConfirmSuffix}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirming(false)} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 500, cursor: 'pointer', background: 'transparent', color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit' }}>{t.common.cancel}</button>
              <button onClick={handleDelete} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)', color: '#FFF', border: 'none', fontFamily: 'inherit' }}>{t.common.delete}</button>
            </div>
          </div>
        </div>
      )}

      {/* 标签管理弹窗 */}
      {showTagDialog && <TagDialog onClose={() => setShowTagDialog(false)} />}
    </div>
  )
}
