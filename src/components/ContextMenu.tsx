import { createContext, useContext, useState, useCallback, type ReactNode, type ReactElement } from 'react'
import { tokens } from '../styles/tokens'

export interface ContextMenuItem {
  label: string
  icon?: ReactElement
  action: () => void
  danger?: boolean
  disabled?: boolean
}

interface MenuState {
  items: ContextMenuItem[]
  x: number
  y: number
}

interface ContextMenuCtx {
  show: (items: ContextMenuItem[], x: number, y: number) => void
  hide: () => void
}

const Ctx = createContext<ContextMenuCtx | null>(null)

export function useContextMenu() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useContextMenu must be used within <ContextMenuProvider>')
  return ctx
}

export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [menuState, setMenuState] = useState<MenuState | null>(null)

  const show = useCallback((items: ContextMenuItem[], x: number, y: number) => {
    setMenuState({ items, x, y })
  }, [])

  const hide = useCallback(() => {
    setMenuState(null)
  }, [])

  return (
    <Ctx.Provider value={{ show, hide }}>
      {children}
      {menuState && (
        <div
          onClick={hide}
          onContextMenu={e => { e.preventDefault(); hide() }}
          style={{ position: 'fixed', inset: 0, zIndex: 399 }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: menuState.x,
              top: menuState.y,
              zIndex: 400,
              background: 'var(--color-contentBg)',
              border: '1px solid var(--color-border)',
              borderRadius: tokens.radius.md,
              boxShadow: '0 4px 16px var(--color-shadow)',
              padding: 4,
              minWidth: 160,
            }}
          >
            {menuState.items.map((item, i) => (
              <button
                key={i}
                disabled={item.disabled}
                onClick={() => {
                  hide()
                  item.action()
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '8px 12px',
                  borderRadius: tokens.radius.sm,
                  fontSize: tokens.fontSize.sm,
                  fontFamily: 'inherit',
                  color: item.danger
                    ? 'var(--color-danger)'
                    : item.disabled
                      ? 'var(--color-textTertiary)'
                      : 'var(--color-textPrimary)',
                  cursor: item.disabled ? 'default' : 'pointer',
                  background: 'none', border: 'none',
                  textAlign: 'left',
                  opacity: item.disabled ? 0.5 : 1,
                  transition: 'background 150ms ease',
                }}
                onMouseEnter={e => {
                  if (!item.disabled) e.currentTarget.style.background = 'var(--color-sidebarHover)'
                }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
              >
                {item.icon && <span style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{item.icon}</span>}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}
