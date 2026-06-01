'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { deletarPagamento } from '@/lib/actions/pagamentos'
import PagamentoModal from './PagamentoModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Pagamento, Funcionario } from '@/types'

interface FolhaPagamentoClientProps {
  funcionarios: Funcionario[]
  pagamentos: Pagamento[]
  mesAtual: string
}

function fmt(v: number, locale = 'fr-CA') {
  return '$' + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function nomeMes(periodo: string, lang: string) {
  const [ano, mes] = periodo.split('-')
  const d = new Date(parseInt(ano), parseInt(mes) - 1, 1)
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  return d.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
}

function ultimoDoMes(yyyyMM: string): string {
  const [ano, mes] = yyyyMM.split('-').map(Number)
  const d = new Date(ano, mes, 0) // day 0 of next month = last day of current month
  return `${ano}-${String(mes).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function fmtPeriodo(p: Pagamento, lang: string): string {
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const inicio = p.periodo_inicio ?? (p.periodo + '-01')
  const fim    = p.periodo_fim    ?? ultimoDoMes(p.periodo)
  const ini = new Date(inicio + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  const end = new Date(fim    + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  return `${ini} – ${end}`
}

export default function FolhaPagamentoClient({ funcionarios, pagamentos, mesAtual }: FolhaPagamentoClientProps) {
  const { t, lang } = useLanguage()
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const [modalAberto, setModalAberto] = useState(false)
  const [selecionado, setSelecionado] = useState<Pagamento | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [periodoFiltro, setPeriodoFiltro] = useState(mesAtual)

  function abrirCriar() {
    setSelecionado(null)
    setModalAberto(true)
  }

  function abrirEditar(p: Pagamento) {
    setSelecionado(p)
    setModalAberto(true)
  }

  async function handleDeletar(id: string) {
    if (!confirm(t(tx.payroll2.confirmDel))) return
    setExcluindo(id)
    setErro(null)
    const res = await deletarPagamento(id)
    if (res.error) setErro(res.error)
    setExcluindo(null)
  }

  const pagamentosFiltrados = useMemo(
    () => pagamentos.filter(p => p.periodo === periodoFiltro),
    [pagamentos, periodoFiltro]
  )

  const custoPorFuncionario = useMemo(() => {
    const map = new Map<string, { id: string; nome: string; cargo: string | null; total: number; bruto: number; encargos: number; status: string }>()
    for (const p of pagamentosFiltrados) {
      const nome = (p.funcionarios as { nome: string; cargo: string | null } | null)?.nome ?? '—'
      const cargo = (p.funcionarios as { nome: string; cargo: string | null } | null)?.cargo ?? null
      const prev = map.get(p.funcionario_id) ?? { id: p.funcionario_id, nome, cargo, total: 0, bruto: 0, encargos: 0, status: p.status }
      map.set(p.funcionario_id, {
        id: p.funcionario_id,
        nome,
        cargo,
        total: prev.total + p.custo_total,
        bruto: prev.bruto + p.salario_bruto,
        encargos: prev.encargos + (p.qpp + p.ei + p.qpip + p.fss + p.outros_beneficios),
        status: p.status,
      })
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total)
  }, [pagamentosFiltrados])

  const totalMes = pagamentosFiltrados.reduce((s, p) => s + p.custo_total, 0)
  const totalPago = pagamentosFiltrados.filter(p => p.status === 'pago').reduce((s, p) => s + p.custo_total, 0)
  const totalPendente = totalMes - totalPago
  const funcionariosAtivos = funcionarios.filter(f => f.status === 'ativo').length

  const periodos = useMemo(() => {
    const set = new Set(pagamentos.map(p => p.periodo))
    set.add(mesAtual)
    return Array.from(set).sort().reverse()
  }, [pagamentos, mesAtual])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
            {t(tx.payroll2.title)}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {funcionariosAtivos} {funcionariosAtivos !== 1 ? t(tx.payroll2.subtitlePl) : t(tx.payroll2.subtitle)}
          </p>
        </div>
        <button
          onClick={abrirCriar}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          {t(tx.payroll2.add)}
        </button>
      </div>

      {erro && (
        <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)' }}>
          {erro}
        </div>
      )}

      {/* Cards de resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t(tx.payroll2.cardTotal), sub: nomeMes(periodoFiltro, lang), valor: totalMes, cor: 'var(--accent)' },
          { label: t(tx.payroll2.cardActive), sub: t(tx.payroll2.registered), valor: funcionariosAtivos, cor: '#3b82f6', isCount: true },
          { label: t(tx.payroll2.cardPaid), sub: nomeMes(periodoFiltro, lang), valor: totalPago, cor: '#22c55e' },
          { label: t(tx.payroll2.cardPending), sub: nomeMes(periodoFiltro, lang), valor: totalPendente, cor: '#f97316' },
        ].map(c => (
          <div key={c.label} className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{c.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: c.cor }}>
              {c.isCount ? c.valor : fmt(c.valor as number, locale)}
            </p>
            <p className="text-xs mt-1 capitalize" style={{ color: 'var(--muted)' }}>{c.sub}</p>
          </div>
        ))}
      </div>

      {/* Filtro de período */}
      <div className="flex items-center gap-3 flex-wrap">
        <label className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          {t(tx.payroll2.filterPeriod)}:
        </label>
        <select
          value={periodoFiltro}
          onChange={e => setPeriodoFiltro(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm outline-none"
          style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
        >
          {periodos.map(p => (
            <option key={p} value={p}>{nomeMes(p, lang)}</option>
          ))}
        </select>
        <Link
          href={`/dashboard/folha-pagamento/imprimir?periodo=${periodoFiltro}&lang=${lang}`}
          target="_blank"
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium"
          style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
          {t(tx.payroll2.printPdf)}
        </Link>
      </div>

      {/* Custo por funcionário */}
      {custoPorFuncionario.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          <div className="px-4 py-3" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.payroll2.costByEmp)} — {nomeMes(periodoFiltro, lang)}
            </h2>
          </div>
          <table className="w-full">
            <thead>
              <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                {[t(tx.payroll2.colEmployee), t(tx.payroll2.colGross), t(tx.payroll2.colCharges), t(tx.payroll2.colTotal), t(tx.payroll2.colStatus)].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {custoPorFuncionario.map((c, i) => (
                <tr
                  key={c.id}
                  style={{
                    background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))',
                    borderBottom: '1px solid var(--card-border)',
                  }}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: 'var(--accent)' }}>
                        {c.nome.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{c.nome}</p>
                        {c.cargo && <p className="text-xs" style={{ color: 'var(--muted)' }}>{c.cargo}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm" style={{ color: 'var(--foreground)' }}>{fmt(c.bruto, locale)}</td>
                  <td className="px-4 py-3">
                    <span className="text-sm" style={{ color: 'var(--foreground)' }}>{fmt(c.encargos, locale)}</span>
                    <span className="text-xs ml-1" style={{ color: 'var(--muted)' }}>
                      ({c.bruto > 0 ? ((c.encargos / c.bruto) * 100).toFixed(1) : 0}%)
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold" style={{ color: 'var(--accent)' }}>{fmt(c.total, locale)}</td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-1 rounded-full text-xs font-medium"
                      style={{
                        background: c.status === 'pago'
                          ? 'color-mix(in srgb, #22c55e 15%, transparent)'
                          : 'color-mix(in srgb, #f97316 15%, transparent)',
                        color: c.status === 'pago' ? '#22c55e' : '#f97316',
                      }}
                    >
                      {c.status === 'pago' ? t(tx.payroll2.statusPaid) : t(tx.payroll2.statusPend)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Histórico de pagamentos */}
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
        <div className="px-4 py-3" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
            {t(tx.payroll2.history)}
          </h2>
        </div>

        {pagamentos.length === 0 ? (
          <div className="py-16 text-center" style={{ background: 'var(--card-bg)' }}>
            <svg className="mx-auto mb-3" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
              <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /><line x1="12" y1="12" x2="12" y2="16" /><line x1="10" y1="14" x2="14" y2="14" />
            </svg>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.payroll2.noPayments)}</p>
            <button onClick={abrirCriar} className="mt-3 text-sm font-medium" style={{ color: 'var(--accent)' }}>
              {t(tx.payroll2.addFirst)}
            </button>
          </div>
        ) : pagamentosFiltrados.length === 0 ? (
          <div className="py-10 text-center" style={{ background: 'var(--card-bg)' }}>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.payroll2.noInPeriod)} {nomeMes(periodoFiltro, lang)}</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                {[t(tx.payroll2.colEmployee), t(tx.payroll2.colPeriod), t(tx.payroll2.colGross), t(tx.payroll2.colCharges), t(tx.payroll2.colTotal), t(tx.payroll2.colPayDate), t(tx.payroll2.colStatus), ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagamentosFiltrados.map((p, i) => {
                const encargos = p.qpp + p.ei + p.qpip + p.fss + p.outros_beneficios
                const nome = (p.funcionarios as { nome: string } | null)?.nome ?? '—'
                return (
                  <tr
                    key={p.id}
                    style={{
                      background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))',
                      borderBottom: '1px solid var(--card-border)',
                    }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: 'var(--accent)' }}>
                          {nome.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm" style={{ color: 'var(--foreground)' }}>{nome}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>{fmtPeriodo(p, lang)}</td>
                    <td className="px-4 py-3 text-sm" style={{ color: 'var(--foreground)' }}>{fmt(p.salario_bruto, locale)}</td>
                    <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>{fmt(encargos, locale)}</td>
                    <td className="px-4 py-3 text-sm font-semibold" style={{ color: 'var(--accent)' }}>{fmt(p.custo_total, locale)}</td>
                    <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>
                      {p.data_pagamento ? new Date(p.data_pagamento + 'T12:00:00').toLocaleDateString(locale) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="px-2 py-1 rounded-full text-xs font-medium"
                        style={{
                          background: p.status === 'pago'
                            ? 'color-mix(in srgb, #22c55e 15%, transparent)'
                            : 'color-mix(in srgb, #f97316 15%, transparent)',
                          color: p.status === 'pago' ? '#22c55e' : '#f97316',
                        }}
                      >
                        {p.status === 'pago' ? t(tx.payroll2.statusPaid) : t(tx.payroll2.statusPend)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <Link
                          href={`/dashboard/folha-pagamento/${p.id}/imprimir?lang=${lang}`}
                          target="_blank"
                          className="p-1.5 rounded-lg"
                          title={t(tx.payroll2.printPdf)}
                          style={{ color: 'var(--muted)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        </Link>
                        <button
                          onClick={() => abrirEditar(p)}
                          className="p-1.5 rounded-lg"
                          style={{ color: 'var(--muted)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                        </button>
                        <button
                          onClick={() => handleDeletar(p.id)}
                          disabled={excluindo === p.id}
                          className="p-1.5 rounded-lg"
                          style={{ color: 'var(--danger)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg>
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

      {modalAberto && (
        <PagamentoModal
          pagamento={selecionado}
          funcionarios={funcionarios}
          mesAtual={mesAtual}
          onClose={() => setModalAberto(false)}
        />
      )}
    </div>
  )
}
