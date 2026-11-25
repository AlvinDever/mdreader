import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

// Global styles: CSS reset + Design Tokens (aligned with prototype.html)
const style = document.createElement('style')
style.textContent = `
  /* ---- Reset ---- */
  *, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  html, body, #root {
    height: 100%;
    width: 100%;
    overflow: hidden;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  button {
    font-family: inherit;
    border: none;
    background: none;
    cursor: pointer;
    color: inherit;
    font-size: inherit;
  }
  input {
    font-family: inherit;
    border: none;
    outline: none;
    background: none;
    color: inherit;
    font-size: inherit;
  }
  svg {
    display: inline-block;
    vertical-align: middle;
  }

  /* ---- Design Tokens: Light Mode (default) ---- */
  :root,
  [data-theme="light"] {
    --color-sidebarBg: #F8F8F7;
    --color-sidebarHover: #EEEEEC;
    --color-sidebarActive: #E4E4E1;
    --color-contentBg: #FFFFFF;
    --color-contentSurface: #FAFAF9;
    --color-border: #E0E0DD;
    --color-textPrimary: #1A1A18;
    --color-textSecondary: #8E8E88;
    --color-textTertiary: #B0B0AA;
    --color-accent: #EA580C;
    --color-accentLight: #FFF7ED;
    --color-highlight: #FEF3C7;
    --color-highlightText: #D97706;
    --color-danger: #EF4444;
    --color-success: #22C55E;
    --color-toolbarIcon: #D97706;
    --color-shadow: rgba(0, 0, 0, 0.06);
    --color-overlay: rgba(0, 0, 0, 0.3);
    --color-tagBg: #F0F0ED;
    --color-tagText: #5C5C56;
  }

  /* ---- Design Tokens: Dark Mode ---- */
  [data-theme="dark"] {
    --color-sidebarBg: #262624;
    --color-sidebarHover: #323230;
    --color-sidebarActive: #3C3C3A;
    --color-contentBg: #1C1C1A;
    --color-contentSurface: #242422;
    --color-border: #3A3A38;
    --color-textPrimary: #EDEDEA;
    --color-textSecondary: #9A9A94;
    --color-textTertiary: #6A6A64;
    --color-accent: #FB923C;
    --color-accentLight: #431407;
    --color-highlight: #78350F;
    --color-highlightText: #FBBF24;
    --color-toolbarIcon: #FBBF24;
    --color-shadow: rgba(0, 0, 0, 0.3);
    --color-overlay: rgba(0, 0, 0, 0.55);
    --color-tagBg: #383836;
    --color-tagText: #AAA9A3;
  }

  /* ---- Background transition ---- */
  body {
    background: var(--color-contentBg);
    color: var(--color-textPrimary);
    transition: background 250ms ease, color 250ms ease;
  }

  /* ---- Scrollbar ---- */
  ::-webkit-scrollbar {
    width: 4px;
    height: 4px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: var(--color-border);
    border-radius: 9999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: var(--color-textTertiary);
  }
`
document.head.appendChild(style)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
