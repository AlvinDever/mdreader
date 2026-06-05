import { useApp } from '../context/AppContext'
import { Editor } from './Editor'
import { SearchView } from './SearchView'
import { ArchiveView } from './ArchiveView'
import { TagSearchView } from './TagSearchView'
import { tokens } from '../styles/tokens'

export function MainContent() {
  const {
    viewMode, setViewMode,
    currentFilePath,
    currentFileContent,
    createNewFile,
    isDirty, saveFile,
  } = useApp()

  const wordCount = currentFileContent ? currentFileContent.length : 0
  const lineCount = currentFileContent ? currentFileContent.split('\n').length : 0

  return (
    <main style={{
      flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0,
      background: 'var(--color-contentBg)', transition: 'background 250ms ease',
    }}>
      {/* Top Bar */}
      <div style={{
        height: tokens.toolbarHeight, display: 'flex', alignItems: 'center', gap: 12,
        padding: '0 20px', borderBottom: '1px solid var(--color-border)',
      }}>
        {/* Back button for sub-views */}
        {viewMode !== 'editor' && (
          <button onClick={() => setViewMode('editor')} style={{
            padding: '4px 12px', borderRadius: 6, border: '1px solid var(--color-border)',
            cursor: 'pointer', fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)',
            background: 'none', fontFamily: 'inherit',
          }}>← 返回</button>
        )}

        <span style={{ fontSize: tokens.fontSize.base, fontWeight: 500, color: 'var(--color-textPrimary)' }}>
          {viewMode === 'search' ? '搜索文件' :
           viewMode === 'archive' ? '📦 搜索归档' :
           viewMode === 'tagSearch' ? '🔖 标签搜索' :
           currentFilePath ? '文档浏览/编辑' : 'MDReader'}
        </span>
        {viewMode === 'editor' && currentFilePath && (
          <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
            {currentFilePath}
          </span>
        )}
        <span style={{ flex: 1 }} />
      </div>

      {/* Content area — switches based on viewMode */}
      {viewMode === 'editor' && !currentFilePath && (
        /* Welcome page */
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 16,
        }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="100px" height="100px" viewBox="0 0 15 15" fill="none">
<path fill-rule="evenodd" clip-rule="evenodd" d="M0 3.5C0 2.67157 0.671573 2 1.5 2H13.5C14.3284 2 15 2.67157 15 3.5V11.5C15 12.3284 14.3284 13 13.5 13H1.5C0.671574 13 0 12.3284 0 11.5V3.5ZM10 5V8.29289L8.85359 7.14648L8.14648 7.85359L10.1465 9.85359C10.3417 10.0489 10.6583 10.0489 10.8536 9.85359L12.8536 7.85359L12.1465 7.14648L11 8.29297V5H10ZM2.85355 5.14646C2.71055 5.00346 2.4955 4.96068 2.30866 5.03807C2.12182 5.11547 2 5.29778 2 5.50001V10H3V6.70712L4.5 8.20712L6 6.70712V10H7V5.50001C7 5.29778 6.87818 5.11547 6.69134 5.03807C6.5045 4.96068 6.28945 5.00346 6.14645 5.14646L4.5 6.79291L2.85355 5.14646Z" fill="#464545" />
</svg>
          
          <h1 style={{ fontSize: tokens.fontSize.xl, fontWeight: 600, color: 'var(--color-textSecondary)', margin: 0 }}>
            MDReader
          </h1>
          <p style={{ fontSize: tokens.fontSize.sm, color: 'var(--color-textTertiary)', margin: 0 }}>
            本地优先的 Markdown 文件管理器
          </p>
          <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
            {[
              { label: '新建文件', icon: 'new' },
              { label: '搜索 (Ctrl+K)', icon: 'search' },
              { label: '打开文件夹', icon: 'folder' },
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
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
                  {item.icon === 'new' && (
                    <>
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" />
                    </>
                  )}
                  {item.icon === 'search' && (
                    <>
                      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </>
                  )}
                  {item.icon === 'folder' && (
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  )}
                </svg>
                <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textSecondary)' }}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'editor' && currentFilePath && <Editor />}
      {viewMode === 'search' && <SearchView />}
      {viewMode === 'archive' && <ArchiveView />}
      {viewMode === 'tagSearch' && <TagSearchView />}

      {/* Status bar */}
      <div style={{
        height: tokens.statusbarHeight, display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', padding: '0 16px', fontSize: tokens.fontSize.xs,
        color: 'var(--color-textTertiary)', borderTop: '1px solid var(--color-border)',
        background: 'var(--color-contentBg)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{
            width: 6, height: 6, borderRadius: tokens.radius.full, display: 'inline-block',
            backgroundColor: currentFilePath
              ? (isDirty ? 'var(--color-accent)' : 'var(--color-success)')
              : 'var(--color-textTertiary)',
          }} />
          {currentFilePath ? (
            <span
              onClick={() => isDirty && saveFile()}
              style={{
                cursor: isDirty ? 'pointer' : 'default',
                color: isDirty ? 'var(--color-accent)' : 'var(--color-textTertiary)',
              }}
            >{isDirty ? '● 未保存' : '✓ 已保存'}</span>
          ) : (
            <span>就绪</span>
          )}
          <span>Markdown</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span>UTF-8</span>
          <span>行 {lineCount}, 列 1</span>
          <span>{wordCount > 1024 ? `${(wordCount / 1024).toFixed(1)} KB` : `${wordCount} B`}</span>
        </div>
      </div>

    </main>
  )
}

