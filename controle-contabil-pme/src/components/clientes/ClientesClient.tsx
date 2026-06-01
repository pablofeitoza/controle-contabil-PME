'use client'

import { useState } from 'react'
import { deletarCliente } from '@/lib/actions/clientes'
import ClienteModal from './ClienteModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Cliente } from '@/types'

interface Props {
  clientes: Cliente[]
}

export default function ClientesClient({ clientes }: Props) {
  const { t } = useLanguage()
  const [modalAberto, setModalAberto] = useState(false)
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null)
  const [deletando, setDeletando] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const handleEditar = (c: Cliente) => { setClienteEditando(c); setModalAberto(true) }
  const handleNovo = () => { setClienteEditando(null); setModalAberto(true) }
  const handleFechar = () => { setModalAberto(false); setClienteEditando(null) }

  const handleDeletar = async (id: string) => {
    if (!confirm(t(tx.clients2.confirmDel))) return
    setDeletando(id)
    setErro(null)
    const result = await deletarCliente(id)
    if (result.error) setErro(result.error)
    setDeletando(null)
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.clients2.title)}</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{clientes.length} {t(tx.clients2.title).toLowerCase()}</p>
          </div>
          <button onClick={handleNovo}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white"
            style={{ background: 'var(--accent)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            {t(tx.clients2.new)}
          </button>
        </div>

        {erro && (
          <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
            {erro}
          </div>
        )}

        {clientes.length === 0 ? (
          <div className="rounded-xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.noClients)}</p>
          </div>
        ) : (
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                  <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.name)}</th>
                  <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.email)}</th>
                  <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.phone)}</th>
                  <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.city)}</th>
                  <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.clients2.actions)}</th>
                </tr>
              </thead>
              <tbody>
                {clientes.map((c, i) => (
                  <tr key={c.id} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'var(--background)', borderBottom: '1px solid var(--card-border)' }}>
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--foreground)' }}>{c.nome}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>{c.email ?? '—'}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>{c.telefone ?? '—'}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>{c.cidade ? `${c.cidade}, ${c.provincia}` : '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => handleEditar(c)} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--muted)' }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button onClick={() => handleDeletar(c.id)} disabled={deletando === c.id} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: 'var(--danger)' }}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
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

      <ClienteModal aberto={modalAberto} onFechar={handleFechar} cliente={clienteEditando} />
    </>
  )
}
