'use client'

import { useState } from 'react'
import Link from 'next/link'
import { deletarFatura, atualizarStatusFatura } from '@/lib/actions/faturas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Fatura, FaturaStatus } from '@/types'

const STATUS_COLORS: Record<FaturaStatus, string> = {
  rascunho: 'color-mix(in srgb, var(--muted) 20%, transparent)',
  enviada:  'color-mix(in srgb, #3b82f6 15%, transparent)',
  paga:     'color-mix(in srgb, var(--success) 15%, transparent)',
  vencida:  'color-mix(in srgb, var(--danger) 15%, transparent)',
}

const STATUS_TEXT: Record<FaturaStatus, string> = {
  rascunho: 'var(--muted)',
  enviada:  '#3b82f6',
  paga:     'var(--success)',
  vencida:  'var(--danger)',
}

interface Props {
  faturas: Fatura[]
}

const fmtMoney = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
const fmtData = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('fr-CA')

function diasAtraso(dataVencimento: string) {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const venc = new Date(dataVencimento + 'T00:00:00')
  return Math.floor((hoje.getTime() - venc.getTime()) / 86400000)
}

export default function FaturasClient({ faturas }: Props) {
  const { t } = useLanguage()
  const [filtro, setFiltro] = useState('todas')
  const [deletando, setDeletando] = useState<string | null>(null)
  const [atualizando, setAtualizando] = useState<string | null>(null)

  const hoje = new Date().toISOString().split('T')[0]

  const faturasProcessadas = faturas.map(f => ({
    ...f,
    status: (f.status === 'enviada' && f.data_vencimento < hoje ? 'vencida' : f.status) as FaturaStatus,
  }))

  const statusLabels: Record<FaturaStatus, string> = {
    rascunho: t(tx.invoices2.statusDraft),
    enviada:  t(tx.invoices2.statusSent),
    paga:     t(tx.invoices2.statusPaid),
    vencida:  t(tx.invoices2.statusOverdue),
  }

  const filtros = [
    { label: t(tx.invoices2.filterAll),     value: 'todas' },
    { label: t(tx.invoices2.filterDraft),   value: 'rascunho' },
    { label: t(tx.invoices2.filterSent),    value: 'enviada' },
    { label: t(tx.invoices2.filterPaid),    value: 'paga' },
    { label: t(tx.invoices2.filterOverdue), value: 'vencida' },
  ]

  const filtradas = filtro === 'todas'
    ? faturasProcessadas
    : faturasProcessadas.filter(f => f.status === filtro)

  const inadimplentes = faturasProcessadas.filter(f =>
    (f.status === 'enviada' || f.status === 'vencida') && f.data_vencimento < hoje
  )

  const totalPendente = faturasProcessadas
    .filter(f => f.status === 'enviada' || f.status === 'vencida')
    .reduce((acc, f) => acc + f.total, 0)

  const daysLabel = (dias: number) => {
    if (dias >= 30) return '30+'
    if (dias >= 15) return '15+'
    return '7+'
  }

  const handleDeletar = async (id: string) => {
    if (!confirm(t(tx.invoices2.deletConfirm))) return
    setDeletando(id)
    await deletarFatura(id)
    setDeletando(null)
  }

  const handleMarcarPaga = async (id: string) => {
    setAtualizando(id)
    await atualizarStatusFatura(id, 'paga')
    setAtualizando(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.invoices2.title)}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {totalPendente > 0 && <span>{t(tx.invoices2.toReceive)}: <span style={{ color: 'var(--foreground)', fontWeight: 600 }}>{fmtMoney(totalPendente)}</span></span>}
          </p>
        </div>
        <Link href="/dashboard/faturas/nova"
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white"
          style={{ background: 'var(--accent)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t(tx.invoices2.newBtn)}
        </Link>
      </div>

      {inadimplentes.length > 0 && (
        <div className="rounded-xl p-4" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
          <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
            {inadimplentes.length} {inadimplentes.length > 1 ? t(tx.invoices2.overdueAlertPl) : t(tx.invoices2.overdueAlert)}
          </p>
          <div className="mt-2 space-y-1">
            {inadimplentes.map(f => {
              const dias = diasAtraso(f.data_vencimento)
              return (
                <div key={f.id} className="flex items-center justify-between text-sm">
                  <span style={{ color: 'var(--danger)' }}>
                    <Link href={`/dashboard/faturas/${f.id}`} className="font-medium hover:underline">
                      {f.numero}
                    </Link>
                    {' '}— {f.clientes?.nome ?? '—'} ({daysLabel(dias)} jours)
                  </span>
                  <span style={{ color: 'var(--danger)', fontWeight: 600 }}>{fmtMoney(f.total)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        {filtros.map(f => (
          <button key={f.value} onClick={() => setFiltro(f.value)}
            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            style={{
              background: filtro === f.value ? 'var(--accent)' : 'var(--card-bg)',
              color: filtro === f.value ? '#fff' : 'var(--muted)',
              border: '1px solid var(--card-border)',
            }}>
            {f.label}
            {f.value !== 'todas' && (
              <span className="ml-1.5 text-xs opacity-70">
                {faturasProcessadas.filter(fat => fat.status === f.value).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {filtradas.length === 0 ? (
        <div className="rounded-xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
            {filtro === 'todas' ? t(tx.invoices2.noInvoices) : t(tx.invoices2.noStatus)}
          </p>
        </div>
      ) : (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colNumber)}</th>
                <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colClient)}</th>
                <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colIssued)}</th>
                <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colDue)}</th>
                <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colStatus)}</th>
                <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colTotal)}</th>
                <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colActions)}</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.map((f, i) => (
                <tr key={f.id} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'var(--background)', borderBottom: '1px solid var(--card-border)' }}>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/faturas/${f.id}`} className="font-semibold hover:underline" style={{ color: 'var(--accent)' }}>
                      {f.numero}
                    </Link>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--foreground)' }}>{f.clientes?.nome ?? '—'}</td>
                  <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>{fmtData(f.data_emissao)}</td>
                  <td className="px-4 py-3" style={{ color: f.status === 'vencida' ? 'var(--danger)' : 'var(--muted)' }}>
                    {fmtData(f.data_vencimento)}
                    {f.status === 'vencida' && (
                      <span className="ml-1 text-xs">({diasAtraso(f.data_vencimento)}j)</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium"
                      style={{ background: STATUS_COLORS[f.status], color: STATUS_TEXT[f.status] }}>
                      {statusLabels[f.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold" style={{ color: 'var(--foreground)' }}>{fmtMoney(f.total)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {(f.status === 'enviada' || f.status === 'vencida') && (
                        <button onClick={() => handleMarcarPaga(f.id)} disabled={atualizando === f.id}
                          title={t(tx.invoices2.markPaid)}
                          className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--success)' }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        </button>
                      )}
                      <Link href={`/dashboard/faturas/${f.id}`}
                        className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--muted)' }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      </Link>
                      {f.status === 'rascunho' && (
                        <button onClick={() => handleDeletar(f.id)} disabled={deletando === f.id}
                          className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--danger)' }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
