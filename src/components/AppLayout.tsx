import React from 'react'
import { StatusBar } from './StatusBar'

interface AppLayoutProps {
  children: React.ReactNode
}

const layoutStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100vh',
  width: '100vw',
  overflow: 'hidden',
  position: 'relative',
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  flex: 1,
  minHeight: 0,
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div style={layoutStyle}>
      <div style={rowStyle}>
        {children}
      </div>
      <StatusBar />
    </div>
  )
}
