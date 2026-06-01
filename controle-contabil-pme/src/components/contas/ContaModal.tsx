'use client'

import { useTransition, useState } from 'react'
import { criarConta, editarConta } from '@/lib/actions/contas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Conta } from '@/types'

interface Props {
  aberto: boolean
  onFechar: () => void
  conta?: Conta | null
}

export default function ContaModal({ aberto, onFechar, conta }: Props) {
  const { t } = useLanguage()
  const action = conta ? editarConta : criarConta
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  function handleAction(formData: FormData) {
    startTransition(async () => {
      const result = await action(null, formData)
      if (result?.error) setErro(result.error)
      else onFechar()
    })
  }

  if (!aberto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div
        className="w-full max-w-md rounded-2xl p-6 shadow-xl"
        style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {conta ? t(tx.accounts2.edit) : t(tx.accounts2.new)}
          </h2>
          <button onClick={onFechar} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form action={handleAction} className="space-y-4">
          {conta && <input type="hidden" name="id" value={conta.id} />}

          {erro && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {erro}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.accounts2.name)}</label>
            <input
              name="nome" required defaultValue={conta?.nome}
              placeholder="Ex: Banque Nationale – Principal"
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.accounts2.type)}</label>
            <select
              name="tipo" defaultValue={conta?.tipo ?? 'corrente'}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            >
              <option value="corrente">{t(tx.accounts2.typeChecking)}</option>
              <option value="poupanca">{t(tx.accounts2.typeSavings)}</option>
              <option value="caixa">{t(tx.accounts2.typeCash)}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.accounts2.balance)}</label>
            <input
              name="saldo_inicial" type="number" step="0.01" defaultValue={conta?.saldo_inicial ?? 0}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onFechar} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.accounts2.cancel)}
            </button>
            <button type="submit" disabled={isPending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
              {isPending ? t(tx.accounts2.saving) : conta ? t(tx.accounts2.save) : t(tx.accounts2.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
