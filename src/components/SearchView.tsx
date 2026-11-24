import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { saveSearchArchiveCmd } from '../core'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { FileText, Search } from 'lucide-react'

function highlightText(text: string, keywords: string[]): string {
  let result = text
  for (const kw of keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(${escaped})`, 'gi')
    result = result.replace(regex, '<span class="search-highlight">$1</span>')
  }
  return result
}

export function SearchView() {
  const { searchQuery, searchResults, search, setViewMode, openFile, refreshArchives } = useApp()
  const { t } = useI18n()
  const [saveSearch, setSaveSearch] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleInput = (value: string) => {
    setSaved(false)
    search(value)
  }

  const handleSaveSearch = async () => {
    if (!searchQuery.trim() || searchResults.length === 0) return
    setSaveSearch(true)
    try {
      await saveSearchArchiveCmd(searchQuery.trim(), searchResults.length)
      setSaved(true)
      await refreshArchives()
    } catch (e) {
      console.error('Failed to save search:', e)
    }
  }

  const keywords = searchQuery.trim().split(/\s+/).filter(Boolean)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--color-contentBg)' }}>
      {/* Search input */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 20px', borderBottom: '1px solid var(--color-border)',
      }}>
        <Search size={18} strokeWidth={2} style={{ flexShrink: 0, color: 'var(--color-textTertiary)' }} />
        <input
          autoFocus
          value={searchQuery}
          onChange={e => handleInput(e.target.value)}
          placeholder={t.search.placeholder}
          style={{
            flex: 1, minWidth: 0, fontSize: tokens.fontSize.lg,
            color: 'var(--color-textPrimary)', background: 'transparent',
            border: 'none', outline: 'none', fontFamily: 'inherit',
          }}
        />
        {/* Save toggle */}
        <div onClick={handleSaveSearch} style={{
          width: 36, height: 20, borderRadius: tokens.radius.full,
          background: saveSearch ? 'var(--color-accent)' : 'var(--color-border)',
          cursor: 'pointer', position: 'relative', flexShrink: 0,
          transition: 'background 150ms ease',
        }}>
          <div style={{
            width: 16, height: 16, borderRadius: tokens.radius.full, background: '#FFF',
            position: 'absolute', top: 2, left: saveSearch ? 18 : 2,
            transition: 'left 150ms ease', boxShadow: '0 1px 2px rgba(0,0,0,0.15)',
          }} />
        </div>
        <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', whiteSpace: 'nowrap' }}>
          {saved ? t.search.saved : t.search.save}
        </span>
      </div>

      {/* Results */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {!searchQuery.trim() ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--color-textTertiary)', fontSize: tokens.fontSize.sm }}>
            {t.search.empty}
            <br /><span style={{ fontSize: 11 }}>{t.search.emptyHint}</span>
          </div>
        ) : searchResults.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--color-textTertiary)', fontSize: tokens.fontSize.sm }}>
            {t.search.noResults}
          </div>
        ) : (
          searchResults.map((r, i) => (
            <div key={i} style={{
              padding: '12px 20px', cursor: 'pointer', borderBottom: '1px solid var(--color-border)',
              transition: 'background 150ms ease',
            }}
              onClick={() => { openFile(r.path, r.name); setViewMode('editor') }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-sidebarHover)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={16} strokeWidth={2} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />
                <span style={{ fontWeight: 600, fontSize: tokens.fontSize.sm }}
                  dangerouslySetInnerHTML={{ __html: highlightText(r.name, keywords) }} />
                {r.matched_in_filename && (
                  <span style={{ fontSize: tokens.fontSize.xs, background: 'var(--color-accentLight)',
                    color: 'var(--color-accent)', padding: '1px 8px', borderRadius: tokens.radius.full, fontWeight: 500 }}>
                    {t.search.fileNameMatch}
                  </span>
                )}
              </div>
              <div style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', marginLeft: 24 }}>
                {r.path}
              </div>
              <div style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)', marginLeft: 24, lineHeight: 1.5 }}
                dangerouslySetInnerHTML={{ __html: highlightText(r.snippet, keywords) }} />
            </div>
          ))
        )}
      </div>

      {/* Status */}
      <div style={{
        padding: '8px 20px', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)',
        borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between',
      }}>
        <span>{t.search.totalPrefix} <strong>{searchResults.length}</strong> {t.search.totalSuffix}</span>
      </div>

      <style>{`
        .search-highlight {
          background: var(--color-highlight);
          color: var(--color-highlightText);
          border-radius: 2px;
          padding: 0 2px;
          font-weight: 600;
        }
      `}</style>
    </div>
  )
}
