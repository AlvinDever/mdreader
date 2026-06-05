import { useRef, useCallback, useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { TagDialog } from './TagDialog'
import { tokens } from '../styles/tokens'

// Super simple inline markdown — no external deps
function simpleMarkdown(md: string): string {
  if (!md) return ''
  return md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/^(?!<[hul])(.+)$/gm, '<p>$1</p>')
    .replace(/<p>\s*<\/p>/g, '')
}

const btnBase: React.CSSProperties = {
  padding: '4px 12px', borderRadius: 6, fontSize: tokens.fontSize.xs,
  cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit',
}

const MODES = ['edit', 'preview', 'split'] as const
const MODE_NAMES: Record<string, string> = { edit: '编辑', preview: '预览', split: '分屏' }

export function Editor() {
  const {
    currentFilePath, currentFileContent, currentFileName,
    editorMode, setEditorMode,
    setCurrentFileContent, saveFile, deleteCurrentFile, renameCurrentFile,
    currentFileTags, addTagToCurrentFile, removeTagFromCurrentFile,
  } = useApp()

  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const committingRef = useRef(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [confirming, setConfirming] = useState(false)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editName, setEditName] = useState('')
  const [showTagDialog, setShowTagDialog] = useState(false)
  const [splitRatio, setSplitRatio] = useState(0.4) // 4:6 default

  // Derive display name: strip .md extension
  const displayName = currentFileName.endsWith('.md')
    ? currentFileName.slice(0, -3)
    : currentFileName

  // Sync editName when currentFileName changes
  useEffect(() => {
    setEditName(displayName)
  }, [currentFileName])

  const showEdit = editorMode === 'edit' || editorMode === 'split'
  const showView = editorMode === 'preview' || editorMode === 'split'

  const onChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value
    setCurrentFileContent(v)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => saveFile(v), 2000)
  }, [setCurrentFileContent, saveFile])

  const handleDelete = useCallback(async () => {
    await deleteCurrentFile()
    setConfirming(false)
  }, [deleteCurrentFile])

  // ---- Filename editing handlers ----
  const startEditName = useCallback(() => {
    setEditName(displayName)
    setIsEditingName(true)
    // Focus input on next tick after render
    setTimeout(() => nameInputRef.current?.select(), 0)
  }, [displayName])

  const commitEditName = useCallback(async () => {
    if (committingRef.current) return // prevent double-invoke (Enter + blur)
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

  // ---- Split divider drag ----
  const onDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const container = bodyRef.current
    if (!container) return

    const rect = container.getBoundingClientRect()
    const dividerWidth = 4
    const minRatio = 0.15
    const maxRatio = 0.85

    const onMouseMove = (ev: MouseEvent) => {
      const x = ev.clientX - rect.left
      const ratio = (x - dividerWidth / 2) / (rect.width - dividerWidth)
      setSplitRatio(Math.min(maxRatio, Math.max(minRatio, ratio)))
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }, [])

  if (!currentFilePath) return null

  const previewHtml = simpleMarkdown(currentFileContent)

  return (
    <>
      {/* Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0, padding: '8px 20px', borderBottom: '1px solid var(--color-border)' }}>
        {isEditingName ? (
          <input
            ref={nameInputRef}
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
            title="点击编辑文件名"
            style={{
              fontSize: tokens.fontSize.base, fontWeight: 500,
              color: 'var(--color-textPrimary)', cursor: 'pointer',
              borderBottom: '2px dashed transparent',
              padding: '2px 4px', borderRadius: 4,
              transition: 'border-color 150ms ease, background 150ms ease',
            }}
            onMouseEnter={e => {
              (e.target as HTMLElement).style.background = 'var(--color-sidebarHover)'
            }}
            onMouseLeave={e => {
              (e.target as HTMLElement).style.background = 'none'
            }}
          >{displayName}</span>
        )}
        
        {/* Tag button */}
        <button onClick={() => setShowTagDialog(true)} style={{
          ...btnBase, color: 'var(--color-textSecondary)',
          border: '1px solid var(--color-border)',
        }}>管理标签</button>

        {/* Tag chips */}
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

        <div style={{ display: 'flex', background: 'var(--color-sidebarHover)', borderRadius: tokens.radius.md, padding: 2, gap: 2 }}>
          {MODES.map(m => (
            <button key={m} onClick={() => setEditorMode(m)} style={{
              padding: '4px 12px', borderRadius: tokens.radius.sm, fontSize: tokens.fontSize.xs,
              fontWeight: 500, cursor: 'pointer', transition: 'all 150ms ease',
              background: editorMode === m ? 'var(--color-contentBg)' : 'none',
              color: editorMode === m ? 'var(--color-textPrimary)' : 'var(--color-textSecondary)',
              boxShadow: editorMode === m ? '0 1px 3px var(--color-shadow)' : 'none',
              border: 'none', fontFamily: 'inherit',
            }}>{MODE_NAMES[m]}</button>
          ))}
        </div>

        <button onClick={() => setConfirming(true)} style={{
          padding: '4px 12px', borderRadius: 6, fontSize: tokens.fontSize.xs,
          cursor: 'pointer', fontFamily: 'inherit', border: 'none',
          background: 'var(--color-danger)', color: '#FFF',
        }}>删除</button>


      </div>

      {/* Body */}
      <div ref={bodyRef} style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* Editor pane */}
        {showEdit && (
          <textarea
            value={currentFileContent}
            onChange={onChange}
            placeholder="在此编辑 Markdown..."
            spellCheck={false}
            style={{
              width: showView ? `${splitRatio * 100}%` : '100%',
              height: '100%',
              padding: '16px 24px', fontFamily: 'monospace', fontSize: tokens.fontSize.sm,
              lineHeight: 1.8, color: 'var(--color-textPrimary)',
              background: 'var(--color-contentBg)',
              border: 'none', outline: 'none', resize: 'none',
            }}
          />
        )}

        {/* Draggable divider — only in split mode */}
        {showEdit && showView && (
          <div
            onMouseDown={onDividerMouseDown}
            style={{
              width: 4, cursor: 'col-resize', background: 'var(--color-border)',
              flexShrink: 0, userSelect: 'none',
              transition: 'background 150ms ease',
            }}
            onMouseEnter={e => { (e.target as HTMLElement).style.background = 'var(--color-accent)' }}
            onMouseLeave={e => { (e.target as HTMLElement).style.background = 'var(--color-border)' }}
          />
        )}

        {/* Preview pane */}
        {showView && (
          <div
            style={{
              flex: showEdit ? '1 1 0' : '1 1 auto',
              minWidth: 0, overflow: 'auto',
              padding: '16px 24px', fontSize: tokens.fontSize.base, lineHeight: 1.8,
              color: 'var(--color-textPrimary)', background: 'var(--color-contentSurface)',
            }}
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        )}
      </div>

      {/* Delete confirm */}
      {confirming && (
        <div onClick={() => setConfirming(false)} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'var(--color-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 380, background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl, padding: 24, boxShadow: '0 16px 40px var(--color-shadow)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: tokens.fontSize.lg, color: 'var(--color-textPrimary)' }}>确认删除</h3>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)' }}>确定要删除 <strong>{currentFileName}</strong> 吗？此操作不可撤销。</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirming(false)} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 500, cursor: 'pointer', background: 'transparent', color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit' }}>取消</button>
              <button onClick={handleDelete} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)', color: '#FFF', border: 'none', fontFamily: 'inherit' }}>删除</button>
            </div>
          </div>
        </div>
      )}

      {/* Tag dialog */}
      {showTagDialog && <TagDialog onClose={() => setShowTagDialog(false)} />}
    </>
  )
}
