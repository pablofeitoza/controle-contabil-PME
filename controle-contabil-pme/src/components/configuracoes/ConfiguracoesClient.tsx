'use client'

import { useLanguage, tx } from '@/contexts/LanguageContext'
import { useTheme } from '@/contexts/ThemeContext'
import { LANG_LABELS } from '@/lib/i18n'
import type { Lang } from '@/lib/i18n'

interface ConfiguracoesClientProps {
  email: string | undefined
  userId: string | undefined
  criadoEm: string | undefined
}

export default function ConfiguracoesClient({ email, userId, criadoEm }: ConfiguracoesClientProps) {
  const { t, lang, setLang } = useLanguage()
  const { theme, toggleTheme } = useTheme()

  const dataFormatada = criadoEm
    ? new Date(criadoEm).toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.settings.title)}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{t(tx.settings.langSubtitle)}</p>
      </div>

      {/* Aparência — Dark Mode */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div>
          <h2 className="text-base font-semibold mb-0.5" style={{ color: 'var(--foreground)' }}>{t(tx.settings.appearance)}</h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.settings.appearanceSubtitle)}</p>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--accent)' }}>
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--warning)' }}>
                <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
            )}
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {theme === 'dark' ? t(tx.settings.darkMode) : t(tx.settings.lightMode)}
              </p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {theme === 'dark'
                  ? (lang === 'fr' ? 'Interface en mode sombre' : lang === 'en' ? 'Interface in dark mode' : 'Interface em modo escuro')
                  : (lang === 'fr' ? 'Interface en mode clair' : lang === 'en' ? 'Interface in light mode' : 'Interface em modo claro')
                }
              </p>
            </div>
          </div>
          {/* Toggle pill */}
          <button
            onClick={toggleTheme}
            role="switch"
            aria-checked={theme === 'dark'}
            className="relative inline-flex h-7 w-12 flex-shrink-0 rounded-full transition-colors duration-200 ease-in-out focus:outline-none"
            style={{ background: theme === 'dark' ? 'var(--accent)' : 'var(--card-border)' }}
          >
            <span
              className="pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-lg transition duration-200 ease-in-out"
              style={{
                background: 'white',
                margin: '4px',
                transform: theme === 'dark' ? 'translateX(20px)' : 'translateX(0)',
              }}
            />
          </button>
        </div>
      </div>

      {/* Langue */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div>
          <h2 className="text-base font-semibold mb-0.5" style={{ color: 'var(--foreground)' }}>{t(tx.settings.language)}</h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.settings.langSubtitle)}</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          {(Object.entries(LANG_LABELS) as [Lang, string][]).map(([code, label]) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all"
              style={{
                background: lang === code ? 'var(--accent)' : 'var(--background)',
                color: lang === code ? 'white' : 'var(--muted)',
                border: `1px solid ${lang === code ? 'var(--accent)' : 'var(--card-border)'}`,
                boxShadow: lang === code ? '0 2px 8px color-mix(in srgb, var(--accent) 30%, transparent)' : 'none',
              }}
            >
              <span style={{ fontSize: 16 }}>
                {code === 'fr' ? '🇫🇷' : code === 'en' ? '🇨🇦' : '🇧🇷'}
              </span>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Informações da conta */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.settings.account)}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.settings.email)}</p>
            <p className="text-sm" style={{ color: 'var(--foreground)' }}>{email ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>ID</p>
            <p className="text-sm font-mono truncate" style={{ color: 'var(--muted)' }}>{userId ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>
              {lang === 'fr' ? 'Membre depuis' : lang === 'en' ? 'Member since' : 'Membro desde'}
            </p>
            <p className="text-sm" style={{ color: 'var(--foreground)' }}>{dataFormatada}</p>
          </div>
        </div>
      </div>

      {/* Informações fiscais */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.settings.taxRates)}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'GST', valor: '5%' },
            { label: 'QST', valor: '9,975%' },
            { label: 'QPP', valor: '6,4%' },
            { label: 'EI', valor: '1,834%' },
            { label: 'QPIP', valor: '0,692%' },
            { label: 'FSS', valor: '4,26%' },
            { label: 'Km (CRA)', valor: '$0,72/km' },
          ].map(item => (
            <div key={item.label} className="rounded-lg p-3" style={{ background: 'var(--background)', border: '1px solid var(--card-border)' }}>
              <p className="text-xs mb-1" style={{ color: 'var(--muted)' }}>{item.label}</p>
              <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{item.valor}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Integrações futuras */}
      <div className="rounded-xl p-6 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
          {lang === 'fr' ? 'Intégrations' : lang === 'en' ? 'Integrations' : 'Integrações'}
        </h2>
        {[
          { nome: 'QuickBooks Online', descricao: { fr: 'Exportation automatique de transactions et rapports.', en: 'Automatic export of transactions and reports.', pt: 'Exportação automática de transações e relatórios.' } },
          { nome: 'Flinks', descricao: { fr: 'Importation automatique des relevés bancaires.', en: 'Automatic import of bank statements.', pt: 'Importação automática de extratos bancários.' } },
          { nome: 'Wagepoint', descricao: { fr: 'Synchronisation de la paie.', en: 'Payroll synchronization.', pt: 'Sincronização de folha de pagamento.' } },
          { nome: 'Google Calendar', descricao: { fr: 'Synchronisation bidirectionnelle des événements fiscaux.', en: 'Two-way sync of tax events.', pt: 'Sincronização bidirecional de eventos fiscais.' } },
        ].map(item => (
          <div key={item.nome} className="flex items-center justify-between py-3" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{item.nome}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{item.descricao[lang]}</p>
            </div>
            <span className="text-xs px-2 py-1 rounded-full" style={{ background: 'color-mix(in srgb, var(--muted) 12%, transparent)', color: 'var(--muted)' }}>
              {lang === 'fr' ? 'Bientôt' : lang === 'en' ? 'Coming soon' : 'Em breve'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
