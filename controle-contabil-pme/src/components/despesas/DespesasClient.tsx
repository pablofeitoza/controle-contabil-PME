'use client'

import { useState } from 'react'
import { deletarDespesa, deletarReembolso, atualizarStatusReembolso } from '@/lib/actions/despesas'
import DespesaModal from './DespesaModal'
import ReembolsoModal from './ReembolsoModal'
import OCRReciboModal from './OCRReciboModal'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { Despesa, Reembolso, Categoria, Conta, Funcionario } from '@/types'

type Aba = 'despesas' | 'reembolsos'

interface DespesasClientProps {
  despesas: Despesa[]
  reembolsos: Reembolso[]
  categorias: Categoria[]
  contas: Conta[]
  funcionarios: Funcionario[]
}

const BADGE_REEMBOLSO: Record<string, { bg: string; color: string }> = {
  pendente:  { bg: 'color-mix(in srgb, #eab308 15%, transparent)', color: '#eab308' },
  aprovado:  { bg: 'color-mix(in srgb, #3b82f6 15%, transparent)', color: '#3b82f6' },
  rejeitado: { bg: 'color-mix(in srgb, #ef4444 15%, transparent)', color: '#ef4444' },
  pago:      { bg: 'color-mix(in srgb, #22c55e 15%, transparent)', color: '#22c55e' },
}

const BADGE_DESPESA_STATUS: Record<string, { bg: string; color: string }> = {
  pago:    { bg: 'color-mix(in srgb, #22c55e 15%, transparent)', color: '#22c55e' },
  pendente:{ bg: 'color-mix(in srgb, #eab308 15%, transparent)', color: '#eab308' },
}

const BADGE_TIPO: Record<string, { bg: string; color: string }> = {
  fixa:          { bg: 'color-mix(in srgb, #6366f1 15%, transparent)', color: '#6366f1' },
  variavel:      { bg: 'color-mix(in srgb, #64748b 15%, transparent)', color: '#94a3b8' },
  quilometragem: { bg: 'color-mix(in srgb, #f97316 15%, transparent)', color: '#f97316' },
}

export default function DespesasClient({ despesas, reembolsos, categorias, contas, funcionarios }: DespesasClientProps) {
  const { t, lang } = useLanguage()
  const [aba, setAba] = useState<Aba>('despesas')
  const [modalDespesa, setModalDespesa] = useState(false)
  const [modalReembolso, setModalReembolso] = useState(false)
  const [despesaSelecionada, setDespesaSelecionada] = useState<Despesa | null>(null)
  const [reembolsoSelecionado, setReembolsoSelecionado] = useState<Reembolso | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [modalOCR, setModalOCR] = useState(false)

  const tipoLabels: Record<string, string> = {
    fixa:          t(tx.expenses2.typeFixed),
    variavel:      t(tx.expenses2.typeVar),
    quilometragem: t(tx.expenses2.typeKm),
  }

  const despStatusLabels: Record<string, string> = {
    pago:    t(tx.expenses2.statusPaid),
    pendente:t(tx.expenses2.statusPend),
  }

  const reimbLabels: Record<string, string> = {
    pendente:  t(tx.expenses2.reimbPend),
    aprovado:  t(tx.expenses2.reimbAppr),
    rejeitado: t(tx.expenses2.reimbRej),
    pago:      t(tx.expenses2.reimbPaid),
  }

  const totalDespesas = despesas.reduce((s, d) => s + d.valor, 0)
  const totalReembolsosPendentes = reembolsos.filter(r => r.status === 'pendente' || r.status === 'aprovado').reduce((s, r) => s + r.valor, 0)

  const despesasFiltradas = despesas.filter(d =>
    d.descricao.toLowerCase().includes(busca.toLowerCase())
  )

  const reembolsosFiltrados = reembolsos.filter(r =>
    r.descricao.toLowerCase().includes(busca.toLowerCase()) ||
    r.funcionarios?.nome.toLowerCase().includes(busca.toLowerCase())
  )

  async function handleDeletarDespesa(id: string) {
    if (!confirm(t(tx.expenses2.confirmDel))) return
    setExcluindo(id)
    setErro(null)
    const res = await deletarDespesa(id)
    if (res.error) setErro(res.error)
    setExcluindo(null)
  }

  async function handleDeletarReembolso(id: string) {
    if (!confirm(t(tx.expenses2.confirmDelR))) return
    setExcluindo(id)
    setErro(null)
    const res = await deletarReembolso(id)
    if (res.error) setErro(res.error)
    setExcluindo(null)
  }

  async function handleAtualizarStatus(id: string, status: string) {
    setErro(null)
    const res = await atualizarStatusReembolso(id, status)
    if (res.error) setErro(res.error)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
            {t(tx.expenses2.title)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {aba === 'despesas' && (
            <button
              onClick={() => setModalOCR(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)', background: 'var(--card-bg)' }}
              title="IA"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              IA
            </button>
          )}
          <button
            onClick={() => {
              if (aba === 'despesas') { setDespesaSelecionada(null); setModalDespesa(true) }
              else { setReembolsoSelecionado(null); setModalReembolso(true) }
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
            style={{ background: 'var(--accent)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            {aba === 'despesas' ? t(tx.expenses2.newBtn) : t(tx.expenses2.newReimb)}
          </button>
        </div>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>
            {t(tx.expenses2.totalCard)}
          </p>
          <p className="text-2xl font-bold" style={{ color: '#ef4444' }}>
            ${totalDespesas.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {despesas.length} {despesas.length !== 1 ? t(tx.expenses2.records) : t(tx.expenses2.record)}
          </p>
        </div>
        <div className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>
            {t(tx.expenses2.reimbCard)}
          </p>
          <p className="text-2xl font-bold" style={{ color: '#eab308' }}>
            ${totalReembolsosPendentes.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
            {reembolsos.filter(r => r.status === 'pendente').length} {t(tx.expenses2.pending)}
          </p>
        </div>
      </div>

      {/* Abas */}
      <div style={{ borderBottom: '1px solid var(--card-border)' }}>
        <div className="flex gap-6">
          {(['despesas', 'reembolsos'] as Aba[]).map(a => (
            <button
              key={a}
              onClick={() => setAba(a)}
              className="pb-3 text-sm font-medium transition-colors"
              style={{
                color: aba === a ? 'var(--accent)' : 'var(--muted)',
                borderBottom: aba === a ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              {a === 'despesas' ? t(tx.expenses2.tabExpenses) : t(tx.expenses2.tabReimb)}
              <span className="ml-2 px-1.5 py-0.5 rounded text-xs" style={{ background: 'color-mix(in srgb, var(--muted) 15%, transparent)' }}>
                {a === 'despesas' ? despesas.length : reembolsos.length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--muted)' }}>
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          placeholder={t(tx.expenses2.searchPh)}
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-lg text-sm"
          style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
        />
      </div>

      {erro && (
        <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)' }}>
          {erro}
        </div>
      )}

      {/* Tabela Despesas */}
      {aba === 'despesas' && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          {despesasFiltradas.length === 0 ? (
            <div className="py-16 text-center" style={{ background: 'var(--card-bg)' }}>
              <svg className="mx-auto mb-3" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" />
              </svg>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                {busca ? t(tx.expenses2.noResults) : t(tx.expenses2.noExpenses)}
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                  {[t(tx.expenses2.colDate), t(tx.expenses2.colDesc), t(tx.expenses2.colType), t(tx.expenses2.colCat), t(tx.expenses2.colStatus), t(tx.expenses2.colAmount), ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {despesasFiltradas.map((d, i) => {
                  const tipo = BADGE_TIPO[d.tipo] ?? BADGE_TIPO.variavel
                  const status = BADGE_DESPESA_STATUS[d.status] ?? BADGE_DESPESA_STATUS.pago
                  return (
                    <tr
                      key={d.id}
                      style={{
                        background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))',
                        borderBottom: '1px solid var(--card-border)',
                      }}
                    >
                      <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>
                        {new Date(d.data + 'T12:00:00').toLocaleDateString('fr-CA')}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{d.descricao}</p>
                        {d.funcionarios && <p className="text-xs" style={{ color: 'var(--muted)' }}>{d.funcionarios.nome}</p>}
                        {d.tipo === 'quilometragem' && d.km && (
                          <p className="text-xs" style={{ color: 'var(--muted)' }}>{d.km} km × ${d.taxa_km}/km</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ background: tipo.bg, color: tipo.color }}>
                          {tipoLabels[d.tipo] ?? t(tx.expenses2.typeVar)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>
                        {d.categorias ? (
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full" style={{ background: d.categorias.cor }} />
                            {translateCategoria(d.categorias.nome, lang)}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ background: status.bg, color: status.color }}>
                          {despStatusLabels[d.status] ?? t(tx.expenses2.statusPaid)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold" style={{ color: '#ef4444' }}>
                        ${d.valor.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            onClick={() => { setDespesaSelecionada(d); setModalDespesa(true) }}
                            className="p-1.5 rounded-lg"
                            style={{ color: 'var(--muted)' }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                          </button>
                          <button
                            onClick={() => handleDeletarDespesa(d.id)}
                            disabled={excluindo === d.id}
                            className="p-1.5 rounded-lg"
                            style={{ color: 'var(--danger)' }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tabela Reembolsos */}
      {aba === 'reembolsos' && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          {reembolsosFiltrados.length === 0 ? (
            <div className="py-16 text-center" style={{ background: 'var(--card-bg)' }}>
              <svg className="mx-auto mb-3" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
              </svg>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                {busca ? t(tx.expenses2.noResults) : t(tx.expenses2.noReimb)}
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                  {[t(tx.expenses2.colDate), t(tx.expenses2.colEmployee), t(tx.expenses2.colDesc), t(tx.expenses2.colStatus), t(tx.expenses2.colAmount), ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reembolsosFiltrados.map((r, i) => {
                  const badge = BADGE_REEMBOLSO[r.status] ?? BADGE_REEMBOLSO.pendente
                  return (
                    <tr
                      key={r.id}
                      style={{
                        background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))',
                        borderBottom: '1px solid var(--card-border)',
                      }}
                    >
                      <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>
                        {new Date(r.data + 'T12:00:00').toLocaleDateString('fr-CA')}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                        {r.funcionarios?.nome ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm" style={{ color: 'var(--foreground)' }}>{r.descricao}</p>
                        {r.observacao && <p className="text-xs" style={{ color: 'var(--muted)' }}>{r.observacao}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={r.status}
                          onChange={e => handleAtualizarStatus(r.id, e.target.value)}
                          className="px-2 py-1 rounded-lg text-xs font-medium"
                          style={{ background: badge.bg, color: badge.color, border: 'none', cursor: 'pointer' }}
                        >
                          <option value="pendente">{t(tx.expenses2.reimbPend)}</option>
                          <option value="aprovado">{t(tx.expenses2.reimbAppr)}</option>
                          <option value="rejeitado">{t(tx.expenses2.reimbRej)}</option>
                          <option value="pago">{t(tx.expenses2.reimbPaid)}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                        ${r.valor.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            onClick={() => { setReembolsoSelecionado(r); setModalReembolso(true) }}
                            className="p-1.5 rounded-lg"
                            style={{ color: 'var(--muted)' }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                          </button>
                          <button
                            onClick={() => handleDeletarReembolso(r.id)}
                            disabled={excluindo === r.id}
                            className="p-1.5 rounded-lg"
                            style={{ color: 'var(--danger)' }}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {modalDespesa && (
        <DespesaModal
          despesa={despesaSelecionada}
          categorias={categorias}
          contas={contas}
          funcionarios={funcionarios}
          onClose={() => setModalDespesa(false)}
        />
      )}
      {modalReembolso && (
        <ReembolsoModal
          reembolso={reembolsoSelecionado}
          funcionarios={funcionarios}
          onClose={() => setModalReembolso(false)}
        />
      )}
      {modalOCR && (
        <OCRReciboModal
          categorias={categorias}
          contas={contas}
          funcionarios={funcionarios}
          onClose={() => setModalOCR(false)}
        />
      )}
    </div>
  )
}
