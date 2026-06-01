'use client'

import { useActionState } from 'react'
import { criarCliente, editarCliente } from '@/lib/actions/clientes'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Cliente } from '@/types'

interface Props {
  aberto: boolean
  onFechar: () => void
  cliente?: Cliente | null
}

const provincias = ['QC', 'ON', 'BC', 'AB', 'MB', 'SK', 'NS', 'NB', 'NL', 'PE', 'YT', 'NT', 'NU']

export default function ClienteModal({ aberto, onFechar, cliente }: Props) {
  const { t } = useLanguage()
  const action = cliente ? editarCliente : criarCliente
  const [state, , isPending] = useActionState(action, null)

  const handleAction = async (formData: FormData) => {
    const result = await action(null, formData)
    if (!result?.error) onFechar()
  }

  if (!aberto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl overflow-y-auto max-h-[90vh]"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {cliente ? t(tx.clients2.edit) : t(tx.clients2.new)}
          </h2>
          <button onClick={onFechar} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form action={handleAction} className="space-y-4">
          {cliente && <input type="hidden" name="id" value={cliente.id} />}

          {state?.error && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {state.error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            <Field label={`${t(tx.clients2.name)} *`} name="nome" defaultValue={cliente?.nome} placeholder={t(tx.clients2.phName)} required />
            <Field label={t(tx.clients2.email)} name="email" type="email" defaultValue={cliente?.email ?? ''} placeholder={t(tx.clients2.phEmail)} />
            <Field label={t(tx.clients2.phone)} name="telefone" defaultValue={cliente?.telefone ?? ''} placeholder={t(tx.clients2.phPhone)} />
            <Field label={t(tx.clients2.address)} name="endereco" defaultValue={cliente?.endereco ?? ''} placeholder={t(tx.clients2.phAddress)} />

            <div className="grid grid-cols-2 gap-3">
              <Field label={t(tx.clients2.city)} name="cidade" defaultValue={cliente?.cidade ?? ''} placeholder={t(tx.clients2.phCity)} />
              <div className="space-y-1.5">
                <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.clients2.province)}</label>
                <select name="provincia" defaultValue={cliente?.provincia ?? 'QC'}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                  {provincias.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t(tx.clients2.postalCode)} name="cep" defaultValue={cliente?.cep ?? ''} placeholder="H1A 1A1" />
              <Field label={t(tx.clients2.companyNo)} name="numero_empresa" defaultValue={cliente?.numero_empresa ?? ''} placeholder="1234567890" />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onFechar} className="flex-1 py-2.5 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.clients2.cancel)}
            </button>
            <button type="submit" disabled={isPending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: 'var(--accent)' }}>
              {isPending ? t(tx.clients2.saving) : cliente ? t(tx.clients2.save) : t(tx.clients2.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({ label, name, defaultValue, placeholder, type = 'text', required }: {
  label: string; name: string; defaultValue?: string; placeholder?: string; type?: string; required?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{label}</label>
      <input name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} required={required}
        className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
        style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
    </div>
  )
}
