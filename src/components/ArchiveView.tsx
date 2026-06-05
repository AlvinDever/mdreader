import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { deleteSearchArchiveCmd } from '../core'
import { tokens } from '../styles/tokens'

interface ArchiveMenuState {
  x: number
  y: number
  id: string
  keywords: string
}

export function ArchiveView() {
  const { archives, refreshArchives, setViewMode, search } = useApp()
  const [contextMenu, setContextMenu] = useState<ArchiveMenuState | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const handleClick = (keywords: string) => {
    search(keywords)
    setViewMode('search')
  }

  const handleConfirmDelete = async () => {
    const id = confirmDeleteId
    const entry = archives.find(a => a.id === id)
    setConfirmDeleteId(null)
    setContextMenu(null)
    if (!entry) return
    try {
      await deleteSearchArchiveCmd(id!)
      await refreshArchives()
    } catch (e) {
      console.error('Failed to delete archive:', e)
    }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--color-contentBg)' }}>
      {/* List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {archives.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--color-textTertiary)', fontSize: tokens.fontSize.sm }}>
            暂无归档记录
            <br /><span style={{ fontSize: 11 }}>在搜索中开启「保存搜索结果」即可生成归档</span>
          </div>
        ) : (
          archives.map(a => (
            <div key={a.id} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 20px', cursor: 'pointer',
              borderBottom: '1px solid var(--color-border)',
              transition: 'background 150ms ease',
            }}
              onClick={() => handleClick(a.keywords)}
              onContextMenu={e => {
                e.preventDefault()
                setContextMenu({ x: e.clientX, y: e.clientY, id: a.id, keywords: a.keywords })
              }}
            >
              <div style={{
                width: 32, height: 32, borderRadius: tokens.radius.md,
                background: 'var(--color-sidebarHover)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                color: 'var(--color-accent)',
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)' }}>
                  {a.keywords}
                </div>
                <div style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', marginTop: 1 }}>
                  📅 {new Date(a.timestamp).toLocaleString('zh-CN')} · 匹配 {a.count} 个文件
                </div>
              </div>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"
                style={{ color: 'var(--color-textTertiary)', flexShrink: 0 }}>
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </div>
          ))
        )}
      </div>

      {/* Status */}
      <div style={{
        padding: '8px 20px', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
        borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between',
      }}>
        <span>共 <strong>{archives.length}</strong> 条归档</span>
        <span>最多保留 50 条</span>
      </div>

      {/* Context Menu — backdrop catches clicks to close */}
      {contextMenu && (
        <div
          onClick={() => setContextMenu(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 399,
          }}
        >
          <div
            style={{
              position: 'fixed',
              left: contextMenu.x,
              top: contextMenu.y,
              zIndex: 400,
              background: 'var(--color-contentBg)',
              border: '1px solid var(--color-border)',
              borderRadius: tokens.radius.md,
              boxShadow: '0 4px 16px var(--color-shadow)',
              padding: 4,
              minWidth: 160,
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => {
                const { id, keywords } = contextMenu
                setContextMenu(null)
                setConfirmDeleteId(id)
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                width: '100%', padding: '8px 12px',
                borderRadius: tokens.radius.sm,
                fontSize: tokens.fontSize.sm,
                color: 'var(--color-danger)',
                cursor: 'pointer',
                background: 'none', border: 'none', fontFamily: 'inherit',
                textAlign: 'left' as const,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
            >
              🗑 删除归档
            </button>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {confirmDeleteId && (
        <div onClick={() => setConfirmDeleteId(null)} style={{
          position: 'fixed', inset: 0, background: 'var(--color-overlay)', zIndex: 500,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl,
            boxShadow: '0 16px 40px var(--color-shadow)',
            padding: 24, minWidth: 300, maxWidth: 400,
          }}>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)', textAlign: 'center' }}>
              确定删除该归档记录吗？
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDeleteId(null)} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 500, cursor: 'pointer', background: 'transparent',
                color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
              }}>取消</button>
              <button onClick={handleConfirmDelete} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)',
                color: '#FFF', border: 'none', fontFamily: 'inherit',
              }}>删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
