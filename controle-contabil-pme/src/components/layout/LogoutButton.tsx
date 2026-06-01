'use client'

import { useLanguage, tx } from '@/contexts/LanguageContext'
import { logout } from '@/lib/actions/auth'

export default function LogoutButton() {
  const { t } = useLanguage()

  return (
    <form action={logout as unknown as string}>
      <button
        type="submit"
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors hover:opacity-80"
        style={{ color: 'var(--muted)', border: '1px solid var(--card-border)' }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span className="hidden sm:inline">{t(tx.header.logout)}</span>
      </button>
    </form>
  )
}
