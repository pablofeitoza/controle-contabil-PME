'use client'

import { useTransition, useState, useRef } from 'react'
import { criarReembolso, editarReembolso } from '@/lib/actions/despesas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Reembolso, Funcionario } from '@/types'

interface ReembolsoModalProps {
  reembolso?: Reembolso | null
  funcionarios: Funcionario[]
  onClose: () => void
}

export default function ReembolsoModal({ reembolso, funcionarios, onClose }: ReembolsoModalProps) {
  const { t } = useLanguage()
  const acao = reembolso ? editarReembolso : criarReembolso
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  function handleAction(formData: FormData) {
    startTransition(async () => {
      const result = await acao(null, formData)
      if (result?.error) setErro(result.error)
      else onClose()
    })
  }

  const funcionariosAtivos = funcionarios.filter(f => f.status === 'ativo')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {reembolso ? t(tx.expenses2.reimbEdit) : t(tx.expenses2.reimbNew)}
          </h2>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <form ref={formRef} action={handleAction} className="space-y-4">
          {reembolso && <input type="hidden" name="id" value={reembolso.id} />}

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {t(tx.expenses2.reimbEmployee)} *
            </label>
            <select
              name="funcionario_id"
              required
              defaultValue={reembolso?.funcionario_id ?? ''}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            >
              <option value="">{t(tx.expenses2.reimbSelect)}</option>
              {funcionariosAtivos.map(f => (
                <option key={f.id} value={f.id}>{f.nome}{f.cargo ? ` — ${f.cargo}` : ''}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {t(tx.expenses2.reimbDesc)} *
            </label>
            <input
              name="descricao"
              type="text"
              required
              defaultValue={reembolso?.descricao ?? ''}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {t(tx.expenses2.reimbAmount)} *
              </label>
              <input
                name="valor"
                type="number"
                step="0.01"
                min="0.01"
                required
                defaultValue={reembolso?.valor ?? ''}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {t(tx.expenses2.reimbDate)} *
              </label>
              <input
                name="data"
                type="date"
                required
                defaultValue={reembolso?.data ?? new Date().toISOString().split('T')[0]}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {t(tx.expenses2.reimbStat)}
              </label>
              <select
                name="status"
                defaultValue={reembolso?.status ?? 'pendente'}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              >
                <option value="pendente">{t(tx.expenses2.reimbPend)}</option>
                <option value="aprovado">{t(tx.expenses2.reimbAppr)}</option>
                <option value="rejeitado">{t(tx.expenses2.reimbRej)}</option>
                <option value="pago">{t(tx.expenses2.reimbPaid)}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {t(tx.expenses2.reimbNotes)}
            </label>
            <textarea
              name="observacao"
              rows={2}
              defaultValue={reembolso?.observacao ?? ''}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm resize-none outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          {erro && (
            <p className="text-sm px-3 py-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>{erro}</p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}
            >
              {t(tx.common.cancel)}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {pending ? t(tx.expenses2.reimbSaving) : reembolso ? t(tx.common.save) : t(tx.common.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
