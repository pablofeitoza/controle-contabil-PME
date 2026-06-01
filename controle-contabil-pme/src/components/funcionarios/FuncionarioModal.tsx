'use client'

import { useTransition, useState, useRef } from 'react'
import { criarFuncionario, editarFuncionario } from '@/lib/actions/funcionarios'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Funcionario } from '@/types'

interface FuncionarioModalProps {
  funcionario?: Funcionario | null
  onClose: () => void
}

export default function FuncionarioModal({ funcionario, onClose }: FuncionarioModalProps) {
  const { t } = useLanguage()
  const acao = funcionario ? editarFuncionario : criarFuncionario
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

  const input = 'w-full px-3.5 py-2.5 rounded-lg text-sm outline-none'
  const inputStyle = { background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }
  const labelStyle = { color: 'var(--foreground)' }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {funcionario ? t(tx.employees.edit) : t(tx.employees.new)}
          </h2>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <form ref={formRef} action={handleAction} className="space-y-4">
          {funcionario && <input type="hidden" name="id" value={funcionario.id} />}

          {erro && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {erro}
            </div>
          )}

          {/* Nome */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.employees.name)} *</label>
            <input name="nome" type="text" required defaultValue={funcionario?.nome ?? ''} className={input} style={inputStyle} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.employees.email)}</label>
              <input name="email" type="email" defaultValue={funcionario?.email ?? ''} className={input} style={inputStyle} />
            </div>

            {/* Cargo */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.employees.role)}</label>
              <input name="cargo" type="text" defaultValue={funcionario?.cargo ?? ''} className={input} style={inputStyle} />
            </div>

            {/* Salário */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.employees.salary)}</label>
              <input name="salario" type="number" step="0.01" min="0" defaultValue={funcionario?.salario ?? ''} className={input} style={inputStyle} />
            </div>

            {/* Data admissão */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.employees.hireDate)}</label>
              <input name="data_admissao" type="date" defaultValue={funcionario?.data_admissao ?? ''} className={input} style={inputStyle} />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.status)}</label>
            <select name="status" defaultValue={funcionario?.status ?? 'ativo'} className={input} style={inputStyle}>
              <option value="ativo">{t(tx.common.active)}</option>
              <option value="inativo">{t(tx.employees.inactive)}</option>
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.common.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.common.loading) : funcionario ? t(tx.common.save) : t(tx.common.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
