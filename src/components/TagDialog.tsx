import { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { tokens } from '../styles/tokens'

export function TagDialog({ onClose }: { onClose: () => void }) {
  const { currentFileName, addTagToCurrentFile, removeTagFromCurrentFile, currentFileTags } = useApp()
  const [input, setInput] = useState('')
  const [localTags, setLocalTags] = useState<string[]>([...currentFileTags])
  const [tagToDelete, setTagToDelete] = useState<number | null>(null)

  useEffect(() => {
    setLocalTags([...currentFileTags])
  }, [currentFileTags])

  const addTag = (tag: string) => {
    const trimmed = tag.trim()
    if (trimmed && !localTags.includes(trimmed)) {
      setLocalTags(prev => [...prev, trimmed])
      addTagToCurrentFile(trimmed)
    }
    setInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      addTag(input)
    } else if (e.key === 'Backspace' && input === '' && localTags.length > 0) {
      setLocalTags(prev => prev.slice(0, -1))
      removeTagFromCurrentFile(localTags[localTags.length - 1])
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  const confirmDelete = () => {
    if (tagToDelete !== null) {
      const tag = localTags[tagToDelete]
      setLocalTags(prev => prev.filter((_, i) => i !== tagToDelete))
      removeTagFromCurrentFile(tag)
      setTagToDelete(null)
    }
  }

  return (
    <>
      {/* Overlay */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'var(--color-overlay)',
        zIndex: 290, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {/* Dialog */}
        <div onClick={e => e.stopPropagation()} style={{
          width: 'calc(100% - 48px)', maxWidth: 400,
          background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl,
          boxShadow: '0 16px 40px var(--color-shadow)', overflow: 'hidden',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '16px 20px', fontWeight: 600, fontSize: tokens.fontSize.base,
            borderBottom: '1px solid var(--color-border)',
          }}>
            <span>🏷 [{currentFileName?.replace('.md', '')}] - 标签管理</span>
            <button onClick={onClose} style={{
              width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 8, cursor: 'pointer', background: 'none', border: 'none',
              color: 'var(--color-textSecondary)',
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Tag chips + input */}
          <div style={{ padding: '16px 20px', minHeight: 80 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, minHeight: 28 }}>
              {localTags.map((tag, i) => (
                <span key={i} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '3px 8px', background: 'var(--color-accentLight)',
                  color: 'var(--color-accent)', borderRadius: tokens.radius.full,
                  fontSize: tokens.fontSize.xs, fontWeight: 500, whiteSpace: 'nowrap',
                }}>
                  {tag}
                  <span onClick={() => setTagToDelete(i)} style={{
                    width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    borderRadius: tokens.radius.full, cursor: 'pointer', opacity: 0.6,
                  }}>×</span>
                </span>
              ))}
            </div>
            <input
              autoFocus
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入标签，空格自动分割..."
              style={{
                width: '100%', padding: '8px 0', fontSize: tokens.fontSize.sm,
                color: 'var(--color-textPrimary)', background: 'transparent',
                border: 'none', outline: 'none', fontFamily: 'inherit',
              }}
            />
          </div>

          {/* Footer */}
          <div style={{
            display: 'flex', gap: 12, justifyContent: 'flex-end',
            padding: '12px 20px', borderTop: '1px solid var(--color-border)',
          }}>
            <button onClick={onClose} style={{
              padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
              fontWeight: 500, cursor: 'pointer', background: 'transparent',
              color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
            }}>取消</button>
            <button onClick={() => { addTag(input); onClose() }} style={{
              padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
              fontWeight: 500, cursor: 'pointer', background: 'var(--color-accent)', color: '#FFF',
              border: 'none', fontFamily: 'inherit',
            }}>确定</button>
          </div>
        </div>
      </div>

      {/* Delete confirmation */}
      {tagToDelete !== null && (
        <div onClick={() => setTagToDelete(null)} style={{
          position: 'fixed', inset: 0, background: 'var(--color-overlay)', zIndex: 300,
          display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 500, margin: 12, display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            <button onClick={confirmDelete} style={{
              padding: 16, textAlign: 'center', fontSize: tokens.fontSize.lg,
              borderRadius: tokens.radius.lg, background: 'var(--color-contentBg)',
              color: 'var(--color-danger)', fontWeight: 600, cursor: 'pointer',
              border: 'none', fontFamily: 'inherit',
            }}>移除该标签</button>
            <button onClick={() => setTagToDelete(null)} style={{
              padding: 16, textAlign: 'center', fontSize: tokens.fontSize.lg,
              borderRadius: tokens.radius.lg, background: 'var(--color-contentBg)',
              color: 'var(--color-accent)', cursor: 'pointer',
              border: 'none', fontFamily: 'inherit',
            }}>取消</button>
          </div>
        </div>
      )}
    </>
  )
}
