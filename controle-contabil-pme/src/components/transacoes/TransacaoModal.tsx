'use client'

import { useTransition, useState, useRef } from 'react'
import { criarTransacao, editarTransacao } from '@/lib/actions/transacoes'
import { criarCategoria } from '@/lib/actions/categorias'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { Transacao, Categoria, Conta } from '@/types'

interface Props {
  aberto: boolean
  onFechar: () => void
  transacao?: Transacao | null
  categorias: Categoria[]
  contas: Conta[]
}

export default function TransacaoModal({ aberto, onFechar, transacao, categorias, contas }: Props) {
  const { t, lang } = useLanguage()
  const action = transacao ? editarTransacao : criarTransacao
  const [isPending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [tipo, setTipo] = useState<'receita' | 'despesa'>(transacao?.tipo ?? 'receita')
  const [categoriasExtra, setCategoriasExtra] = useState<Categoria[]>([])
  const [novaCategoria, setNovaCategoria] = useState('')
  const [criandoCategoria, setCriandoCategoria] = useState(false)
  const [salvandoCategoria, setSalvandoCategoria] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  async function handleCriarCategoria() {
    if (!novaCategoria.trim()) return
    setSalvandoCategoria(true)
    const result = await criarCategoria(novaCategoria.trim(), tipo)
    setSalvandoCategoria(false)
    if ('error' in result) return
    setCategoriasExtra(prev => [...prev, result as Categoria])
    setNovaCategoria('')
    setCriandoCategoria(false)
  }

  function handleAction(formData: FormData) {
    startTransition(async () => {
      const result = await action(null, formData)
      if (result?.error) setErro(result.error)
      else onFechar()
    })
  }

  const hoje = new Date().toISOString().split('T')[0]

  if (!aberto) return null

  const categoriasFiltradas = (t: string) =>
    [...categorias, ...categoriasExtra].filter((c) => c.tipo === t)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {transacao ? t(tx.transactions.edit) : t(tx.transactions.new)}
          </h2>
          <button onClick={onFechar} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form ref={formRef} action={handleAction} className="space-y-4">
          {transacao && <input type="hidden" name="id" value={transacao.id} />}

          {erro && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {erro}
            </div>
          )}

          {/* Tipo: receita/despesa */}
          <input type="hidden" name="tipo" value={tipo} />
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.type)}</label>
            <div className="grid grid-cols-2 gap-2">
              {(['receita', 'despesa'] as const).map((op) => {
                const ativo = tipo === op
                const cor = op === 'receita' ? 'var(--success)' : 'var(--danger)'
                return (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setTipo(op)}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all"
                    style={{
                      border: `2px solid ${ativo ? cor : 'var(--card-border)'}`,
                      background: ativo ? `color-mix(in srgb, ${cor} 12%, transparent)` : 'transparent',
                      color: ativo ? cor : 'var(--muted)',
                    }}
                  >
                    {op === 'receita' ? t(tx.transactions.revenuLabel) : t(tx.transactions.depenseLabel)}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.description)}</label>
            <input name="descricao" required defaultValue={transacao?.descricao} placeholder="Ex: Loyer bureau" className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          {/* Valor e Data */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.amountLabel)}</label>
              <input name="valor" type="number" step="0.01" min="0.01" required defaultValue={transacao?.valor} placeholder="0,00" className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.date)}</label>
              <input name="data" type="date" required defaultValue={transacao?.data ?? hoje} className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>
          </div>

          {/* Categoria */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.category)}</label>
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
                  className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
                  style={{ background: 'var(--background)', border: '1px solid var(--accent)', color: 'var(--foreground)' }}
                  autoFocus
                />
                <button type="button" onClick={handleCriarCategoria} disabled={salvandoCategoria} className="px-3 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'var(--accent)' }}>
                  {salvandoCategoria ? '...' : lang === 'fr' ? 'Créer' : lang === 'en' ? 'Create' : 'Criar'}
                </button>
              </div>
            )}
            <select name="categoria_id" defaultValue={transacao?.categoria_id ?? ''} className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <option value="">{t(tx.transactions.noCategory)}</option>
              <optgroup label={t(tx.transactions.revenue)}>
                {categoriasFiltradas('receita').map((c) => <option key={c.id} value={c.id}>{translateCategoria(c.nome, lang)}</option>)}
              </optgroup>
              <optgroup label={t(tx.transactions.expenses)}>
                {categoriasFiltradas('despesa').map((c) => <option key={c.id} value={c.id}>{translateCategoria(c.nome, lang)}</option>)}
              </optgroup>
            </select>
          </div>

          {/* Conta */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.account)}</label>
            <select name="conta_id" defaultValue={transacao?.conta_id ?? contas[0]?.id ?? ''} className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <option value="">{t(tx.transactions.noAccount)}</option>
              {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.status)}</label>
            <select name="status" defaultValue={transacao?.status ?? 'efetivado'} className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <option value="efetivado">{t(tx.status.completed)}</option>
              <option value="pendente">{t(tx.status.pending)}</option>
            </select>
          </div>

          {/* Observação */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.transactions.notes)}</label>
            <textarea name="observacao" defaultValue={transacao?.observacao ?? ''} rows={2} placeholder="..." className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none resize-none" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onFechar} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.transactions.cancel)}
            </button>
            <button type="submit" disabled={isPending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
              {isPending ? t(tx.transactions.saving) : transacao ? t(tx.transactions.save) : t(tx.transactions.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
