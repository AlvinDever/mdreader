import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { tokens } from '../styles/tokens'

export function TagSearchView() {
  const { tagIndex, openFile, setViewMode } = useApp()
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
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"
          style={{ flexShrink: 0, color: 'var(--color-textTertiary)' }}>
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          autoFocus
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="搜索标签..."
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
            {filter ? '未找到匹配的标签' : '暂无标签'}
            <br /><span style={{ fontSize: 11 }}>为文件添加标签后即可在此搜索</span>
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16"
                    style={{
                      transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                      transition: 'transform 150ms ease', color: 'var(--color-textTertiary)',
                    }}>
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm, color: 'var(--color-textPrimary)', flex: 1 }}>
                    🏷 {tag}
                  </span>
                  <span style={{
                    fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
                    background: 'var(--color-tagBg)', padding: '2px 8px', borderRadius: tokens.radius.full,
                  }}>
                    {files.length} 个文件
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
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"
                            style={{ color: 'var(--color-accent)', flexShrink: 0 }}>
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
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
        共 <strong>{tagNames.length}</strong> 个标签
      </div>
    </div>
  )
}
