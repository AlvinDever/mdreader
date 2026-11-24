import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { ChevronRight as ChevronRightIcon, Tag, Search, File } from 'lucide-react'

export function TagSearchView() {
  const { tagIndex, openFile, setViewMode } = useApp()
  const { t } = useI18n()
  const [filter, setFilter] = useState('')
  const [expandedTags, setExpandedTags] = useState<Set<string>>(new Set())

  const tagNames = useMemo(() => {
    let names = Object.keys(tagIndex).sort()
    if (filter.trim()) {
      const f = filter.toLowerCase()
      names = names.filter(t => t.toLowerCase().includes(f))
    }
    return names
  }, [tagIndex, filter])

  const toggleTag = (tag: string) => {
    setExpandedTags(prev => {
      const next = new Set(prev)
      if (next.has(tag)) next.delete(tag)
      else next.add(tag)
      return next
    })
  }

  const handleFileClick = (filePath: string, fileName: string) => {
    openFile(filePath, fileName)
    setViewMode('editor')
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--color-contentBg)' }}>
      {/* Filter input */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 20px', borderBottom: '1px solid var(--color-border)',
      }}>
        <Search size={18} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--color-textTertiary)' }} />
        <input
          autoFocus
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder={t.tagSearch.placeholder}
          style={{
            flex: 1, minWidth: 0, fontSize: tokens.fontSize.base,
            color: 'var(--color-textPrimary)', background: 'transparent',
            border: 'none', outline: 'none', fontFamily: 'inherit',
          }}
        />
      </div>

      {/* Tag list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {tagNames.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--color-textTertiary)', fontSize: tokens.fontSize.sm }}>
            {filter ? t.tagSearch.noMatch : t.tagSearch.empty}
            <br /><span style={{ fontSize: 11 }}>{t.tagSearch.emptyHint}</span>
          </div>
        ) : (
          tagNames.map(tag => {
            const files = tagIndex[tag] || []
            const isExpanded = expandedTags.has(tag)
            return (
              <div key={tag} style={{ borderBottom: '1px solid var(--color-border)' }}>
                <div onClick={() => toggleTag(tag)} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px 20px', cursor: 'pointer',
                  transition: 'background 150ms ease',
                }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebarHover)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <ChevronRightIcon size={16} strokeWidth={2.5}
                    style={{
                      transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                      transition: 'transform 150ms ease', color: 'var(--color-textTertiary)',
                    }} />
                  <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)', flex: 1, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Tag size={14} strokeWidth={2} /> {tag}
                  </span>
                  <span style={{
                    fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
                    background: 'var(--color-tagBg)', padding: '2px 8px', borderRadius: tokens.radius.full,
                  }}>
                    {t.tagSearch.fileCount(files.length)}
                  </span>
                </div>
                {isExpanded && (
                  <div style={{ background: 'var(--color-contentSurface)' }}>
                    {files.map(fp => {
                      const parts = fp.split('/')
                      const fileName = parts.pop() || fp
                      const filePath = parts.join('/') + '/'
                      return (
                        <div key={fp} onClick={() => handleFileClick(fp, fileName)} style={{
                          display: 'flex', alignItems: 'center', gap: 12,
                          padding: '8px 20px 8px 52px', cursor: 'pointer',
                          borderTop: '1px solid var(--color-border)',
                          fontSize: tokens.fontSize.xs,
                        }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebarHover)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          <File size={14} strokeWidth={2} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 500, color: 'var(--color-textPrimary)' }}>{fileName}</div>
                            <div style={{ fontSize: 10, color: 'var(--color-textTertiary)', marginTop: 1 }}>{filePath}</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Status */}
      <div style={{
        padding: '8px 20px', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
        borderTop: '1px solid var(--color-border)',
      }}>
        {t.tagSearch.totalPrefix} <strong>{tagNames.length}</strong> {t.tagSearch.totalSuffix}
      </div>
    </div>
  )
}
