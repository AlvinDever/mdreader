import { useState, useRef, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { importExport } from '../core'
import { FileTree } from './FileTree'
import { tokens } from '../styles/tokens'

// ---- SVG Icons ----

const DarkModeIcon = ({ isDark }: { isDark: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
    {isDark ? (
      <>
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </>
    ) : (
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    )}
  </svg>
)

const TagIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
)

const ArchiveIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
)

// ---- Styles ----

const sidebarBase: React.CSSProperties = {
  height: '100%', display: 'flex', flexDirection: 'column',
  background: 'var(--color-sidebarBg)', borderRight: '1px solid var(--color-border)',
  zIndex: 100, position: 'relative',
  transition: 'background 250ms ease, border-color 250ms ease',
}

const toolbarStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8,
  padding: '12px 16px', height: tokens.toolbarHeight,
  borderBottom: '1px solid var(--color-border)',
}

const toolbarBtnStyle: React.CSSProperties = {
  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 8, color: 'var(--color-toolbarIcon)', cursor: 'pointer',
  transition: 'background 150ms ease, color 150ms ease',
  background: 'none', border: 'none',
}

const footerAreaStyle: React.CSSProperties = {
  borderTop: '1px solid var(--color-border)', padding: '12px 16px',
  display: 'flex', flexDirection: 'column', gap: 4,
}

const footerEntryStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px',
  borderRadius: 8, cursor: 'pointer', color: 'var(--color-textSecondary)',
  width: '100%', textAlign: 'left' as const, transition: 'background 150ms ease',
  background: 'none', border: 'none', fontFamily: 'inherit', fontSize: 'inherit',
}

const labelStyle: React.CSSProperties = {
  fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)', flex: 1, userSelect: 'none',
}

const badgeStyle: React.CSSProperties = {
  fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
}

interface SidebarProps {
  isDark: boolean
  onToggleDarkMode: () => void
}

export function Sidebar({ isDark, onToggleDarkMode }: SidebarProps) {
  const {
    setViewMode, createNewFile, createNewFolder, importFile, addReference, tagIndex, archives,
    activeWorkspace, workspaceList,
    switchWorkspace, createWorkspace, deleteWorkspace, renameWorkspace, reorderWorkspaces,
  } = useApp()
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [sidebarWidth, setSidebarWidth] = useState<number>(tokens.sidebarWidth)
  const [editingWs, setEditingWs] = useState<string | null>(null)
  const [wsEditName, setWsEditName] = useState('')
  const [confirmDeleteWs, setConfirmDeleteWs] = useState<string | null>(null)
  const wsListRef = useRef<HTMLDivElement>(null)

  // 拖拽调整工作区顺序（原生事件）
  useEffect(() => {
    const el = wsListRef.current
    if (!el) return
    let drag: { from: string; fromIdx: number } | null = null
    let dragOverName: string | null = null

    const getWsName = (target: EventTarget | null): string | null => {
      const div = (target as HTMLElement)?.closest?.('[data-ws-name]')
      return div?.getAttribute?.('data-ws-name') || null
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const name = getWsName(e.target)
      if (!name || name === 'Default') return
      const fromIdx = workspaceList.findIndex(w => w.name === name)
      if (fromIdx === -1) return
      drag = { from: name, fromIdx }
      e.preventDefault()
    }

    const onMove = (e: PointerEvent) => {
      if (!drag) return
      e.preventDefault()
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const over = getWsName(hit)
      dragOverName = over && over !== drag.from && over !== 'Default' ? over : null
      const items = el.querySelectorAll<HTMLElement>('[data-ws-name]')
      for (const item of items) {
        const name = item.getAttribute('data-ws-name')
        item.style.borderTop = name && name === dragOverName
          ? '2px solid var(--color-accent)'
          : '2px solid transparent'
        item.style.opacity = name === drag.from ? '0.3' : '1'
      }
    }

    const onUp = () => {
      const d = drag
      const over = dragOverName
      drag = null
      dragOverName = null
      const items = el.querySelectorAll<HTMLElement>('[data-ws-name]')
      for (const item of items) {
        item.style.borderTop = '2px solid transparent'
        item.style.opacity = '1'
      }
      if (!d || !over) return
      const names = workspaceList.map(w => w.name)
      const fi = names.indexOf(d.from)
      const ti = names.indexOf(over)
      if (fi === -1 || ti === -1) return
      names.splice(fi, 1)
      names.splice(ti, 0, d.from)
      reorderWorkspaces(names)
    }

    document.addEventListener('pointerdown', onDown)
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }
  }, [workspaceList, reorderWorkspaces])

  const onDividerMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = sidebarRef.current?.offsetWidth || tokens.sidebarWidth
    const maxWidth = window.innerWidth / 2

    const onMouseMove = (ev: MouseEvent) => {
      const newWidth = Math.min(maxWidth, Math.max(180, startWidth + (ev.clientX - startX)))
      setSidebarWidth(newWidth)
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  const handleExportZip = async () => {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog')
      const selected = await save({
        defaultPath: `MDReader-${activeWorkspace || 'Default'}.zip`,
        filters: [{ name: 'ZIP 归档', extensions: ['zip'] }],
      })
      if (!selected) return
      const result = await importExport.exportZip(selected)
      const { message } = await import('@tauri-apps/plugin-dialog')
      await message(result, { title: '导出完成' })
    } catch (e) {
      console.error('Export failed:', e)
    }
  }

  const tagCount = Object.keys(tagIndex).length

  return (
    <>
      <aside ref={sidebarRef} style={{ ...sidebarBase, width: sidebarWidth, minWidth: sidebarWidth }}>
        {/* Draggable resize handle */}
        <div
          onMouseDown={onDividerMouseDown}
          style={{
            position: 'absolute', right: 0, top: 0, bottom: 0,
            width: 4, cursor: 'col-resize', zIndex: 110,
            transition: 'background 150ms ease',
          }}
          onMouseEnter={e => { (e.target as HTMLElement).style.background = 'var(--color-accent)' }}
          onMouseLeave={e => { (e.target as HTMLElement).style.background = 'transparent' }}
        />
        {/* Top toolbar */}
        <div style={toolbarStyle}>
          <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)' }}>当前工作区: {activeWorkspace || 'Default'}</span>
          <span style={{ flex: 1 }} />
          <button style={toolbarBtnStyle} onClick={() => setViewMode('search')} aria-label="搜索 (Ctrl+K)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>
          <button style={toolbarBtnStyle} onClick={onToggleDarkMode} aria-label="深色模式"><DarkModeIcon isDark={isDark} /></button>
        </div>

        {/* Action bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '8px 16px' }}>
          <button style={toolbarBtnStyle} onClick={createNewFile} title="新建文件">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" />
            </svg>
          </button>
          <button style={toolbarBtnStyle} onClick={createNewFolder} title="新建文件夹">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" /><line x1="9" y1="14" x2="15" y2="14" />
            </svg>
          </button>
          <button style={toolbarBtnStyle} onClick={importFile} title="导入文件">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" />
            </svg>
          </button>
          <button style={toolbarBtnStyle} onClick={addReference} title="添加引用文件">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          </button>
          <button style={toolbarBtnStyle} onClick={handleExportZip} title="导出 ZIP">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" width="18" height="18">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        </div>

        {/* File tree */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '8px 0' }}>
          <FileTree />
        </div>

        {/* Fixed bottom entries */}
        <div style={footerAreaStyle}>
          <button style={footerEntryStyle} onClick={() => setViewMode('tagSearch')}>
            <span style={{ color: 'var(--color-textTertiary)', display: 'flex' }}><TagIcon /></span>
            <span style={labelStyle}>标签搜索</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="10" height="10" style={{ color: 'var(--color-textTertiary)' }}>
              <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span style={badgeStyle}>{tagCount}</span>
          </button>

          <button style={footerEntryStyle} onClick={() => setViewMode('archive')}>
            <span style={{ color: 'var(--color-textTertiary)', display: 'flex' }}><ArchiveIcon /></span>
            <span style={labelStyle}>搜索归档</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="10" height="10" style={{ color: 'var(--color-textTertiary)' }}>
              <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span style={badgeStyle}>{archives.length}</span>
          </button>
        </div>

        {/* 工作区列表 */}
        <div style={{ ...footerAreaStyle, borderTop: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
            <span style={{
              fontSize: tokens.fontSize.sm, fontWeight: 600, color: 'var(--color-textSecondary)', flex: 1,
              userSelect: 'none',
            }}>工作区</span>
            <button
              onClick={() => {
                const name = prompt('请输入新工作区名称：')
                if (name && name.trim()) createWorkspace(name.trim())
              }}
              style={{
                width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderRadius: 4, cursor: 'pointer', color: 'var(--color-textSecondary)',
                background: 'none', border: 'none', fontSize: 18, lineHeight: 1,
                transition: 'background 150ms ease',
              }}
              title="新建工作区"
            >+</button>
          </div>

          <div ref={wsListRef} style={{ maxHeight: 210, overflowY: 'auto' }}>
          {workspaceList.length === 0 ? (
            <span style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)', padding: '4px 0' }}>无工作区</span>
          ) : (
            workspaceList.map(ws => {
              const isActive = activeWorkspace === ws.name
              return editingWs === ws.name ? (
                <div key={ws.name} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0' }}>
                  <input
                    value={wsEditName}
                    onChange={e => setWsEditName(e.target.value)}
                    onBlur={() => {
                      if (wsEditName.trim() && wsEditName.trim() !== ws.name) {
                        renameWorkspace(ws.name, wsEditName.trim())
                      }
                      setEditingWs(null)
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        if (wsEditName.trim() && wsEditName.trim() !== ws.name) {
                          renameWorkspace(ws.name, wsEditName.trim())
                        }
                        setEditingWs(null)
                      } else if (e.key === 'Escape') {
                        setEditingWs(null)
                      }
                    }}
                    autoFocus
                    style={{
                      flex: 1, fontSize: tokens.fontSize.base, fontFamily: 'inherit',
                      color: 'var(--color-textPrimary)', background: 'var(--color-contentSurface)',
                      border: '1px solid var(--color-accent)', borderRadius: 4,
                      padding: '4px 8px', outline: 'none',
                    }}
                  />
                </div>
              ) : (
                <div
                  key={ws.name}
                  data-ws-name={ws.name}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px',
                    borderRadius: 4, cursor: 'grab', userSelect: 'none',
                    background: isActive ? 'var(--color-sidebarHover)' : 'none',
                    color: isActive ? 'var(--color-accent)' : 'var(--color-textSecondary)',
                    transition: 'background 150ms ease',
                  }}
                  onClick={() => { if (!isActive) switchWorkspace(ws.name) }}
                  onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'var(--color-sidebarHover)' }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'none' }}
                >
                  <span style={{
                    width: 8, height: 8, borderRadius: 4, flexShrink: 0,
                    background: isActive ? 'var(--color-accent)' : 'transparent',
                    border: isActive ? 'none' : '1.5px solid var(--color-textTertiary)',
                    transition: 'all 150ms ease',
                  }} />
                  <span style={{ flex: 1, fontSize: tokens.fontSize.sm, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ws.name}
                  </span>
                  <span style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)' }}>{ws.file_count}</span>
                  <button
                    onClick={e => { e.stopPropagation(); setEditingWs(ws.name); setWsEditName(ws.name) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-textTertiary)', fontSize: 12, padding: 0, lineHeight: 1, opacity: 0.6 }}
                    title="重命名"
                  >✏️</button>
                  <button
                    onClick={e => { e.stopPropagation(); setConfirmDeleteWs(ws.name) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-danger)', fontSize: 13, padding: 0, lineHeight: 1, opacity: 0.7 }}
                    title="删除"
                  >✕</button>
                </div>
              )
            })
          )}
          </div>
        </div>
      </aside>

      {/* 删除工作区确认弹窗 */}
      {confirmDeleteWs && (
        <div onClick={() => setConfirmDeleteWs(null)} style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'var(--color-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 380, background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl, padding: 24, boxShadow: '0 16px 40px var(--color-shadow)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: tokens.fontSize.lg, color: 'var(--color-textPrimary)' }}>确认删除</h3>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)' }}>确定要删除工作区 <strong>{confirmDeleteWs}</strong> 吗？此操作不可撤销。</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmDeleteWs(null)} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 500, cursor: 'pointer', background: 'transparent', color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit' }}>取消</button>
              <button onClick={async () => { await deleteWorkspace(confirmDeleteWs); setConfirmDeleteWs(null) }} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)', color: '#FFF', border: 'none', fontFamily: 'inherit' }}>删除</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
