'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import {
  conciliarLinha,
  ignorarLinha,
  reabrirLinha,
  criarTransacaoDaLinha,
  deletarExtrato,
} from '@/lib/actions/conciliacao'
import { useRouter } from 'next/navigation'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { Extrato, LinhaExtrato, Conta, Categoria } from '@/types'

interface Props {
  extratos: (Extrato & { contas?: { nome: string; tipo: string } | null })[]
  contas: Pick<Conta, 'id' | 'nome' | 'tipo'>[]
  categorias: Pick<Categoria, 'id' | 'nome' | 'tipo' | 'cor'>[]
}

const BANCOS_VALUES = [
  { value: 'rbc', label: 'RBC Royal Bank' },
  { value: 'td', label: 'TD Bank' },
  { value: 'bmo', label: 'BMO Bank of Montreal' },
  { value: 'scotiabank', label: 'Scotiabank' },
  { value: 'desjardins', label: 'Desjardins' },
  { value: 'bnc', label: 'Banque Nationale' },
  { value: 'cibc', label: 'CIBC' },
]

function fmt(v: number) {
  return '$' + Math.abs(v).toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtData(d: string) {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

export default function ConciliacaoClient({ extratos, contas, categorias }: Props) {
  const { t, lang } = useLanguage()
  const router = useRouter()
  const [aba, setAba] = useState<'importar' | 'revisar'>('importar')
  const [extratoSelecionado, setExtratoSelecionado] = useState<string | null>(
    extratos.length > 0 ? extratos[0].id : null
  )
  const [linhas, setLinhas] = useState<LinhaExtrato[]>([])
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'pendente' | 'conciliado' | 'ignorado'>('todos')
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [carregandoLinhas, setCarregandoLinhas] = useState(false)
  const [linhaAcao, setLinhaAcao] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [contaId, setContaId] = useState('')
  const [banco, setBanco] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [importando, setImportando] = useState(false)

  const [modalLinha, setModalLinha] = useState<LinhaExtrato | null>(null)
  const [modalCategoria, setModalCategoria] = useState('')
  const [modalConta, setModalConta] = useState(contaId)

  useEffect(() => {
    if (aba === 'revisar' && extratoSelecionado) {
      carregarLinhas(extratoSelecionado)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba, extratoSelecionado])

  async function carregarLinhas(extratoId: string) {
    setCarregandoLinhas(true)
    try {
      const res = await fetch(`/api/conciliacao/linhas?extrato_id=${extratoId}`)
      const data = await res.json()
      setLinhas(data.linhas ?? [])
    } catch {
      setLinhas([])
    } finally {
      setCarregandoLinhas(false)
    }
  }

  async function selecionarExtrato(id: string) {
    setExtratoSelecionado(id)
    setAba('revisar')
    await carregarLinhas(id)
  }

  async function handleImportar() {
    if (!arquivo) { setErro(t(tx.reconciliation.csvFile)); return }
    setErro(null); setSucesso(null); setImportando(true)

    const fd = new FormData()
    fd.append('arquivo', arquivo)
    if (contaId) fd.append('conta_id', contaId)
    if (banco) fd.append('banco', banco)

    try {
      const response = await fetch('/api/conciliacao/importar', { method: 'POST', body: fd })
      const res = await response.json()
      setImportando(false)

      if (!response.ok || res.error) {
        setErro(res.error ?? 'Erro ao importar extrato')
      } else {
        setSucesso(t(tx.reconciliation.importSuccess))
        setArquivo(null)
        if (fileRef.current) fileRef.current.value = ''
        if (res.extratoId) {
          setExtratoSelecionado(res.extratoId)
          setAba('revisar')
          await carregarLinhas(res.extratoId)
        }
      }
    } catch {
      setImportando(false)
      setErro(t(tx.automations2.connError))
    }
  }

  async function handleConciliar(linhaId: string, transacaoId: string) {
    setLinhaAcao(linhaId)
    const res = await conciliarLinha(linhaId, transacaoId)
    setLinhaAcao(null)
    if (res.error) { setErro(res.error); return }
    setLinhas(ls => ls.map(l => l.id === linhaId ? { ...l, status: 'conciliado', transacao_id: transacaoId } : l))
    router.refresh()
  }

  async function handleIgnorar(linhaId: string) {
    setLinhaAcao(linhaId)
    const res = await ignorarLinha(linhaId)
    setLinhaAcao(null)
    if (res.error) { setErro(res.error); return }
    setLinhas(ls => ls.map(l => l.id === linhaId ? { ...l, status: 'ignorado', transacao_id: null } : l))
    router.refresh()
  }

  async function handleReabrir(linhaId: string) {
    setLinhaAcao(linhaId)
    const res = await reabrirLinha(linhaId)
    setLinhaAcao(null)
    if (res.error) { setErro(res.error); return }
    setLinhas(ls => ls.map(l => l.id === linhaId ? { ...l, status: 'pendente', transacao_id: null } : l))
    router.refresh()
  }

  async function handleCriarTransacao() {
    if (!modalLinha) return
    setLinhaAcao(modalLinha.id)
    const res = await criarTransacaoDaLinha(modalLinha.id, modalCategoria || null, modalConta || null)
    setLinhaAcao(null)
    setModalLinha(null)
    if (res.error) { setErro(res.error); return }
    setLinhas(ls => ls.map(l => l.id === modalLinha.id ? { ...l, status: 'conciliado' } : l))
    router.refresh()
  }

  async function handleDeletarExtrato(id: string) {
    if (!confirm(t(tx.reconciliation.confirmDelete))) return
    startTransition(async () => {
      const res = await deletarExtrato(id)
      if (res.error) { setErro(res.error); return }
      if (extratoSelecionado === id) { setExtratoSelecionado(null); setLinhas([]) }
      router.refresh()
    })
  }

  const linhasFiltradas = linhas.filter(l =>
    filtroStatus === 'todos' ? true : l.status === filtroStatus
  )

  const extratoAtual = extratos.find(e => e.id === extratoSelecionado)
  const progresso = extratoAtual
    ? Math.round((extratoAtual.linhas_conciliadas / Math.max(extratoAtual.total_linhas, 1)) * 100)
    : 0

  const contadorStatus = {
    pendente: linhas.filter(l => l.status === 'pendente').length,
    conciliado: linhas.filter(l => l.status === 'conciliado').length,
    ignorado: linhas.filter(l => l.status === 'ignorado').length,
  }

  const BANCOS = [
    ...BANCOS_VALUES,
    { value: 'outro', label: t(tx.reconciliation.bankOther) },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
            {t(tx.reconciliation.title)}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {t(tx.reconciliation.subtitle)}
          </p>
        </div>
        <div
          className="flex items-center justify-center w-10 h-10 rounded-xl text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </div>
      </div>

      {/* Alertas */}
      {erro && (
        <div className="flex items-center gap-3 p-4 rounded-xl border" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          <p className="text-sm font-medium" style={{ color: '#dc2626' }}>{erro}</p>
          <button onClick={() => setErro(null)} className="ml-auto text-sm" style={{ color: '#94a3b8' }}>✕</button>
        </div>
      )}
      {sucesso && (
        <div className="flex items-center gap-3 p-4 rounded-xl border" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
          <p className="text-sm font-medium" style={{ color: '#16a34a' }}>{sucesso}</p>
          <button onClick={() => setSucesso(null)} className="ml-auto text-sm" style={{ color: '#94a3b8' }}>✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        {(['importar', 'revisar'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setAba(tab)}
            className="flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all"
            style={{
              background: aba === tab ? 'var(--accent)' : 'transparent',
              color: aba === tab ? 'white' : 'var(--muted)',
            }}
          >
            {tab === 'importar' ? t(tx.reconciliation.tabImport) : t(tx.reconciliation.tabReview)}
            {tab === 'revisar' && contadorStatus.pendente > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded-full text-xs font-bold" style={{ background: '#f97316', color: 'white' }}>
                {contadorStatus.pendente}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ABA IMPORTAR */}
      {aba === 'importar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Formulário */}
          <div className="rounded-2xl p-6 space-y-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.reconciliation.importTitle)}
            </h2>
            <div className="space-y-4">
              {/* Banco */}
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
                  {t(tx.reconciliation.bank)}
                </label>
                <select
                  value={banco}
                  onChange={e => setBanco(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="">{t(tx.reconciliation.selectBank)}</option>
                  {BANCOS.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>

              {/* Conta */}
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
                  {t(tx.reconciliation.account)}
                </label>
                <select
                  value={contaId}
                  onChange={e => setContaId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="">{t(tx.reconciliation.selectAccount)}</option>
                  {contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>

              {/* Arquivo */}
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>
                  {t(tx.reconciliation.csvFile)} <span style={{ color: '#ef4444' }}>*</span>
                  <span className="ml-2 font-normal" style={{ color: 'var(--muted)' }}>CSV ou PDF</span>
                </label>
                <div
                  className="relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer hover:border-indigo-400 transition-colors"
                  style={{ borderColor: arquivo ? 'var(--accent)' : 'var(--card-border)' }}
                  onClick={() => fileRef.current?.click()}
                >
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,.txt,.pdf"
                    className="hidden"
                    onChange={e => setArquivo(e.target.files?.[0] ?? null)}
                  />
                  {arquivo ? (
                    <div className="flex items-center justify-center gap-2">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                      <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{arquivo.name}</span>
                      {arquivo.name.toLowerCase().endsWith('.pdf') && (
                        <span className="text-xs px-1.5 py-0.5 rounded font-medium" style={{ background: 'color-mix(in srgb, #ef4444 15%, transparent)', color: '#ef4444' }}>PDF</span>
                      )}
                    </div>
                  ) : (
                    <>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-2" style={{ color: 'var(--muted)' }}>
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                      <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.dragOrClick)}</p>
                      <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>CSV · PDF — RBC, TD, BMO, Desjardins, BNC, CIBC</p>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleImportar}
                disabled={importando || !arquivo}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity disabled:opacity-50"
                style={{ background: 'var(--accent)' }}
              >
                {importando ? t(tx.reconciliation.importing) : t(tx.reconciliation.importBtn)}
              </button>
            </div>

            {/* Dicas de formato */}
            <div className="mt-4 p-4 rounded-xl space-y-2" style={{ background: 'var(--sidebar-bg)', border: '1px solid var(--card-border)' }}>
              <p className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.reconciliation.csvFormat)}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.requiredCols)}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.optionalCols)}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.dateFormats)}</p>
              <div className="pt-1 mt-1" style={{ borderTop: '1px solid var(--card-border)' }}>
                <p className="text-xs font-semibold mb-1" style={{ color: 'var(--foreground)' }}>{t(tx.reconciliation.pdfFormat)}</p>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.pdfNote)}</p>
              </div>
            </div>
          </div>

          {/* Lista de extratos */}
          <div className="rounded-2xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--foreground)' }}>
              {t(tx.reconciliation.importedList)} ({extratos.length})
            </h2>
            {extratos.length === 0 ? (
              <div className="text-center py-12">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mx-auto mb-3" style={{ color: 'var(--muted)' }}>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                </svg>
                <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.noStatements)}</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {extratos.map(e => {
                  const prog = Math.round((e.linhas_conciliadas / Math.max(e.total_linhas, 1)) * 100)
                  return (
                    <div
                      key={e.id}
                      className="p-4 rounded-xl cursor-pointer transition-all"
                      style={{
                        background: extratoSelecionado === e.id ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'var(--sidebar-bg)',
                        border: `1px solid ${extratoSelecionado === e.id ? 'var(--accent)' : 'var(--card-border)'}`,
                      }}
                      onClick={() => selecionarExtrato(e.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>
                            {e.nome_arquivo}
                          </p>
                          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                            {e.banco ? `${BANCOS.find(b => b.value === e.banco)?.label ?? e.banco} · ` : ''}
                            {e.data_inicio && e.data_fim ? `${fmtData(e.data_inicio)} – ${fmtData(e.data_fim)}` : ''}
                          </p>
                          {e.contas && (
                            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{e.contas.nome}</p>
                          )}
                        </div>
                        <button
                          onClick={ev => { ev.stopPropagation(); handleDeletarExtrato(e.id) }}
                          className="p-1 rounded hover:bg-red-50 flex-shrink-0"
                          style={{ color: 'var(--muted)' }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                        </button>
                      </div>
                      <div className="mt-3">
                        <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--muted)' }}>
                          <span>{e.linhas_conciliadas}/{e.total_linhas} {t(tx.reconciliation.linhas)}</span>
                          <span>{prog}%</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--card-border)' }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${prog}%`, background: prog === 100 ? '#22c55e' : 'var(--accent)' }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA REVISAR */}
      {aba === 'revisar' && (
        <div className="space-y-4">
          {/* Seletor de extrato */}
          {extratos.length > 1 && (
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.extrato)}:</label>
              <select
                value={extratoSelecionado ?? ''}
                onChange={async e => { await selecionarExtrato(e.target.value) }}
                className="px-3 py-1.5 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              >
                {extratos.map(e => (
                  <option key={e.id} value={e.id}>{e.nome_arquivo} ({e.data_inicio ? fmtData(e.data_inicio) : '—'})</option>
                ))}
              </select>
            </div>
          )}

          {!extratoSelecionado ? (
            <div className="rounded-2xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                {t(tx.reconciliation.selectOrImport)}
              </p>
              <button
                onClick={() => setAba('importar')}
                className="mt-4 px-4 py-2 rounded-xl text-sm font-medium text-white"
                style={{ background: 'var(--accent)' }}
              >
                {t(tx.reconciliation.importAStmt)}
              </button>
            </div>
          ) : (
            <>
              {/* Progresso do extrato atual */}
              {extratoAtual && (
                <div className="rounded-2xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{extratoAtual.nome_arquivo}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                        {extratoAtual.data_inicio && extratoAtual.data_fim
                          ? `${fmtData(extratoAtual.data_inicio)} – ${fmtData(extratoAtual.data_fim)}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex gap-4 text-center">
                      <div>
                        <p className="text-lg font-bold" style={{ color: '#f97316' }}>{contadorStatus.pendente}</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.pendingCount)}</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold" style={{ color: '#22c55e' }}>{contadorStatus.conciliado}</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.reconciledCount)}</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold" style={{ color: 'var(--muted)' }}>{contadorStatus.ignorado}</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.ignoredCount)}</p>
                      </div>
                    </div>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--card-border)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${progresso}%`, background: progresso === 100 ? '#22c55e' : 'var(--accent)' }}
                    />
                  </div>
                  <p className="text-xs mt-1 text-right" style={{ color: 'var(--muted)' }}>{progresso}% {t(tx.reconciliation.progressPct)}</p>
                </div>
              )}

              {/* Filtros de status */}
              <div className="flex gap-2 flex-wrap">
                {(['todos', 'pendente', 'conciliado', 'ignorado'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setFiltroStatus(s)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    style={{
                      background: filtroStatus === s ? 'var(--accent)' : 'var(--card-bg)',
                      color: filtroStatus === s ? 'white' : 'var(--muted)',
                      border: `1px solid ${filtroStatus === s ? 'var(--accent)' : 'var(--card-border)'}`,
                    }}
                  >
                    {s === 'todos' ? t(tx.reconciliation.filterAll) :
                     s === 'pendente' ? `${t(tx.reconciliation.pendingLbl)} (${contadorStatus.pendente})` :
                     s === 'conciliado' ? `${t(tx.reconciliation.reconciled)} (${contadorStatus.conciliado})` :
                     `${t(tx.reconciliation.ignoredLbl)} (${contadorStatus.ignorado})`}
                  </button>
                ))}
              </div>

              {/* Tabela de linhas */}
              {carregandoLinhas ? (
                <div className="rounded-2xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                  <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.loading)}</p>
                </div>
              ) : linhasFiltradas.length === 0 ? (
                <div className="rounded-2xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                  <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.noLines)}</p>
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--card-border)', background: 'var(--sidebar-bg)' }}>
                        <th className="text-left px-4 py-3 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.colDate)}</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.colDesc)}</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.colAmount)}</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.colStatus)}</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.colActions)}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linhasFiltradas.map((l, idx) => (
                        <tr
                          key={l.id}
                          style={{
                            borderBottom: idx < linhasFiltradas.length - 1 ? '1px solid var(--card-border)' : 'none',
                            opacity: linhaAcao === l.id ? 0.5 : 1,
                          }}
                        >
                          <td className="px-4 py-3 text-xs" style={{ color: 'var(--muted)' }}>{fmtData(l.data)}</td>
                          <td className="px-4 py-3 max-w-xs">
                            <p className="text-sm truncate" style={{ color: 'var(--foreground)' }}>{l.descricao}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-sm" style={{ color: l.tipo === 'credito' ? '#22c55e' : '#ef4444' }}>
                            {l.tipo === 'credito' ? '+' : '-'}{fmt(l.valor)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className="px-2 py-0.5 rounded-full text-xs font-medium"
                              style={{
                                background: l.status === 'conciliado' ? '#f0fdf4' : l.status === 'ignorado' ? '#f8fafc' : '#fff7ed',
                                color: l.status === 'conciliado' ? '#16a34a' : l.status === 'ignorado' ? '#94a3b8' : '#c2410c',
                              }}
                            >
                              {l.status === 'conciliado' ? t(tx.reconciliation.reconciled) : l.status === 'ignorado' ? t(tx.reconciliation.ignoredLbl) : t(tx.reconciliation.pendingLbl)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {l.status === 'pendente' && (
                                <>
                                  <button
                                    onClick={() => { setModalLinha(l); setModalCategoria(''); setModalConta(contaId) }}
                                    className="px-2.5 py-1 rounded-lg text-xs font-medium text-white"
                                    style={{ background: 'var(--accent)' }}
                                    title={t(tx.reconciliation.createTx)}
                                  >
                                    {t(tx.reconciliation.create)}
                                  </button>
                                  <button
                                    onClick={() => handleIgnorar(l.id)}
                                    className="px-2.5 py-1 rounded-lg text-xs font-medium"
                                    style={{ background: 'var(--sidebar-bg)', color: 'var(--muted)', border: '1px solid var(--card-border)' }}
                                  >
                                    {t(tx.reconciliation.ignore)}
                                  </button>
                                </>
                              )}
                              {(l.status === 'conciliado' || l.status === 'ignorado') && (
                                <button
                                  onClick={() => handleReabrir(l.id)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-medium"
                                  style={{ background: 'var(--sidebar-bg)', color: 'var(--muted)', border: '1px solid var(--card-border)' }}
                                >
                                  {t(tx.reconciliation.reopen)}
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
            </>
          )}
        </div>
      )}

      {/* Modal criar transação */}
      {modalLinha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4" style={{ background: 'var(--card-bg)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
                {t(tx.reconciliation.createTx)}
              </h3>
              <button onClick={() => setModalLinha(null)} style={{ color: 'var(--muted)' }}>✕</button>
            </div>

            <div className="p-4 rounded-xl space-y-1" style={{ background: 'var(--sidebar-bg)', border: '1px solid var(--card-border)' }}>
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{modalLinha.descricao}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{fmtData(modalLinha.data)}</p>
              <p className="text-sm font-bold mt-1" style={{ color: modalLinha.tipo === 'credito' ? '#22c55e' : '#ef4444' }}>
                {modalLinha.tipo === 'credito' ? '+' : '-'}{fmt(modalLinha.valor)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>{t(tx.transactions.category)}</label>
              <select
                value={modalCategoria}
                onChange={e => setModalCategoria(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              >
                <option value="">{t(tx.reconciliation.noCategory)}</option>
                {categorias
                  .filter(c => c.tipo === (modalLinha.tipo === 'credito' ? 'receita' : 'despesa'))
                  .map(c => <option key={c.id} value={c.id}>{translateCategoria(c.nome, lang)}</option>)
                }
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--muted)' }}>{t(tx.reconciliation.account)}</label>
              <select
                value={modalConta}
                onChange={e => setModalConta(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              >
                <option value="">{t(tx.reconciliation.selectNone)}</option>
                {contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setModalLinha(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium"
                style={{ background: 'var(--sidebar-bg)', color: 'var(--foreground)', border: '1px solid var(--card-border)' }}
              >
                {t(tx.common.cancel)}
              </button>
              <button
                onClick={handleCriarTransacao}
                disabled={linhaAcao === modalLinha?.id}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                style={{ background: 'var(--accent)' }}
              >
                {t(tx.common.create)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
