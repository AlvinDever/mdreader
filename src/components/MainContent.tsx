import { useApp } from '../context/AppContext'
import { Editor } from './Editor'
import { SearchView } from './SearchView'
import { ArchiveView } from './ArchiveView'
import { TagSearchView } from './TagSearchView'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { Archive, FilePlus, FolderPlus, Search, Tag, Sun, Moon } from 'lucide-react'

const toolbarBtnStyle: React.CSSProperties = {
  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 8, color: 'var(--color-toolbarIcon)', cursor: 'pointer',
  transition: 'background 150ms ease, color 150ms ease',
  background: 'none', border: 'none',
}

interface MainContentProps {
  isDark: boolean
  onToggleDarkMode: () => void
}

export function MainContent({ isDark, onToggleDarkMode }: MainContentProps) {
  const {
    viewMode, setViewMode,
    currentFilePath,
    createNewFile,
  } = useApp()
  const { t, toggleLang } = useI18n()



  return (
    <main style={{
      flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0,
      background: 'var(--color-contentBg)', transition: 'background 250ms ease',
    }}>
      {/* Top Bar */}
      <div style={{
        height: tokens.toolbarHeight, display: 'flex', alignItems: 'center', gap: 12,
        padding: '0 20px', borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-contentSurface)',
        transition: 'background 250ms ease, border-color 250ms ease',
      }}>
        {/* Back button for sub-views */}
        {viewMode !== 'editor' && (
          <button onClick={() => setViewMode('editor')} style={{
            padding: '4px 12px', borderRadius: 6, border: '1px solid var(--color-border)',
            cursor: 'pointer', fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)',
            background: 'none', fontFamily: 'inherit',
          }}>{t.common.back}</button>
        )}

        <span style={{ fontSize: tokens.fontSize.base, fontWeight: 500, color: 'var(--color-textPrimary)' }}>
          {viewMode === 'search' ? t.main.searchFiles :
           viewMode === 'archive' ? <><Archive size={16} strokeWidth={2} /> {t.main.archiveSearch}</> :
           viewMode === 'tagSearch' ? <><Tag size={14} strokeWidth={2} /> {t.main.tagSearch}</> :
           currentFilePath ? t.main.editorTitle : 'MDReader'}
        </span>
        {viewMode === 'editor' && currentFilePath && (
          <span style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)' }}>
            {currentFilePath} 
          </span>
        )}

        <span style={{ flex: 1 }} />

        <button style={toolbarBtnStyle} onClick={onToggleDarkMode} aria-label={t.sidebar.darkMode}>{isDark ? <Moon size={18} strokeWidth={2} /> : <Sun size={18} strokeWidth={2} />}</button>
        <button
          style={{ ...toolbarBtnStyle, fontFamily: 'inherit', fontSize: tokens.fontSize.xs, fontWeight: 600 }}
          onClick={toggleLang}
          title={t.language.title}
          aria-label={t.language.title}
        >{t.language.button}</button>
      </div>

      {/* Content area — switches based on viewMode */}
      {viewMode === 'editor' && !currentFilePath && (
        /* Welcome page */
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 16,
        }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="100px" height="100px" viewBox="0 0 15 15" fill="none">
<path fillRule="evenodd" clipRule="evenodd" d="M0 3.5C0 2.67157 0.671573 2 1.5 2H13.5C14.3284 2 15 2.67157 15 3.5V11.5C15 12.3284 14.3284 13 13.5 13H1.5C0.671574 13 0 12.3284 0 11.5V3.5ZM10 5V8.29289L8.85359 7.14648L8.14648 7.85359L10.1465 9.85359C10.3417 10.0489 10.6583 10.0489 10.8536 9.85359L12.8536 7.85359L12.1465 7.14648L11 8.29297V5H10ZM2.85355 5.14646C2.71055 5.00346 2.4955 4.96068 2.30866 5.03807C2.12182 5.11547 2 5.29778 2 5.50001V10H3V6.70712L4.5 8.20712L6 6.70712V10H7V5.50001C7 5.29778 6.87818 5.11547 6.69134 5.03807C6.5045 4.96068 6.28945 5.00346 6.14645 5.14646L4.5 6.79291L2.85355 5.14646Z" fill="#464545" />
</svg>
          
          <h1 style={{ fontSize: tokens.fontSize.xl, fontWeight: 600, color: 'var(--color-textSecondary)', margin: 0 }}>
            MDReader
          </h1>
          <p style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)', margin: 0 }}>
            {t.main.welcomeSubtitle}
          </p>
          <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
            {[
              { label: t.main.newFile, icon: 'new' },
              { label: t.main.searchShortcut, icon: 'search' },
              { label: t.main.openFolder, icon: 'folder' },
            ].map(item => (
              <button key={item.label} style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                padding: '12px 16px', borderRadius: tokens.radius.md,
                border: '1px solid var(--color-border)', cursor: 'pointer',
                color: 'var(--color-textSecondary)', background: 'var(--color-contentSurface)',
                fontFamily: 'inherit',
              }}
                onClick={() => {
                  if (item.icon === 'search') setViewMode('search')
                  else if (item.icon === 'new') createNewFile()
                }}
              >
                {item.icon === 'new' && <FilePlus size={24} strokeWidth={2} />}
                {item.icon === 'search' && <Search size={24} strokeWidth={2} />}
                {item.icon === 'folder' && <FolderPlus size={24} strokeWidth={2} />}
                <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)' }}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'editor' && currentFilePath && <Editor key={currentFilePath} />}
      {viewMode === 'search' && <SearchView />}
      {viewMode === 'archive' && <ArchiveView />}
      {viewMode === 'tagSearch' && <TagSearchView />}



    </main>
  )
}

