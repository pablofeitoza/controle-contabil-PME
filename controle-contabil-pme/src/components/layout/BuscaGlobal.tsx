'use client'

import { useState, useEffect, useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { buscarGlobal, type ResultadoBusca } from '@/lib/actions/busca'
import { useLanguage, tx } from '@/contexts/LanguageContext'

const ICONES: Record<ResultadoBusca['tipo'], React.ReactNode> = {
  cliente: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
  ),
  fatura: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
  ),
  transacao: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
  ),
  despesa: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
  ),
}

const LABELS: Record<ResultadoBusca['tipo'], { fr: string; en: string; pt: string }> = {
  cliente:   { fr: 'Clients',      en: 'Clients',      pt: 'Clientes' },
  fatura:    { fr: 'Factures',     en: 'Invoices',     pt: 'Faturas' },
  transacao: { fr: 'Transactions', en: 'Transactions', pt: 'Transações' },
  despesa:   { fr: 'Dépenses',     en: 'Expenses',     pt: 'Despesas' },
}

export default function BuscaGlobal() {
  const { t } = useLanguage()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [resultados, setResultados] = useState<ResultadoBusca[]>([])
  const [aberto, setAberto] = useState(false)
  const [focado, setFocado] = useState(-1)
  const [isPending, startTransition] = useTransition()
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query.length < 2) { setResultados([]); setAberto(false); return }

    debounceRef.current = setTimeout(() => {
      startTransition(async () => {
        const res = await buscarGlobal(query)
        setResultados(res)
        setAberto(res.length > 0)
        setFocado(-1)
      })
    }, 280)

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { setAberto(false); inputRef.current?.blur(); return }
    if (!aberto) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setFocado(f => Math.min(f + 1, resultados.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setFocado(f => Math.max(f - 1, 0)) }
    if (e.key === 'Enter' && focado >= 0) {
      const r = resultados[focado]
      if (r) navegar(r)
    }
  }

  function navegar(r: ResultadoBusca) {
    router.push(r.href)
    setQuery('')
    setAberto(false)
  }

  const tipos = Array.from(new Set(resultados.map(r => r.tipo))) as ResultadoBusca['tipo'][]

  return (
    <div ref={containerRef} className="relative" style={{ width: '260px' }}>
      {/* Input */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: 'var(--background)', border: '1px solid var(--card-border)' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--muted)', flexShrink: 0 }}>
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => { if (resultados.length > 0) setAberto(true) }}
          onKeyDown={handleKeyDown}
          placeholder={t(tx.common.search)}
          className="flex-1 text-sm outline-none bg-transparent"
          style={{ color: 'var(--foreground)' }}
        />
        {isPending && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="animate-spin" style={{ color: 'var(--muted)' }}>
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
          </svg>
        )}
        {query && !isPending && (
          <button onClick={() => { setQuery(''); setAberto(false) }} style={{ color: 'var(--muted)' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        )}
      </div>

      {/* Dropdown */}
      {aberto && resultados.length > 0 && (
        <div
          className="absolute top-full mt-1 w-full rounded-xl shadow-xl z-50 overflow-hidden"
          style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', left: 0, minWidth: '300px' }}
        >
          {tipos.map(tipo => {
            const grupo = resultados.filter(r => r.tipo === tipo)
            return (
              <div key={tipo}>
                <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)', background: 'var(--background)' }}>
                  {t(LABELS[tipo])}
                </div>
                {grupo.map((r, i) => {
                  const idx = resultados.indexOf(r)
                  return (
                    <button
                      key={r.id}
                      onClick={() => navegar(r)}
                      className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left transition-colors"
                      style={{
                        background: focado === idx ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : 'transparent',
                        borderTop: i > 0 ? '1px solid var(--card-border)' : undefined,
                      }}
                      onMouseEnter={() => setFocado(idx)}
                    >
                      <span className="mt-0.5 flex-shrink-0" style={{ color: 'var(--accent)' }}>
                        {ICONES[r.tipo]}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>{r.titulo}</div>
                        <div className="text-xs truncate" style={{ color: 'var(--muted)' }}>{r.subtitulo}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
