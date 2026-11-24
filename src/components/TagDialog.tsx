import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { Tag, X } from 'lucide-react'

export function TagDialog({ onClose }: { onClose: () => void }) {
  const { currentFileName, addTagToCurrentFile, removeTagFromCurrentFile, currentFileTags } = useApp()
  const { t } = useI18n()
  const [input, setInput] = useState('')
  const [localTags, setLocalTags] = useState<string[]>([...currentFileTags])
  const [tagToDelete, setTagToDelete] = useState<number | null>(null)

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
            <span><Tag size={18} strokeWidth={2} /> [{currentFileName?.replace('.md', '')}] - {t.tagDialog.title}</span>
            <button onClick={onClose} style={{
              width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 8, cursor: 'pointer', background: 'none', border: 'none',
              color: 'var(--color-textSecondary)',
            }}>
              <X size={18} strokeWidth={2} />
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
                  }}><X size={12} strokeWidth={2} /></span>
                </span>
              ))}
            </div>
            <input
              autoFocus
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.tagDialog.placeholder}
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
            }}>{t.common.cancel}</button>
            <button onClick={() => { addTag(input); onClose() }} style={{
              padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
              fontWeight: 500, cursor: 'pointer', background: 'var(--color-accent)', color: '#FFF',
              border: 'none', fontFamily: 'inherit',
            }}>{t.common.confirm}</button>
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
            }}>{t.tagDialog.removeTag}</button>
            <button onClick={() => setTagToDelete(null)} style={{
              padding: 16, textAlign: 'center', fontSize: tokens.fontSize.lg,
              borderRadius: tokens.radius.lg, background: 'var(--color-contentBg)',
              color: 'var(--color-accent)', cursor: 'pointer',
              border: 'none', fontFamily: 'inherit',
            }}>{t.common.cancel}</button>
          </div>
        </div>
      )}
    </>
  )
}
