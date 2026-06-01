'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/contexts/LanguageContext'

export interface Notificacao {
  id: string
  tipo: 'fatura_vencida' | 'gst_prazo' | 'saldo_baixo'
  titulo: string
  subtitulo: string
  href: string
  urgente: boolean
}

interface Props {
  notificacoes: Notificacao[]
}

const CORES: Record<Notificacao['tipo'], string> = {
  fatura_vencida: '#ef4444',
  gst_prazo:      '#f59e0b',
  saldo_baixo:    '#f59e0b',
}

const ICONES: Record<Notificacao['tipo'], React.ReactNode> = {
  fatura_vencida: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="17" x2="12" y2="12"/><line x1="12" y1="9" x2="12.01" y2="9"/></svg>
  ),
  gst_prazo: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
  ),
  saldo_baixo: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
  ),
}

const LABELS = {
  semNotificacoes: { fr: 'Aucune nouvelle notification', en: 'No new notifications', pt: 'Nenhuma notificação' },
  verCalendario:   { fr: 'Voir le calendrier',           en: 'View calendar',          pt: 'Ver calendário' },
  notificacoes:    { fr: 'Notifications',                en: 'Notifications',           pt: 'Notificações' },
}

export default function NotificacoesDropdown({ notificacoes }: Props) {
  const { t } = useLanguage()
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const total = notificacoes.length

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setAberto(v => !v)}
        className="relative p-2 rounded-lg transition-colors hover:opacity-80"
        style={{ color: 'var(--muted)' }}
        aria-label={t(LABELS.notificacoes)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {total > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4 h-4 rounded-full text-white"
            style={{ background: 'var(--danger)', fontSize: 9, fontWeight: 700 }}
          >
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>

      {aberto && (
        <div
          className="absolute right-0 top-full mt-2 rounded-xl shadow-xl z-50 overflow-hidden"
          style={{ width: '320px', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <span className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(LABELS.notificacoes)}
            </span>
            {total > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{ background: 'var(--danger)' }}>
                {total}
              </span>
            )}
          </div>

          {/* Lista */}
          {notificacoes.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-2" style={{ color: 'var(--muted)' }}>
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(LABELS.semNotificacoes)}</p>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {notificacoes.map((n, i) => (
                <Link
                  key={n.id}
                  href={n.href}
                  onClick={() => setAberto(false)}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:opacity-80"
                  style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}
                >
                  <span
                    className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mt-0.5"
                    style={{ background: `color-mix(in srgb, ${CORES[n.tipo]} 15%, transparent)`, color: CORES[n.tipo] }}
                  >
                    {ICONES[n.tipo]}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{n.titulo}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{n.subtitulo}</p>
                  </div>
                  {n.urgente && (
                    <span className="flex-shrink-0 w-2 h-2 rounded-full mt-1.5" style={{ background: CORES[n.tipo] }} />
                  )}
                </Link>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="px-4 py-2.5" style={{ borderTop: '1px solid var(--card-border)' }}>
            <Link
              href="/dashboard/calendario"
              onClick={() => setAberto(false)}
              className="text-xs font-medium hover:opacity-70"
              style={{ color: 'var(--accent)' }}
            >
              {t(LABELS.verCalendario)} →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
