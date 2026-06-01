'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { type Lang, DEFAULT_LANG, LANG_STORAGE_KEY, translations } from '@/lib/i18n'

interface LanguageContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (entry: { fr: string; en: string; pt: string }) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: DEFAULT_LANG,
  setLang: () => {},
  t: (entry) => entry[DEFAULT_LANG],
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG)

  useEffect(() => {
    const stored = localStorage.getItem(LANG_STORAGE_KEY) as Lang | null
    if (stored && ['fr', 'en', 'pt'].includes(stored)) setLangState(stored)
  }, [])

  function setLang(l: Lang) {
    setLangState(l)
    localStorage.setItem(LANG_STORAGE_KEY, l)
  }

  const t = (entry: { fr: string; en: string; pt: string }) => entry[lang]

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}

// Re-export translations for convenience in components
export { translations as tx }

// Translates a preset category name (stored as French in DB) to the active language.
// Falls back to the raw name if not found (handles user-created categories).
export function translateCategoria(nome: string, lang: Lang): string {
  const entry = (translations.categoryNames as Record<string, { fr: string; en: string; pt: string }>)[nome]
  return entry ? entry[lang] : nome
}
