'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/contexts/LanguageContext'

interface Props {
  temConta: boolean
  temCliente: boolean
  temFatura: boolean
}

const LABELS = {
  titulo:     { fr: 'Premiers pas',             en: 'Getting started',           pt: 'Primeiros passos' },
  subtitulo:  { fr: 'Complétez ces étapes pour bien démarrer.', en: 'Complete these steps to get started.', pt: 'Conclua estas etapas para começar.' },
  empresa:    { fr: 'Entreprise configurée',     en: 'Company configured',         pt: 'Empresa configurada' },
  conta:      { fr: 'Ajouter un compte bancaire', en: 'Add a bank account',        pt: 'Adicionar conta bancária' },
  cliente:    { fr: 'Créer un premier client',   en: 'Create a first client',      pt: 'Criar um primeiro cliente' },
  fatura:     { fr: 'Émettre une première facture', en: 'Issue a first invoice',   pt: 'Emitir uma primeira fatura' },
  dispensar:  { fr: 'Masquer',                   en: 'Dismiss',                    pt: 'Dispensar' },
}

export default function OnboardingChecklist({ temConta, temCliente, temFatura }: Props) {
  const { t } = useLanguage()
  const [dispensado, setDispensado] = useState(false)

  // Só mostra se ainda há itens pendentes
  if (dispensado || (temConta && temCliente && temFatura)) return null

  const etapas = [
    { label: t(LABELS.empresa), feito: true,       href: '/dashboard/empresa' },
    { label: t(LABELS.conta),   feito: temConta,   href: '/dashboard/contas' },
    { label: t(LABELS.cliente), feito: temCliente, href: '/dashboard/clientes' },
    { label: t(LABELS.fatura),  feito: temFatura,  href: '/dashboard/faturas/nova' },
  ]

  const concluidas = etapas.filter(e => e.feito).length
  const progresso = Math.round((concluidas / etapas.length) * 100)

  return (
    <div
      className="rounded-xl p-5 mb-6"
      style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(LABELS.titulo)}
            </h3>
            <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
              {concluidas}/{etapas.length}
            </span>
          </div>
          <p className="text-xs mb-3" style={{ color: 'var(--muted)' }}>{t(LABELS.subtitulo)}</p>

          {/* Barra de progresso */}
          <div className="h-1.5 rounded-full mb-4 overflow-hidden" style={{ background: 'var(--card-border)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progresso}%`, background: 'var(--accent)' }}
            />
          </div>

          {/* Etapas */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {etapas.map((etapa) => (
              etapa.feito ? (
                <div
                  key={etapa.label}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium"
                  style={{ background: 'color-mix(in srgb, var(--success) 10%, transparent)', color: 'var(--success)' }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                  <span className="truncate">{etapa.label}</span>
                </div>
              ) : (
                <Link
                  key={etapa.label}
                  href={etapa.href}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-opacity hover:opacity-70"
                  style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)', border: '1px dashed color-mix(in srgb, var(--accent) 40%, transparent)' }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  <span className="truncate">{etapa.label}</span>
                </Link>
              )
            ))}
          </div>
        </div>

        <button
          onClick={() => setDispensado(true)}
          className="flex-shrink-0 p-1 rounded hover:opacity-70 text-xs"
          style={{ color: 'var(--muted)' }}
          title={t(LABELS.dispensar)}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
  )
}
