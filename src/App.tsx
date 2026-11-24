import { useEffect, useRef } from 'react'
import { TamaguiProvider } from '@tamagui/core'
import config from '../tamagui.config'
import { useDarkMode } from './hooks/useDarkMode'
import { AppProvider, useApp } from './context/AppContext'
import { AppLayout } from './components/AppLayout'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ContextMenuProvider } from './components/ContextMenu'
import { Sidebar } from './components/Sidebar'
import { MainContent } from './components/MainContent'
import { tokens } from './styles/tokens'
import { useI18n } from './i18n/useI18n'

function AppInner() {
  const { theme, toggle } = useDarkMode()
  const app = useApp()
  const { t } = useI18n()
  const appRef = useRef(app)
  useEffect(() => {
    appRef.current = app
  })

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      const ctx = appRef.current

      if (mod && e.key === 'k') {
        e.preventDefault()
        if (ctx.viewMode === 'search') ctx.setViewMode('editor')
        else ctx.setViewMode('search')
      }
      if (mod && e.key === 'j') {
        e.preventDefault()
        toggle()
      }
      if (mod && e.key === 's') {
        e.preventDefault()
        ctx.saveFile()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggle])

  const {
    showNewFolderDialog, newFolderName, newFolderParentPath, setNewFolderName,
    confirmCreateFolder, cancelCreateFolder,
  } = app

  return (
    <TamaguiProvider config={config} defaultTheme={theme}>
      <ErrorBoundary>
        <ContextMenuProvider>
          <AppLayout>
            <Sidebar
              isDark={theme === 'dark'}
              onToggleDarkMode={toggle}
            />
            <MainContent />
          </AppLayout>
        </ContextMenuProvider>
      </ErrorBoundary>

      {/* New folder dialog */}
      {showNewFolderDialog && (
        <div onClick={cancelCreateFolder} style={{
          position: 'fixed', inset: 0, background: 'var(--color-overlay)', zIndex: 500,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl,
            boxShadow: '0 16px 40px var(--color-shadow)',
            padding: 24, minWidth: 300, maxWidth: 400,
          }}>
            <h3 style={{ margin: '0 0 4px', fontSize: tokens.fontSize.lg, fontWeight: 600, color: 'var(--color-textPrimary)', textAlign: 'center' }}>
              {t.app.dialogTitle}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', textAlign: 'center' }}>
              {t.app.location}: {newFolderParentPath ? newFolderParentPath : '/'}
            </p>
            <input
              autoFocus
              value={newFolderName}
              onChange={e => setNewFolderName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') { e.preventDefault(); confirmCreateFolder() }
                else if (e.key === 'Escape') { e.preventDefault(); cancelCreateFolder() }
              }}
              placeholder={t.app.folderNamePlaceholder}
              style={{
                width: '100%', padding: '10px 12px', fontSize: tokens.fontSize.sm,
                color: 'var(--color-textPrimary)', background: 'var(--color-contentSurface)',
                border: '1px solid var(--color-border)', borderRadius: tokens.radius.md,
                outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20 }}>
              <button onClick={cancelCreateFolder} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 500, cursor: 'pointer', background: 'transparent',
                color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
              }}>{t.common.cancel}</button>
              <button onClick={confirmCreateFolder} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 600, cursor: 'pointer', background: 'var(--color-accent)',
                color: '#FFF', border: 'none', fontFamily: 'inherit',
              }}>{t.common.confirm}</button>
            </div>
          </div>
        </div>
      )}
    </TamaguiProvider>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  )
}
