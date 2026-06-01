'use client'

import { useState } from 'react'
import { deletarConta } from '@/lib/actions/contas'
import ContaModal from './ContaModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Conta } from '@/types'

const tipoIcones: Record<string, React.ReactNode> = {
  corrente: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>,
  poupanca: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 6v6l4 2"/></svg>,
  caixa: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>,
}

interface Props {
  contas: Conta[]
  saldosPorConta: Record<string, number>
}

export default function ContasClient({ contas, saldosPorConta }: Props) {
  const { t, lang } = useLanguage()
  const [modalAberto, setModalAberto] = useState(false)
  const [contaEditando, setContaEditando] = useState<Conta | null>(null)
  const [deletando, setDeletando] = useState<string | null>(null)

  const tipoLabels: Record<string, string> = {
    corrente: t(tx.accounts2.typeChecking),
    poupanca: t(tx.accounts2.typeSavings),
    caixa:    t(tx.accounts2.typeCash),
  }

  const handleEditar = (conta: Conta) => {
    setContaEditando(conta)
    setModalAberto(true)
  }

  const handleNova = () => {
    setContaEditando(null)
    setModalAberto(true)
  }

  const handleFechar = () => {
    setModalAberto(false)
    setContaEditando(null)
  }

  const handleDeletar = async (id: string) => {
    if (!confirm(t(tx.accounts2.confirmDel))) return
    setDeletando(id)
    await deletarConta(id)
    setDeletando(null)
  }

  const saldoTotal = contas.reduce((acc, c) => acc + (saldosPorConta[c.id] ?? c.saldo_inicial), 0)

  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const fmt = (v: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(v)

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.accounts2.title)}</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              {t(tx.accounts2.totalBalance)}: <span className="font-semibold" style={{ color: 'var(--foreground)' }}>{fmt(saldoTotal)}</span>
            </p>
          </div>
          <button
            onClick={handleNova}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'var(--accent)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            {t(tx.accounts2.new)}
          </button>
        </div>

        {contas.length === 0 ? (
          <div className="rounded-xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.accounts2.noAccounts)}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {contas.map((conta) => {
              const saldo = saldosPorConta[conta.id] ?? conta.saldo_inicial
              const positivo = saldo >= 0
              return (
                <div key={conta.id} className="rounded-xl p-5 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
                        {tipoIcones[conta.tipo]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{conta.nome}</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>{tipoLabels[conta.tipo]}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => handleEditar(conta)} className="p-1.5 rounded-lg transition-colors hover:opacity-70" style={{ color: 'var(--muted)' }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button onClick={() => handleDeletar(conta.id)} disabled={deletando === conta.id} className="p-1.5 rounded-lg transition-colors hover:opacity-70" style={{ color: 'var(--danger)' }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                      </button>
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl font-bold" style={{ color: positivo ? 'var(--success)' : 'var(--danger)' }}>
                      {fmt(saldo)}
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                      {t(tx.accounts2.initialBalance)}: {fmt(conta.saldo_inicial)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ContaModal aberto={modalAberto} onFechar={handleFechar} conta={contaEditando} />
    </>
  )
}
