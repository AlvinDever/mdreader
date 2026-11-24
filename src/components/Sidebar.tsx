import { useState, useRef, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { importExport } from '../core'
import { FileTree } from './FileTree'
import { useContextMenu } from './ContextMenu'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { Sun, Moon, Tag, Archive, Search, FilePlus, FolderPlus, Download, Link, FileOutput, Hash, Pencil, Trash2, X } from 'lucide-react'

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
  const { t, toggleLang } = useI18n()
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [sidebarWidth, setSidebarWidth] = useState<number>(tokens.sidebarWidth)
  const [editingWs, setEditingWs] = useState<string | null>(null)
  const [wsEditName, setWsEditName] = useState('')
  const [confirmDeleteWs, setConfirmDeleteWs] = useState<string | null>(null)
  const { show: showContextMenu } = useContextMenu()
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
        filters: [{ name: t.sidebar.zipArchive, extensions: ['zip'] }],
      })
      if (!selected) return
      const result = await importExport.exportZip(selected)
      const { message } = await import('@tauri-apps/plugin-dialog')
      await message(result, { title: t.sidebar.exportComplete })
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
          <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)' }}>{t.sidebar.currentWorkspace}: {activeWorkspace || 'Default'}</span>
          <span style={{ flex: 1 }} />
          <button style={toolbarBtnStyle} onClick={() => setViewMode('search')} aria-label={t.sidebar.searchShortcut}>
            <Search size={18} strokeWidth={2} />
          </button>
          <button style={toolbarBtnStyle} onClick={onToggleDarkMode} aria-label={t.sidebar.darkMode}>{isDark ? <Moon size={18} strokeWidth={2} /> : <Sun size={18} strokeWidth={2} />}</button>
          <button
            style={{ ...toolbarBtnStyle, fontFamily: 'inherit', fontSize: tokens.fontSize.xs, fontWeight: 600 }}
            onClick={toggleLang}
            title={t.language.title}
            aria-label={t.language.title}
          >{t.language.button}</button>
        </div>

        {/* Action bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '8px 16px' }}>
          <button style={toolbarBtnStyle} onClick={() => createNewFile()} title={t.sidebar.newFile}>
            <FilePlus size={18} strokeWidth={2} />
          </button>
          <button style={toolbarBtnStyle} onClick={() => createNewFolder()} title={t.sidebar.newFolder}>
            <FolderPlus size={18} strokeWidth={2} />
          </button>
          <button style={toolbarBtnStyle} onClick={addReference} title={t.sidebar.addReference}>
            <Link size={18} strokeWidth={2} />
          </button>
          <button style={toolbarBtnStyle} onClick={importFile} title={t.sidebar.importFile}>
            <Download size={18} strokeWidth={2} />
          </button>
          <button style={toolbarBtnStyle} onClick={handleExportZip} title={t.sidebar.exportZip}>
            <FileOutput size={18} strokeWidth={2} />
          </button>
        </div>

        {/* File tree */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '8px 0' }}>
          <FileTree />
        </div>

        {/* Fixed bottom entries */}
        <div style={footerAreaStyle}>
          <button style={footerEntryStyle} onClick={() => setViewMode('tagSearch')}>
            <span style={{ color: 'var(--color-textTertiary)', display: 'flex' }}><Tag size={14} strokeWidth={2} /></span>
            <span style={labelStyle}>{t.sidebar.tagSearch}</span>
            <Hash size={10} strokeWidth={2} style={{ color: 'var(--color-textTertiary)' }} />
            <span style={badgeStyle}>{tagCount}</span>
          </button>

          <button style={footerEntryStyle} onClick={() => setViewMode('archive')}>
            <span style={{ color: 'var(--color-textTertiary)', display: 'flex' }}><Archive size={14} strokeWidth={2} /></span>
            <span style={labelStyle}>{t.sidebar.searchArchive}</span>
            <Hash size={10} strokeWidth={2} style={{ color: 'var(--color-textTertiary)' }} />
            <span style={badgeStyle}>{archives.length}</span>
          </button>
        </div>

        {/* 工作区列表 */}
        <div style={{ ...footerAreaStyle, borderTop: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
            <span style={{
              fontSize: tokens.fontSize.sm, fontWeight: 600, color: 'var(--color-textSecondary)', flex: 1,
              userSelect: 'none',
            }}>{t.sidebar.workspaces}</span>
            <button
              onClick={() => {
                const name = prompt(t.sidebar.promptNewWorkspace)
                if (name && name.trim()) createWorkspace(name.trim())
              }}
              style={{
                width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderRadius: 4, cursor: 'pointer', color: 'var(--color-textSecondary)',
                background: 'none', border: 'none', fontSize: 18, lineHeight: 1,
                transition: 'background 150ms ease',
              }}
              title={t.sidebar.newWorkspace}
            >+</button>
          </div>

          <div ref={wsListRef} style={{ maxHeight: 210, overflowY: 'auto' }}>
          {workspaceList.length === 0 ? (
            <span style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)', padding: '4px 0' }}>{t.sidebar.noWorkspaces}</span>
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
                  onContextMenu={e => {
                    if (ws.name === 'Default') return
                    e.preventDefault()
                    showContextMenu([
                      {
                        label: t.sidebar.rename,
                        icon: <Pencil size={14} strokeWidth={2} />,
                        action: () => { setEditingWs(ws.name); setWsEditName(ws.name) },
                      },
                      {
                        label: t.sidebar.delete,
                        icon: <Trash2 size={14} strokeWidth={2} />,
                        danger: true,
                        action: () => setConfirmDeleteWs(ws.name),
                      },
                    ], e.clientX, e.clientY)
                  }}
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
                    title={t.sidebar.rename}
                  ><Pencil size={12} strokeWidth={2} /></button>
                  <button
                    onClick={e => { e.stopPropagation(); setConfirmDeleteWs(ws.name) }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-danger)', fontSize: 13, padding: 0, lineHeight: 1, opacity: 0.7 }}
                    title={t.sidebar.delete}
                  ><X size={13} strokeWidth={2} /></button>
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
            <h3 style={{ margin: '0 0 8px', fontSize: tokens.fontSize.lg, color: 'var(--color-textPrimary)' }}>{t.sidebar.confirmDelete}</h3>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)' }}>{t.sidebar.deleteConfirmPrefix} <strong>{confirmDeleteWs}</strong> {t.sidebar.deleteConfirmSuffix}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmDeleteWs(null)} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 500, cursor: 'pointer', background: 'transparent', color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit' }}>{t.sidebar.cancel}</button>
              <button onClick={async () => { await deleteWorkspace(confirmDeleteWs); setConfirmDeleteWs(null) }} style={{ padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm, fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)', color: '#FFF', border: 'none', fontFamily: 'inherit' }}>{t.sidebar.delete}</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
