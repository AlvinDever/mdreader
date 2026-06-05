import { useState, useRef } from 'react'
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

const ExportIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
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
  const { setViewMode, createNewFile, createNewFolder, importFile, tagIndex, archives } = useApp()
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [sidebarWidth, setSidebarWidth] = useState(tokens.sidebarWidth)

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
        defaultPath: 'mdreader-export.zip',
        filters: [{ name: 'ZIP 归档', extensions: ['zip'] }],
      })
      if (!selected) return // user cancelled
      const result = await importExport.exportZip(selected)
      alert(result)
    } catch (e) {
      console.error('Export failed:', e)
    }
  }

  const tagCount = Object.keys(tagIndex).length

  return (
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
        <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)' }}>MDReader</span>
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
        <button style={toolbarBtnStyle} onClick={createNewFile} title="新建文件11">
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

      {/* Footer */}
      <div style={footerAreaStyle}>
        <button style={{ ...footerEntryStyle, justifyContent: 'flex-start' }} onClick={handleExportZip}>
          <span style={{ display: 'flex' }}><ExportIcon /></span>
          <span style={{ ...labelStyle, fontSize: tokens.fontSize.xs }}>导出 ZIP</span>
        </button>
      </div>
    </aside>
  )
}
