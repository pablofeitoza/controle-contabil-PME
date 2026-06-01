'use client'

import { useTransition, useRef, useState } from 'react'
import { criarDespesa, editarDespesa } from '@/lib/actions/despesas'
import { criarCategoria } from '@/lib/actions/categorias'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { Despesa, Categoria, Conta, Funcionario } from '@/types'

interface DespesaModalProps {
  despesa?: Despesa | null
  categorias: Categoria[]
  contas: Conta[]
  funcionarios: Funcionario[]
  onClose: () => void
  tituloExtra?: string
}

const TAXA_KM_CRA = 0.72

export default function DespesaModal({ despesa, categorias, contas, funcionarios, onClose, tituloExtra }: DespesaModalProps) {
  const { t, lang } = useLanguage()
  const acao = despesa?.id ? editarDespesa : criarDespesa
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const [tipo, setTipo] = useState<string>(despesa?.tipo ?? 'variavel')
  const [km, setKm] = useState<number>(despesa?.km ?? 0)
  const [taxaKm, setTaxaKm] = useState<number>(despesa?.taxa_km ?? TAXA_KM_CRA)
  const [categoriasExtra, setCategoriasExtra] = useState<Categoria[]>([])
  const [novaCategoria, setNovaCategoria] = useState('')
  const [criandoCategoria, setCriandoCategoria] = useState(false)
  const [salvandoCategoria, setSalvandoCategoria] = useState(false)

  async function handleCriarCategoria() {
    if (!novaCategoria.trim()) return
    setSalvandoCategoria(true)
    const result = await criarCategoria(novaCategoria.trim(), 'despesa')
    setSalvandoCategoria(false)
    if ('error' in result) return
    setCategoriasExtra(prev => [...prev, result as Categoria])
    setNovaCategoria('')
    setCriandoCategoria(false)
  }

  const valorKm = tipo === 'quilometragem' ? +(km * taxaKm).toFixed(2) : null

  function handleAction(formData: FormData) {
    startTransition(async () => {
      const result = await acao(null, formData)
      if (result?.error) setErro(result.error)
      else onClose()
    })
  }

  const categoriasDespesa = [...categorias, ...categoriasExtra].filter(c => c.tipo === 'despesa')
  const input = 'w-full px-3.5 py-2.5 rounded-lg text-sm outline-none'
  const inputStyle = { background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }
  const labelStyle = { color: 'var(--foreground)' }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
              {despesa?.id ? t(tx.expenses.edit) : t(tx.expenses.new)}
            </h2>
            {tituloExtra && <span className="text-xs font-normal" style={{ color: 'var(--accent)' }}>{tituloExtra}</span>}
          </div>
          <button onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <form ref={formRef} action={handleAction} className="space-y-4">
          {despesa?.id && <input type="hidden" name="id" value={despesa.id} />}
          {valorKm !== null && <input type="hidden" name="valor" value={valorKm} />}

          {erro && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {erro}
            </div>
          )}

          {/* Tipo */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.type)}</label>
            <select name="tipo" value={tipo} onChange={e => setTipo(e.target.value)} className={input} style={inputStyle}>
              <option value="variavel">{t(tx.expenses.variable)}</option>
              <option value="fixa">{t(tx.expenses.fixed)}</option>
              <option value="quilometragem">{t(tx.expenses.mileage)}</option>
            </select>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.description)}</label>
            <input name="descricao" type="text" required defaultValue={despesa?.descricao ?? ''} className={input} style={inputStyle} />
          </div>

          {/* Quilometragem ou Valor */}
          {tipo === 'quilometragem' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.km)}</label>
                <input name="km" type="number" step="0.1" min="0" required value={km === 0 ? '' : km} onChange={e => setKm(parseFloat(e.target.value) || 0)} className={input} style={inputStyle} />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.rateKm)}</label>
                <input name="taxa_km" type="number" step="0.0001" min="0" value={taxaKm === 0 ? '' : taxaKm} onChange={e => setTaxaKm(parseFloat(e.target.value) || TAXA_KM_CRA)} className={input} style={inputStyle} />
              </div>
              <div className="col-span-2 rounded-lg px-3.5 py-2.5 text-sm" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)' }}>
                {t(tx.expenses.calculated)}: <strong>${valorKm?.toFixed(2)}</strong>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.amount)} ($)</label>
              <input name="valor" type="number" step="0.01" min="0.01" required defaultValue={despesa?.valor ?? ''} className={input} style={inputStyle} />
            </div>
          )}

          {/* Data e Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.date)}</label>
              <input name="data" type="date" required defaultValue={despesa?.data ?? new Date().toISOString().split('T')[0]} className={input} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.status)}</label>
              <select name="status" defaultValue={despesa?.status ?? 'pago'} className={input} style={inputStyle}>
                <option value="pago">{t(tx.status.paid)}</option>
                <option value="pendente">{t(tx.status.pending)}</option>
              </select>
            </div>
          </div>

          {/* Categoria e Conta */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.category)}</label>
                <button type="button" onClick={() => setCriandoCategoria(v => !v)} className="text-xs flex items-center gap-1" style={{ color: 'var(--accent)' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  {lang === 'fr' ? 'Nouvelle' : lang === 'en' ? 'New' : 'Nova'}
                </button>
              </div>
              {criandoCategoria && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={novaCategoria}
                    onChange={e => setNovaCategoria(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleCriarCategoria())}
                    placeholder={lang === 'fr' ? 'Nom de la catégorie' : lang === 'en' ? 'Category name' : 'Nome da categoria'}
                    className={`flex-1 ${input}`}
                    style={{ ...inputStyle, border: '1px solid var(--accent)' }}
                    autoFocus
                  />
                  <button type="button" onClick={handleCriarCategoria} disabled={salvandoCategoria} className="px-3 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'var(--accent)' }}>
                    {salvandoCategoria ? '...' : lang === 'fr' ? 'Créer' : lang === 'en' ? 'Create' : 'Criar'}
                  </button>
                </div>
              )}
              <select name="categoria_id" defaultValue={despesa?.categoria_id ?? ''} className={input} style={inputStyle}>
                <option value="">{t(tx.expenses.noCategory)}</option>
                {categoriasDespesa.map(c => <option key={c.id} value={c.id}>{translateCategoria(c.nome, lang)}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.account)}</label>
              <select name="conta_id" defaultValue={despesa?.conta_id ?? contas[0]?.id ?? ''} className={input} style={inputStyle}>
                <option value="">{t(tx.expenses.noAccount)}</option>
                {contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
          </div>

          {/* Funcionário */}
          {funcionarios.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.employee)}</label>
              <select name="funcionario_id" defaultValue={despesa?.funcionario_id ?? ''} className={input} style={inputStyle}>
                <option value="">{t(tx.expenses.noEmployee)}</option>
                {funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </div>
          )}

          {/* Observação */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.notes)}</label>
            <textarea name="observacao" rows={2} defaultValue={despesa?.observacao ?? ''} className={`${input} resize-none`} style={inputStyle} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.common.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.expenses.saving) : despesa?.id ? t(tx.common.save) : t(tx.common.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
