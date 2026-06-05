/**
 * MDReader Design Tokens
 * Aligned with prototype.html CSS variables and Tamagui config.
 * Used for non-Tamagui inline styles and references.
 */

export const tokens = {
  sidebarWidth: 280,

  font: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    mono: '"SF Mono", "Fira Code", "Cascadia Code", monospace',
  },

  fontSize: {
    xs: 11,
    sm: 13,
    base: 15,
    lg: 17,
    xl: 20,
    '2xl': 24,
  },

  space: {
    0: 0,
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 20,
    6: 24,
    8: 32,
  },

  radius: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
    full: 9999,
  },

  toolbarHeight: 48,
  statusbarHeight: 32,
} as const
