'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'

interface Connection {
  realm_id: string
  company_name: string | null
  token_expires_at: string
  updated_at: string
}

interface QuickBooksClientProps {
  connection: Connection | null
}

const EXPORTS = [
  { tipo: 'clientes',    label: 'Clients / Clientes',        icon: '👥', desc: 'Tous les clients enregistrés' },
  { tipo: 'faturas',     label: 'Factures / Faturas',         icon: '🧾', desc: 'Faturas enviadas/pagas com TPS/TVQ — exclui rascunhos' },
  { tipo: 'despesas',    label: 'Dépenses / Despesas',        icon: '💳', desc: 'Dépenses opérationnelles par catégorie (module Despesas)' },
  { tipo: 'quilometragem', label: 'Kilométrage / Quilometragem',    icon: '🚗', desc: 'Km profissional → conta Automobile/Vehicle no QB (T2125)' },
  { tipo: 'reembolsos',   label: 'Remboursements / Reembolsos',   icon: '🔄', desc: 'Remboursements de dépenses aux employés (approuvés/payés)' },
  { tipo: 'transacoes',   label: 'Transactions / Transações',     icon: '💰', desc: 'Receitas e despesas do livro caixa (journal entries + purchases)' },
  { tipo: 'folha',        label: 'Paie / Folha',                  icon: '👤', desc: 'Folha detalhada: QPP, AE, RQAP, FSS — pronto para T4/RL-1' },
]

export default function QuickBooksClient({ connection }: QuickBooksClientProps) {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [conn, setConn] = useState(connection)
  const [exportando, setExportando] = useState<string | null>(null)
  const [resultados, setResultados] = useState<Record<string, { ok: number; erros: string[]; resumo?: { entradas: number; totalKm: number; totalValor: number; periodo: string } | null }>>({})
  const [ano, setAno] = useState(new Date().getFullYear())
  const [desconectando, setDesconectando] = useState(false)
  const [banner, setBanner] = useState<{ tipo: 'success' | 'error'; msg: string } | null>(null)

  useEffect(() => {
    const c = searchParams.get('connected')
    const e = searchParams.get('error')
    if (c === '1') {
      setBanner({ tipo: 'success', msg: 'QuickBooks conectado com sucesso!' })
      router.replace('/dashboard/quickbooks')
      // Refresh page data
      window.location.reload()
    }
    if (e) {
      const msgs: Record<string, string> = {
        cancelled: 'Autorização cancelada.',
        invalid:   'Parâmetros inválidos.',
        token:     'Erro ao obter token. Tente novamente.',
      }
      setBanner({ tipo: 'error', msg: msgs[e] ?? 'Erro desconhecido.' })
      router.replace('/dashboard/quickbooks')
    }
  }, [searchParams, router])

  async function handleExportar(tipo: string) {
    setExportando(tipo)
    setResultados(r => ({ ...r, [tipo]: { ok: 0, erros: [] } }))
    try {
      const res = await fetch('/api/quickbooks/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, ano }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setResultados(r => ({ ...r, [tipo]: data }))
    } catch (e) {
      setResultados(r => ({ ...r, [tipo]: { ok: 0, erros: [(e as Error).message] } }))
    } finally {
      setExportando(null)
    }
  }

  async function handleDesconectar() {
    if (!confirm('Desconectar o QuickBooks?')) return
    setDesconectando(true)
    await fetch('/api/quickbooks/disconnect', { method: 'POST' })
    setConn(null)
    setDesconectando(false)
  }

  const anos = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>QuickBooks</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          Exporte seus dados para o QuickBooks Online — pronto para o contador
        </p>
      </div>

      {banner && (
        <div className="px-4 py-3 rounded-lg text-sm" style={{
          background: banner.tipo === 'success' ? 'color-mix(in srgb, #22c55e 12%, transparent)' : 'color-mix(in srgb, #ef4444 12%, transparent)',
          color: banner.tipo === 'success' ? '#16a34a' : '#ef4444',
          border: `1px solid ${banner.tipo === 'success' ? 'color-mix(in srgb, #22c55e 30%, transparent)' : 'color-mix(in srgb, #ef4444 30%, transparent)'}`,
        }}>
          {banner.msg}
        </div>
      )}

      {/* Status de conexão */}
      <div className="rounded-2xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* QB logo placeholder */}
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg" style={{ background: '#2CA01C' }}>
              QB
            </div>
            <div>
              <p className="font-semibold" style={{ color: 'var(--foreground)' }}>QuickBooks Online</p>
              {conn ? (
                <>
                  <p className="text-sm" style={{ color: '#22c55e' }}>
                    ● Conectado{conn.company_name ? ` — ${conn.company_name}` : ''}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                    Última sincronização: {new Date(conn.updated_at).toLocaleDateString('fr-CA')}
                  </p>
                </>
              ) : (
                <p className="text-sm" style={{ color: 'var(--muted)' }}>● Não conectado</p>
              )}
            </div>
          </div>
          {conn ? (
            <button
              onClick={handleDesconectar}
              disabled={desconectando}
              className="px-4 py-2 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--danger)', color: 'var(--danger)' }}
            >
              {desconectando ? 'Desconectando...' : 'Desconectar'}
            </button>
          ) : (
            <a
              href="/api/quickbooks/auth"
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
              style={{ background: '#2CA01C' }}
            >
              Conectar QuickBooks
            </a>
          )}
        </div>
      </div>

      {/* Exportação */}
      {conn && (
        <div className="rounded-2xl p-6 space-y-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold" style={{ color: 'var(--foreground)' }}>Exportar dados</h2>
            <div className="flex items-center gap-2">
              <label className="text-sm" style={{ color: 'var(--muted)' }}>Ano fiscal:</label>
              <select
                value={ano}
                onChange={e => setAno(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              >
                {anos.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {EXPORTS.map(ex => {
              const res = resultados[ex.tipo]
              const emAndamento = exportando === ex.tipo
              return (
                <div key={ex.tipo} className="flex items-center justify-between p-4 rounded-xl" style={{ background: 'var(--background)', border: '1px solid var(--card-border)' }}>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{ex.icon}</span>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{ex.label}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>{ex.desc}</p>
                      {res && (
                        <p className="text-xs mt-1" style={{ color: res.erros.length === 0 ? '#22c55e' : '#f97316' }}>
                          ✓ {res.ok} exportado{res.ok !== 1 ? 's' : ''}
                          {res.erros.length > 0 && ` · ${res.erros.length} erro${res.erros.length !== 1 ? 's' : ''}`}
                        </p>
                      )}
                      {res?.resumo && (
                        <p className="text-xs mt-0.5 font-medium" style={{ color: 'var(--accent)' }}>
                          {res.resumo.totalKm.toLocaleString('fr-CA')} km · ${res.resumo.totalValor.toFixed(2)} · {res.resumo.entradas} entrada{res.resumo.entradas !== 1 ? 's' : ''}
                        </p>
                      )}
                      {res?.erros.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {res.erros.slice(0, 3).map((e, i) => (
                            <li key={i} className="text-xs" style={{ color: 'var(--danger)' }}>• {e}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleExportar(ex.tipo)}
                    disabled={!!exportando}
                    className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 flex-none"
                    style={{ background: 'var(--accent)' }}
                  >
                    {emAndamento ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                        Exportando...
                      </span>
                    ) : 'Exportar'}
                  </button>
                </div>
              )
            })}
          </div>

          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            * Se um registro já existir no QuickBooks com o mesmo nome, o QB pode retornar um erro de duplicata. Isso é normal — o dado já está lá.
          </p>
        </div>
      )}

      {!conn && (
        <div className="rounded-2xl p-8 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Conecte sua conta QuickBooks para começar a exportar os dados para o seu contador.
          </p>
        </div>
      )}
    </div>
  )
}
