'use client'

import { useState } from 'react'
import { deletarFuncionario } from '@/lib/actions/funcionarios'
import FuncionarioModal from './FuncionarioModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Funcionario } from '@/types'

interface FuncionariosClientProps {
  funcionarios: Funcionario[]
}

export default function FuncionariosClient({ funcionarios }: FuncionariosClientProps) {
  const { t } = useLanguage()
  const [modalAberto, setModalAberto] = useState(false)
  const [selecionado, setSelecionado] = useState<Funcionario | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  function abrirCriar() {
    setSelecionado(null)
    setModalAberto(true)
  }

  function abrirEditar(f: Funcionario) {
    setSelecionado(f)
    setModalAberto(true)
  }

  async function handleDeletar(id: string) {
    if (!confirm(t(tx.employees2.confirmDel))) return
    setExcluindo(id)
    setErro(null)
    const res = await deletarFuncionario(id)
    if (res.error) setErro(res.error)
    setExcluindo(null)
  }

  const ativos = funcionarios.filter(f => f.status === 'ativo').length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
            {t(tx.employees2.title)}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {ativos} {ativos !== 1 ? t(tx.employees2.subtitlePl) : t(tx.employees2.subtitle)}
          </p>
        </div>
        <button
          onClick={abrirCriar}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          {t(tx.employees2.add)}
        </button>
      </div>

      {erro && (
        <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)' }}>
          {erro}
        </div>
      )}

      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
        {funcionarios.length === 0 ? (
          <div className="py-16 text-center" style={{ background: 'var(--card-bg)' }}>
            <svg className="mx-auto mb-3" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--muted)' }}>
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.employees2.noResults)}</p>
            <button onClick={abrirCriar} className="mt-3 text-sm font-medium" style={{ color: 'var(--accent)' }}>
              {t(tx.employees2.addFirst)}
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                {[t(tx.employees2.colName), t(tx.employees2.colEmail), t(tx.employees2.colRole), t(tx.employees2.colSalary), t(tx.employees2.colStatus), ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {funcionarios.map((f, i) => (
                <tr
                  key={f.id}
                  style={{
                    background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))',
                    borderBottom: '1px solid var(--card-border)',
                  }}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: 'var(--accent)' }}>
                        {f.nome.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{f.nome}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>{f.email ?? '—'}</td>
                  <td className="px-4 py-3 text-sm" style={{ color: 'var(--muted)' }}>{f.cargo ?? '—'}</td>
                  <td className="px-4 py-3 text-sm" style={{ color: 'var(--foreground)' }}>
                    {f.salario != null ? `$${f.salario.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-1 rounded-full text-xs font-medium"
                      style={{
                        background: f.status === 'ativo'
                          ? 'color-mix(in srgb, #22c55e 15%, transparent)'
                          : 'color-mix(in srgb, var(--muted) 15%, transparent)',
                        color: f.status === 'ativo' ? '#22c55e' : 'var(--muted)',
                      }}
                    >
                      {f.status === 'ativo' ? t(tx.employees2.statusActive) : t(tx.employees2.statusInact)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        onClick={() => abrirEditar(f)}
                        className="p-1.5 rounded-lg transition-colors"
                        style={{ color: 'var(--muted)' }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                      </button>
                      <button
                        onClick={() => handleDeletar(f.id)}
                        disabled={excluindo === f.id}
                        className="p-1.5 rounded-lg transition-colors"
                        style={{ color: 'var(--danger)' }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalAberto && (
        <FuncionarioModal
          funcionario={selecionado}
          onClose={() => setModalAberto(false)}
        />
      )}
    </div>
  )
}
