import { Component, type ErrorInfo, type ReactNode } from 'react'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { AlertOctagon } from 'lucide-react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  error: Error | null
}

const styles = {
  container: {
    flex: 1, display: 'flex', flexDirection: 'column' as const,
    alignItems: 'center', justifyContent: 'center',
    gap: 16, padding: 40,
    background: 'var(--color-contentBg)',
  },
  icon: {
    fontSize: 48, lineHeight: 1,
  },
  title: {
    fontSize: tokens.fontSize.lg, fontWeight: 600,
    color: 'var(--color-textPrimary)', margin: 0,
  },
  message: {
    fontSize: tokens.fontSize.sm,
    color: 'var(--color-textSecondary)', margin: 0,
    textAlign: 'center' as const,
    maxWidth: 420, lineHeight: 1.6,
  },
  detail: {
    fontSize: tokens.fontSize.xs,
    color: 'var(--color-textTertiary)', fontFamily: 'monospace',
    padding: 12, borderRadius: 8,
    background: 'var(--color-sidebarHover)',
    maxWidth: '100%', overflow: 'auto',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-all' as const,
  },
  button: {
    padding: '8px 24px', borderRadius: 6, fontSize: tokens.fontSize.sm,
    fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit',
    background: 'var(--color-accent)', color: '#FFF', border: 'none',
    transition: 'opacity 150ms ease',
  },
}

function ErrorFallback({ error, onReset }: { error: Error; onReset: () => void }) {
  const { t } = useI18n()
  return (
    <div style={styles.container}>
      <div style={styles.icon}><AlertOctagon size={48} strokeWidth={1.5} /></div>
      <h2 style={styles.title}>{t.error.title}</h2>
      <p style={styles.message}>{error.message || t.error.unknown}</p>
      <div style={styles.detail}>{error.stack}</div>
      <button style={styles.button} onClick={onReset}>
        {t.error.retry}
      </button>
    </div>
  )
}

/**
 * ErrorBoundary — catches render errors and shows a fallback UI.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  handleReset = () => {
    this.setState({ error: null })
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback

      const err = this.state.error

      return <ErrorFallback error={err} onReset={this.handleReset} />
    }

    return this.props.children
  }
}
