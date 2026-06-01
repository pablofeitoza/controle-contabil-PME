'use client'

import { useTransition, useState } from 'react'
import { criarTarefa, editarTarefa } from '@/lib/actions/tarefas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Tarefa, TarefaStatus } from '@/types'

interface TarefaModalProps {
  tarefa?: Tarefa | null
  statusInicial?: TarefaStatus
  onClose: () => void
}

export default function TarefaModal({ tarefa, statusInicial = 'pendente', onClose }: TarefaModalProps) {
  const { t } = useLanguage()
  const acao = tarefa ? editarTarefa : criarTarefa
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  function handleAction(formData: FormData) {
    if (!tarefa) formData.set('status', statusInicial)
    startTransition(async () => {
      const result = await acao(null, formData)
      if (result?.error) setErro(result.error)
      else onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-md rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
            {tarefa ? t(tx.tasks2.editTitle) : t(tx.tasks2.newTitle)}
          </h2>
          <button type="button" onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form action={handleAction} className="space-y-4">
          {tarefa && <input type="hidden" name="id" value={tarefa.id} />}
          {tarefa && <input type="hidden" name="status" value={tarefa.status} />}

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.tasks2.titleField)} *</label>
            <input name="titulo" type="text" required defaultValue={tarefa?.titulo ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.tasks2.description)}</label>
            <textarea name="descricao" rows={3} defaultValue={tarefa?.descricao ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm resize-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.tasks2.priority)}</label>
              <select name="prioridade" defaultValue={tarefa?.prioridade ?? 'media'}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                <option value="baixa">🟢 {t(tx.tasks2.priorityLow)}</option>
                <option value="media">🟡 {t(tx.tasks2.priorityMed)}</option>
                <option value="alta">🔴 {t(tx.tasks2.priorityHigh)}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.tasks2.dueDate)}</label>
              <input name="data_vencimento" type="date" defaultValue={tarefa?.data_vencimento ?? ''}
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
              {t(tx.tasks2.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.tasks2.saving) : tarefa ? t(tx.tasks2.save) : t(tx.tasks2.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
