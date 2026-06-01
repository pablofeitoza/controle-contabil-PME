'use client'

import { useTransition, useState } from 'react'
import { criarEmpresa, editarEmpresa } from '@/lib/actions/empresas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Empresa } from '@/types'

interface EmpresaModalProps {
  empresa?: Empresa | null
  onClose: () => void
}

const PROVINCIAS = ['QC', 'ON', 'BC', 'AB', 'MB', 'SK', 'NS', 'NB', 'NL', 'PE', 'NT', 'YT', 'NU']

export default function EmpresaModal({ empresa, onClose }: EmpresaModalProps) {
  const { t } = useLanguage()
  const acao = empresa ? editarEmpresa : criarEmpresa
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  const SETORES = [
    t(tx.company2.sectorTech),
    t(tx.company2.sectorRetail),
    t(tx.company2.sectorConstr),
    t(tx.company2.sectorServs),
    t(tx.company2.sectorFood),
    t(tx.company2.sectorHealth),
    t(tx.company2.sectorEduc),
    t(tx.company2.sectorTransp),
    t(tx.company2.sectorOther),
  ]

  function handleAction(formData: FormData) {
    startTransition(async () => {
      const result = await acao(null, formData)
      if (result?.error) setErro(result.error)
      else onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="w-full max-w-xl rounded-xl p-6 space-y-4 overflow-y-auto max-h-[90vh]" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
            {empresa ? t(tx.company2.editTitle) : t(tx.company2.newTitle)}
          </h2>
          <button type="button" onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form action={handleAction} className="space-y-4">
          {empresa && <input type="hidden" name="id" value={empresa.id} />}

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.name)} *</label>
            <input name="nome" type="text" required defaultValue={empresa?.nome ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.neq)}</label>
              <input name="neq" type="text" defaultValue={empresa?.neq ?? ''}
                placeholder="ex: 1234567890"
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.sector)}</label>
              <select name="setor" defaultValue={empresa?.setor ?? ''}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                <option value="">{t(tx.company2.selectSector)}</option>
                {SETORES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>No. GST (CRA)</label>
              <input name="gst_number" type="text" defaultValue={empresa?.gst_number ?? ''}
                placeholder="ex: 123456789RT0001"
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>No. QST (Revenu QC)</label>
              <input name="qst_number" type="text" defaultValue={empresa?.qst_number ?? ''}
                placeholder="ex: 1234567890TQ0001"
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.address)}</label>
            <input name="endereco" type="text" defaultValue={empresa?.endereco ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.city)}</label>
              <input name="cidade" type="text" defaultValue={empresa?.cidade ?? ''}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.province)}</label>
              <select name="provincia" defaultValue={empresa?.provincia ?? 'QC'}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                {PROVINCIAS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.postalCode)}</label>
              <input name="cep" type="text" defaultValue={empresa?.cep ?? ''}
                placeholder="ex: H2X 1Y6"
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.phone)}</label>
              <input name="telefone" type="tel" defaultValue={empresa?.telefone ?? ''}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.company2.email)}</label>
              <input name="email" type="email" defaultValue={empresa?.email ?? ''}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
          </div>

          {erro && (
            <p className="text-sm px-3 py-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
              {erro}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.company2.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.company2.saving) : empresa ? t(tx.company2.save) : t(tx.company2.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
