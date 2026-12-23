





import { create } from 'zustand'
import { LANGUAGES, translations } from '../locales/translations'

const saved = (() => {
  try { return localStorage.getItem('qa-lang') } catch { return null }
})()
const initial = LANGUAGES.some((l) => l.code === saved) ? saved : 'so'

function applyDir(code) {
  const lang = LANGUAGES.find((l) => l.code === code) || LANGUAGES[0]
  document.documentElement.lang = code
  document.documentElement.dir = lang.dir
}

const useLangStore = create((set, get) => ({
  lang: initial,
  dir: (LANGUAGES.find((l) => l.code === initial) || LANGUAGES[0]).dir,
  setLanguage(code) {
    try { localStorage.setItem('qa-lang', code) } catch { /* ignore */ }
    applyDir(code)
    set({ lang: code, dir: (LANGUAGES.find((l) => l.code === code) || LANGUAGES[0]).dir })
  },
  t(key) {
    const { lang } = get()
    return translations[lang]?.[key] ?? translations.en?.[key] ?? key
  },
}))

applyDir(initial)
export default useLangStore

export function useT() {
  const lang = useLangStore((s) => s.lang)
  return (key) => translations[lang]?.[key] ?? translations.en?.[key] ?? key
}
