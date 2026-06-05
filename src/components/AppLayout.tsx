import React from 'react'

interface AppLayoutProps {
  children: React.ReactNode
}

const layoutStyle: React.CSSProperties = {
  display: 'flex',
  height: '100vh',
  width: '100vw',
  overflow: 'hidden',
  position: 'relative',
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div style={layoutStyle}>
      {children}
    </div>
  )
}
