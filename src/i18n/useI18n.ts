import { useApp } from '../context/AppContext'
import { dicts } from './index'

/** Returns the active dictionary plus the language toggle. */
export function useI18n() {
  const { lang, toggleLang } = useApp()
  return { lang, toggleLang, t: dicts[lang] }
}
