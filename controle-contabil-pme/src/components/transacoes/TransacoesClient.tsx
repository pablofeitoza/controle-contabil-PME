'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { deletarTransacao } from '@/lib/actions/transacoes'
import { deletarDespesa } from '@/lib/actions/despesas'
import { deletarPagamento } from '@/lib/actions/pagamentos'
import TransacaoModal from './TransacaoModal'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { Transacao, Categoria, Conta } from '@/types'

interface Props {
  transacoes: Transacao[]
  categorias: Categoria[]
  contas: Conta[]
}

const fmt = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
const fmtData = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('fr-CA')

type FiltroTipo = 'todos' | 'receita' | 'despesa'
type FiltroStatus = 'todos' | 'efetivado' | 'pendente'

export default function TransacoesClient({ transacoes, categorias, contas }: Props) {
  const { t: tl, lang } = useLanguage()
  const router = useRouter()
  const [modalAberto, setModalAberto] = useState(false)
  const [transacaoEditando, setTransacaoEditando] = useState<Transacao | null>(null)
  const [deletando, setDeletando] = useState<string | null>(null)
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos')
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos')
  const [busca, setBusca] = useState('')

  const handleEditar = (t: Transacao) => { setTransacaoEditando(t); setModalAberto(true) }
  const handleNova = () => { setTransacaoEditando(null); setModalAberto(true) }
  const handleFechar = () => { setModalAberto(false); setTransacaoEditando(null) }

  const handleDeletar = async (id: string, origem?: string) => {
    if (!confirm(tl(tx.common.delete) + '?')) return
    setDeletando(id)
    if (origem === 'despesa') {
      await deletarDespesa(id.replace('despesa-', ''))
    } else if (origem === 'folha') {
      await deletarPagamento(id.replace('folha-', ''))
    } else {
      await deletarTransacao(id)
    }
    setDeletando(null)
    router.refresh()
  }

  const filtradas = useMemo(() => {
    return transacoes.filter((t) => {
      if (filtroTipo !== 'todos' && t.tipo !== filtroTipo) return false
      if (filtroStatus !== 'todos' && t.status !== filtroStatus) return false
      if (busca && !t.descricao.toLowerCase().includes(busca.toLowerCase())) return false
      return true
    })
  }, [transacoes, filtroTipo, filtroStatus, busca])

  const totalReceitas = filtradas.filter(t => t.tipo === 'receita').reduce((a, t) => a + t.valor, 0)
  const totalDespesas = filtradas.filter(t => t.tipo === 'despesa').reduce((a, t) => a + t.valor, 0)

  return (
    <>
      <div className="space-y-6">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{tl(tx.transactions.title)}</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              {filtradas.length} transaction{filtradas.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button onClick={handleNova} className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            {tl(tx.transactions.new)}
          </button>
        </div>

        {/* Totais */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: tl(tx.transactions.revenue), valor: totalReceitas, cor: 'var(--success)' },
            { label: tl(tx.transactions.expenses), valor: totalDespesas, cor: 'var(--danger)' },
            { label: tl(tx.transactions.net), valor: totalReceitas - totalDespesas, cor: totalReceitas - totalDespesas >= 0 ? 'var(--success)' : 'var(--danger)' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl px-5 py-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <p className="text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>{item.label}</p>
              <p className="text-xl font-bold" style={{ color: item.cor }}>{fmt(item.valor)}</p>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="search" placeholder={tl(tx.common.search)} value={busca} onChange={e => setBusca(e.target.value)}
            className="px-3.5 py-2 rounded-lg text-sm outline-none flex-1 min-w-[180px]"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
          />
          {(['todos', 'receita', 'despesa'] as FiltroTipo[]).map((f) => (
            <button key={f} onClick={() => setFiltroTipo(f)}
              className="px-3.5 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{
                background: filtroTipo === f ? 'var(--accent)' : 'var(--card-bg)',
                color: filtroTipo === f ? 'white' : 'var(--muted)',
                border: '1px solid var(--card-border)',
              }}
            >
              {f === 'todos' ? tl(tx.common.all) : f === 'receita' ? tl(tx.transactions.revenue) : tl(tx.transactions.expenses)}
            </button>
          ))}
          {(['todos', 'efetivado', 'pendente'] as FiltroStatus[]).map((f) => (
            <button key={f} onClick={() => setFiltroStatus(f)}
              className="px-3.5 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{
                background: filtroStatus === f ? 'var(--accent)' : 'var(--card-bg)',
                color: filtroStatus === f ? 'white' : 'var(--muted)',
                border: '1px solid var(--card-border)',
              }}
            >
              {f === 'todos' ? tl(tx.transactions.allStatuses) : f === 'efetivado' ? tl(tx.status.completed) : tl(tx.status.pending)}
            </button>
          ))}
        </div>

        {/* Tabela */}
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          {filtradas.length === 0 ? (
            <div className="p-12 text-center" style={{ background: 'var(--card-bg)' }}>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>{tl(tx.transactions.noResults)}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: 680 }}>
              <thead style={{ background: 'var(--background)', borderBottom: '1px solid var(--card-border)' }}>
                <tr>
                  {[tl(tx.transactions.date), tl(tx.transactions.description), tl(tx.transactions.category), tl(tx.transactions.account), tl(tx.transactions.status), tl(tx.transactions.amount), ''].map((h, i) => (
                    <th key={i} className={`px-4 py-3 text-xs font-semibold ${i === 5 ? 'text-right' : 'text-left'}`} style={{ color: 'var(--muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={{ background: 'var(--card-bg)' }}>
                {filtradas.map((t, i) => (
                  <tr key={t.id} style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}>
                    <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--muted)' }}>{fmtData(t.data)}</td>
                    <td className="px-4 py-3 max-w-[220px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {t._origem === 'despesa' && (
                          <span className="flex-none text-xs px-1.5 py-0.5 rounded font-medium" style={{ background: 'color-mix(in srgb, var(--warning) 15%, transparent)', color: 'var(--warning)', fontSize: 10 }}>
                            {tl(tx.transactions.depBadge)}
                          </span>
                        )}
                        {t._origem === 'folha' && (
                          <span className="flex-none text-xs px-1.5 py-0.5 rounded font-medium" style={{ background: 'color-mix(in srgb, #8b5cf6 15%, transparent)', color: '#8b5cf6', fontSize: 10 }}>
                            {tl(tx.transactions.payBadge)}
                          </span>
                        )}
                        <span className="truncate font-medium" style={{ color: 'var(--foreground)' }}>{t.descricao}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {t.categorias ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-white" style={{ background: t.categorias.cor }}>
                          {translateCategoria(t.categorias.nome, lang)}
                        </span>
                      ) : <span style={{ color: 'var(--muted)' }}>—</span>}
                    </td>
                    <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>{t.contas?.nome ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium" style={{
                        background: t.status === 'efetivado' ? 'color-mix(in srgb, var(--success) 15%, transparent)' : 'color-mix(in srgb, var(--warning) 15%, transparent)',
                        color: t.status === 'efetivado' ? 'var(--success)' : 'var(--warning)',
                      }}>
                        {t.status === 'efetivado' ? tl(tx.status.completed) : tl(tx.status.pending)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold whitespace-nowrap" style={{ color: t.tipo === 'receita' ? 'var(--success)' : 'var(--danger)' }}>
                      {t.tipo === 'receita' ? '+' : '-'}{fmt(t.valor)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 justify-end">
                        {t._origem === 'despesa' ? (
                          <Link href="/dashboard/despesas" className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--muted)' }} title={`${tl(tx.common.edit)} — ${tl(tx.nav.expenses)}`}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </Link>
                        ) : t._origem === 'folha' ? (
                          <Link href="/dashboard/folha-pagamento" className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--muted)' }} title={`${tl(tx.common.edit)} — ${tl(tx.nav.payroll)}`}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </Link>
                        ) : (
                          <button onClick={() => handleEditar(t)} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--muted)' }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                        )}
                        <button onClick={() => handleDeletar(t.id, t._origem)} disabled={deletando === t.id} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--danger)' }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>

      <TransacaoModal aberto={modalAberto} onFechar={handleFechar} transacao={transacaoEditando} categorias={categorias} contas={contas} />
    </>
  )
}
