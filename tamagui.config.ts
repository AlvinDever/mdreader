import { createTamagui } from '@tamagui/core'
import { config as defaultConfig } from '@tamagui/config'

// MDReader Design Tokens — aligned with prototype.html
const mdreaderTokens = {
  color: {
    // Light mode
    sidebarBg: '#F8F8F7',
    sidebarHover: '#EEEEEC',
    sidebarActive: '#E4E4E1',
    contentBg: '#FFFFFF',
    contentSurface: '#FAFAF9',
    border: '#E0E0DD',
    textPrimary: '#1A1A18',
    textSecondary: '#8E8E88',
    textTertiary: '#B0B0AA',
    accent: '#3B82F6',
    accentLight: '#DBEAFE',
    highlight: '#FEF08A',
    highlightText: '#DC2626',
    danger: '#EF4444',
    success: '#22C55E',
    toolbarIcon: '#6B6B65',
    shadow: 'rgba(0, 0, 0, 0.06)',
    overlay: 'rgba(0, 0, 0, 0.3)',
    tagBg: '#F0F0ED',
    tagText: '#5C5C56',
  },

  // Dark mode overrides
  colorDark: {
    sidebarBg: '#262624',
    sidebarHover: '#323230',
    sidebarActive: '#3C3C3A',
    contentBg: '#1C1C1A',
    contentSurface: '#242422',
    border: '#3A3A38',
    textPrimary: '#EDEDEA',
    textSecondary: '#9A9A94',
    textTertiary: '#6A6A64',
    accent: '#60A5FA',
    accentLight: '#1E3A5F',
    highlight: '#854D0E',
    highlightText: '#FCA5A5',
    toolbarIcon: '#999993',
    shadow: 'rgba(0, 0, 0, 0.3)',
    overlay: 'rgba(0, 0, 0, 0.55)',
    tagBg: '#383836',
    tagText: '#AAA9A3',
  },
}

const appConfig = createTamagui({
  ...defaultConfig,
  tokens: {
    ...defaultConfig.tokens,
    color: {
      ...defaultConfig.tokens.color,
      ...mdreaderTokens.color,
    },
  },
  themes: {
    ...defaultConfig.themes,
    light: {
      ...defaultConfig.themes.light,
      background: mdreaderTokens.color.contentBg,
      color: mdreaderTokens.color.textPrimary,
    },
    dark: {
      ...defaultConfig.themes.dark,
      background: mdreaderTokens.colorDark.contentBg,
      color: mdreaderTokens.colorDark.textPrimary,
    },
  },
})

export type AppConfig = typeof appConfig
declare module '@tamagui/core' {
  interface TamaguiCustomConfig extends AppConfig {}
}

export default appConfig
