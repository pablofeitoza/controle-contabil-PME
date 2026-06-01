'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deletarEmpresa } from '@/lib/actions/empresas'
import EmpresaModal from './EmpresaModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Empresa } from '@/types'

interface EmpresaClientProps {
  empresas: Empresa[]
  empresaAtiva: Empresa | null
}

export default function EmpresaClient({ empresas, empresaAtiva }: EmpresaClientProps) {
  const { t } = useLanguage()
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState<Empresa | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const router = useRouter()

  const ROLE_LABELS: Record<string, string> = {
    admin:      t(tx.company2.roleAdmin),
    contador:   t(tx.company2.roleAccounting),
    funcionario:t(tx.company2.roleEmployee),
    leitura:    t(tx.company2.roleReadOnly),
  }

  const ROLE_DESC: Record<string, string> = {
    admin:       t(tx.company2.roleAdminDesc),
    contador:    t(tx.company2.roleAccDesc),
    funcionario: t(tx.company2.roleEmpDesc),
    leitura:     t(tx.company2.roleRODesc),
  }

  async function handleDeletar(id: string, nome: string) {
    if (!confirm(`${t(tx.common.delete)} "${nome}"?`)) return
    setExcluindo(id)
    await deletarEmpresa(id)
    setExcluindo(null)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.company.title)}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{t(tx.company.subtitle)}</p>
        </div>
        <button
          onClick={() => { setEditando(null); setModal(true) }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t(tx.company.new)}
        </button>
      </div>

      {empresas.length === 0 ? (
        <div className="rounded-xl p-12 text-center" style={{ background: 'var(--card-bg)', border: '2px dashed var(--card-border)' }}>
          <div className="text-4xl mb-4">🏢</div>
          <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--foreground)' }}>{t(tx.company.none)}</h2>
          <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>{t(tx.company.subtitle)}</p>
          <button
            onClick={() => { setEditando(null); setModal(true) }}
            className="px-5 py-2.5 rounded-lg text-sm font-medium text-white"
            style={{ background: 'var(--accent)' }}
          >
            {t(tx.company.createFirst)}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {empresas.map(e => (
            <div key={e.id} className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: e.id === empresaAtiva?.id ? '1px solid var(--accent)' : '1px solid var(--card-border)' }}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-lg font-bold" style={{ background: 'var(--accent)' }}>
                    {e.nome[0]?.toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold" style={{ color: 'var(--foreground)' }}>{e.nome}</h3>
                      {e.id === empresaAtiva?.id && (
                        <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{ background: 'var(--accent)', fontSize: 10 }}>{t(tx.common.active)}</span>
                      )}
                    </div>
                    {e.setor && <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{e.setor}</p>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setEditando(e); setModal(true) }} className="p-2 rounded-lg" style={{ color: 'var(--muted)', border: '1px solid var(--card-border)' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button onClick={() => handleDeletar(e.id, e.nome)} disabled={excluindo === e.id} className="p-2 rounded-lg" style={{ color: 'var(--danger)', border: '1px solid var(--card-border)' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'NEQ',                    val: e.neq },
                  { label: 'No. GST',                val: e.gst_number },
                  { label: 'No. QST',                val: e.qst_number },
                  { label: t(tx.company2.province),  val: e.provincia },
                  { label: t(tx.company2.city),      val: e.cidade },
                  { label: t(tx.company2.phone),     val: e.telefone },
                  { label: t(tx.company2.email),     val: e.email },
                  { label: t(tx.company2.postalCode),val: e.cep },
                ].filter(item => item.val).map(item => (
                  <div key={item.label} className="rounded-lg p-2.5" style={{ background: 'var(--background)' }}>
                    <p className="text-xs mb-0.5" style={{ color: 'var(--muted)' }}>{item.label}</p>
                    <p className="text-xs font-medium truncate" style={{ color: 'var(--foreground)' }}>{item.val}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Permissões info */}
      <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-base font-semibold mb-3" style={{ color: 'var(--foreground)' }}>{t(tx.company.roles)}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(ROLE_LABELS).map(([role, label]) => (
            <div key={role} className="rounded-lg p-3 text-center" style={{ background: 'var(--background)', border: '1px solid var(--card-border)' }}>
              <p className="text-xs font-semibold mb-1" style={{ color: 'var(--foreground)' }}>{label}</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>{ROLE_DESC[role]}</p>
            </div>
          ))}
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--muted)' }}>{t(tx.company2.rolesInvite)}</p>
      </div>

      {modal && (
        <EmpresaModal empresa={editando} onClose={() => { setModal(false); setEditando(null) }} />
      )}
    </div>
  )
}
