import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { deleteSearchArchiveCmd } from '../core'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { Search, Trash2, ChevronRight, Calendar } from 'lucide-react'

interface ArchiveMenuState {
  x: number
  y: number
  id: string
  keywords: string
}

export function ArchiveView() {
  const { archives, refreshArchives, setViewMode, search } = useApp()
  const { lang, t } = useI18n()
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
            {t.archive.empty}
            <br /><span style={{ fontSize: 11 }}>{t.archive.emptyHint}</span>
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
                <Search size={16} strokeWidth={2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)' }}>
                  {a.keywords}
                </div>
                <div style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', marginTop: 1 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Calendar size={12} strokeWidth={2} /> {new Date(a.timestamp).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')}</span> · {t.archive.matchedFiles(a.count)}
                </div>
              </div>
              <ChevronRight size={16} strokeWidth={2} style={{ color: 'var(--color-textTertiary)', flexShrink: 0 }} />
            </div>
          ))
        )}
      </div>

      {/* Status */}
      <div style={{
        padding: '8px 20px', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
        borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between',
      }}>
        <span>{t.archive.totalPrefix} <strong>{archives.length}</strong> {t.archive.totalSuffix}</span>
        <span>{t.archive.maxRetained}</span>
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
                const { id } = contextMenu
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
              <Trash2 size={14} strokeWidth={2} /> {t.archive.deleteArchive}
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
              {t.archive.deleteConfirm}
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDeleteId(null)} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 500, cursor: 'pointer', background: 'transparent',
                color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
              }}>{t.common.cancel}</button>
              <button onClick={handleConfirmDelete} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)',
                color: '#FFF', border: 'none', fontFamily: 'inherit',
              }}>{t.common.delete}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
