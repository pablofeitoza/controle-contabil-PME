'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Empresa } from '@/types'
import { useLanguage, tx } from '@/contexts/LanguageContext'

interface EmpresaSwitcherProps {
  empresas: Empresa[]
  ativa: Empresa | null
}

export default function EmpresaSwitcher({ empresas, ativa }: EmpresaSwitcherProps) {
  const { t } = useLanguage()
  const [aberto, setAberto] = useState(false)
  const [trocando, setTrocando] = useState<string | null>(null)
  const router = useRouter()

  async function trocar(id: string) {
    setTrocando(id)
    await fetch('/api/empresa/trocar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ empresa_id: id }),
    })
    setAberto(false)
    setTrocando(null)
    router.refresh()
  }

  if (empresas.length === 0) return null

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors"
        style={{ color: 'var(--muted)', background: 'color-mix(in srgb, var(--accent) 6%, transparent)' }}
      >
        <div
          className="flex items-center justify-center w-6 h-6 rounded text-white text-xs font-bold flex-none"
          style={{ background: 'var(--accent)' }}
        >
          {ativa?.nome?.[0]?.toUpperCase() ?? 'E'}
        </div>
        <span className="text-xs font-medium truncate flex-1 text-left" style={{ color: 'var(--foreground)' }}>
          {ativa?.nome ?? 'Sélectionner'}
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {aberto && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setAberto(false)} />
          <div
            className="absolute left-0 right-0 z-20 rounded-lg overflow-hidden shadow-lg"
            style={{ top: '100%', marginTop: 4, background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
          >
            {empresas.map(e => (
              <button
                key={e.id}
                type="button"
                disabled={trocando === e.id}
                onClick={() => trocar(e.id)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-sm transition-colors hover:opacity-80"
                style={{
                  background: ativa?.id === e.id ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent',
                  color: ativa?.id === e.id ? 'var(--accent)' : 'var(--foreground)',
                }}
              >
                <div className="w-5 h-5 rounded text-white text-xs font-bold flex-none flex items-center justify-center" style={{ background: 'var(--accent)', fontSize: 9 }}>
                  {e.nome[0]?.toUpperCase()}
                </div>
                <span className="truncate text-xs">{e.nome}</span>
                {ativa?.id === e.id && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="flex-none ml-auto"><polyline points="20 6 9 17 4 12" /></svg>
                )}
              </button>
            ))}
            <div style={{ borderTop: '1px solid var(--card-border)' }}>
              <a
                href="/dashboard/empresa"
                className="flex items-center gap-2 px-3 py-2.5 text-xs"
                style={{ color: 'var(--accent)', textDecoration: 'none' }}
                onClick={() => setAberto(false)}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                {t(tx.company2.addNew)}
              </a>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
