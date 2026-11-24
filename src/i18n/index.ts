import { zh } from './zh'
import { en } from './en'
import type { Dict } from './zh'

export type { Dict }

export type Lang = 'zh' | 'en'

export const dicts: Record<Lang, Dict> = { zh, en }
