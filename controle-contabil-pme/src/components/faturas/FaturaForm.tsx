'use client'

import { useState, useCallback, useTransition } from 'react'
import { criarFatura, atualizarFatura } from '@/lib/actions/faturas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Cliente, Fatura, ItemFatura } from '@/types'

const GST = 0.05
const QST = 0.09975

function arred(v: number) { return Math.round(v * 100) / 100 }

interface Item { descricao: string; quantidade: string; preco_unitario: string }

interface Props {
  clientes: Cliente[]
  fatura?: Fatura & { itens_fatura?: ItemFatura[] }
}

const FREQUENCIAS: Array<{ value: 'mensal' | 'trimestral' | 'anual'; fr: string; en: string; pt: string }> = [
  { value: 'mensal',     fr: 'Mensuel',      en: 'Monthly',    pt: 'Mensal' },
  { value: 'trimestral', fr: 'Trimestriel',  en: 'Quarterly',  pt: 'Trimestral' },
  { value: 'anual',      fr: 'Annuel',       en: 'Annual',     pt: 'Anual' },
]

const fmt = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
const hoje = () => new Date().toISOString().split('T')[0]
const em30Dias = () => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().split('T')[0] }

export default function FaturaForm({ clientes, fatura }: Props) {
  const { t, lang } = useLanguage()
  const isEditing = !!fatura

  const initItens: Item[] = fatura?.itens_fatura?.length
    ? fatura.itens_fatura.map(it => ({
        descricao: it.descricao,
        quantidade: String(it.quantidade),
        preco_unitario: String(it.preco_unitario),
      }))
    : [{ descricao: '', quantidade: '1', preco_unitario: '' }]

  const [itens, setItens] = useState<Item[]>(initItens)
  const [desconto, setDesconto] = useState(String(fatura?.desconto ?? '0'))
  const [recorrente, setRecorrente] = useState(fatura?.recorrente ?? false)
  const [frequencia, setFrequencia] = useState<'mensal' | 'trimestral' | 'anual'>(fatura?.frequencia ?? 'mensal')

  const action = isEditing ? atualizarFatura : criarFatura
  const [isPending, startTransition] = useTransition()
  const [erroForm, setErroForm] = useState<string | null>(null)

  const adicionarItem = () => setItens(prev => [...prev, { descricao: '', quantidade: '1', preco_unitario: '' }])
  const removerItem = (i: number) => setItens(prev => prev.filter((_, idx) => idx !== i))
  const atualizarItem = useCallback((i: number, campo: keyof Item, val: string) => {
    setItens(prev => prev.map((it, idx) => idx === i ? { ...it, [campo]: val } : it))
  }, [])

  const subtotal = arred(itens.reduce((acc, it) => {
    const q = parseFloat(it.quantidade) || 0
    const p = parseFloat(it.preco_unitario) || 0
    return acc + q * p
  }, 0))
  const desc = Math.min(parseFloat(desconto) || 0, subtotal)
  const base = arred(subtotal - desc)
  const gst = arred(base * GST)
  const qst = arred(base * QST)
  const total = arred(base + gst + qst)

  function handleSubmit(formData: FormData) {
    setErroForm(null)
    itens.forEach((it, i) => {
      formData.set(`item_descricao_${i}`, it.descricao)
      formData.set(`item_quantidade_${i}`, it.quantidade)
      formData.set(`item_preco_${i}`, it.preco_unitario)
    })
    formData.set('recorrente', String(recorrente))
    if (recorrente) formData.set('frequencia', frequencia)
    startTransition(async () => {
      const result = await action(null, formData)
      if (result?.error) setErroForm(result.error)
    })
  }

  return (
    <form action={handleSubmit} className="space-y-6 max-w-3xl">
      {isEditing && <input type="hidden" name="id" value={fatura!.id} />}

      {erroForm && (
        <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
          {erroForm}
        </div>
      )}

      {/* Cabeçalho da fatura */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.formClient)}</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.invoices2.formClient)} *</label>
            {clientes.length === 0 ? (
              <div className="px-3.5 py-2.5 rounded-lg text-sm" style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
                {t(tx.invoices2.formSelectClient)} <a href="/dashboard/clientes" className="underline" style={{ color: 'var(--accent)' }}>{t(tx.clients2.new)}</a>
              </div>
            ) : (
              <select name="cliente_id" required defaultValue={fatura?.cliente_id ?? ''}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                <option value="">{t(tx.invoices2.formSelectClient)}</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.invoices2.formIssueDate)} *</label>
            <input name="data_emissao" type="date" required defaultValue={fatura?.data_emissao ?? hoje()}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.invoices2.formDueDate)} *</label>
            <input name="data_vencimento" type="date" required defaultValue={fatura?.data_vencimento ?? em30Dias()}
              className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
          </div>
        </div>

        {/* Recorrência */}
        <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {lang === 'en' ? 'Recurring invoice' : lang === 'pt' ? 'Fatura recorrente' : 'Facture récurrente'}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {lang === 'en' ? 'Auto-generates a new draft on the next cycle' : lang === 'pt' ? 'Gera rascunho automaticamente no próximo ciclo' : 'Génère un brouillon automatiquement au prochain cycle'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecorrente(v => !v)}
              className="relative w-11 h-6 rounded-full transition-colors flex-shrink-0"
              style={{ background: recorrente ? 'var(--accent)' : 'var(--card-border)' }}
            >
              <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform"
                style={{ left: recorrente ? '22px' : '2px', transition: 'left .15s' }} />
            </button>
          </div>

          {recorrente && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {lang === 'en' ? 'Frequency' : lang === 'pt' ? 'Frequência' : 'Fréquence'}
              </label>
              <div className="flex gap-2 flex-wrap">
                {FREQUENCIAS.map(f => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFrequencia(f.value)}
                    className="px-3 py-1.5 rounded-lg text-sm font-medium"
                    style={frequencia === f.value
                      ? { background: 'var(--accent)', color: '#fff' }
                      : { border: '1px solid var(--card-border)', color: 'var(--muted)' }}
                  >
                    {f[lang as 'fr' | 'en' | 'pt']}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Itens */}
      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.formItems)}</h2>

        <div className="space-y-3">
          {/* Cabeçalho colunas */}
          <div className="grid gap-3 text-xs font-medium hidden md:grid" style={{ gridTemplateColumns: '1fr 80px 120px 100px 32px', color: 'var(--muted)' }}>
            <span>{t(tx.invoices2.formItemDesc)}</span><span className="text-right">{t(tx.invoices2.formItemQty)}</span><span className="text-right">{t(tx.invoices2.formItemPrice)}</span><span className="text-right">Total</span><span />
          </div>

          {itens.map((it, i) => {
            const totalItem = arred((parseFloat(it.quantidade) || 0) * (parseFloat(it.preco_unitario) || 0))
            return (
              <div key={i} className="grid gap-3 items-center" style={{ gridTemplateColumns: '1fr 80px 120px 100px 32px' }}>
                <input value={it.descricao} onChange={e => atualizarItem(i, 'descricao', e.target.value)}
                  placeholder={t(tx.invoices2.formItemDesc)} required
                  className="px-3 py-2 rounded-lg text-sm outline-none"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
                <input value={it.quantidade} onChange={e => atualizarItem(i, 'quantidade', e.target.value)}
                  type="number" min="0.001" step="0.001" required
                  className="px-3 py-2 rounded-lg text-sm outline-none text-right"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
                <input value={it.preco_unitario} onChange={e => atualizarItem(i, 'preco_unitario', e.target.value)}
                  type="number" min="0" step="0.01" placeholder="0.00" required
                  className="px-3 py-2 rounded-lg text-sm outline-none text-right"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
                <div className="px-3 py-2 rounded-lg text-sm text-right font-medium"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                  {fmt(totalItem)}
                </div>
                <button type="button" onClick={() => removerItem(i)} disabled={itens.length === 1}
                  className="p-1.5 rounded-lg disabled:opacity-30 hover:opacity-70" style={{ color: 'var(--danger)' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            )
          })}
        </div>

        <button type="button" onClick={adicionarItem}
          className="flex items-center gap-2 text-sm font-medium hover:opacity-70"
          style={{ color: 'var(--accent)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t(tx.invoices2.formAddItem)}
        </button>
      </div>

      {/* Totais e notas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Notas */}
        <div className="rounded-xl p-6 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.formNotes)}</h2>
          <textarea name="notas" rows={4} defaultValue={fatura?.notas ?? ''}
            placeholder={t(tx.invoices2.formNotes)}
            className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none resize-none"
            style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
        </div>

        {/* Resumo financeiro */}
        <div className="rounded-xl p-6 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.subtotal)}</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span style={{ color: 'var(--muted)' }}>{t(tx.invoices2.subtotal)}</span>
              <span style={{ color: 'var(--foreground)' }}>{fmt(subtotal)}</span>
            </div>

            <div className="flex justify-between items-center gap-3">
              <span style={{ color: 'var(--muted)' }}>{t(tx.invoices2.formDiscount)}</span>
              <input name="desconto" type="number" min="0" step="0.01"
                value={desconto} onChange={e => setDesconto(e.target.value)}
                className="w-28 px-2 py-1 rounded-lg text-sm outline-none text-right"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
            </div>

            <div className="flex justify-between">
              <span style={{ color: 'var(--muted)' }}>TPS (5%)</span>
              <span style={{ color: 'var(--foreground)' }}>{fmt(gst)}</span>
            </div>

            <div className="flex justify-between">
              <span style={{ color: 'var(--muted)' }}>TVQ (9,975%)</span>
              <span style={{ color: 'var(--foreground)' }}>{fmt(qst)}</span>
            </div>

            <div className="pt-2 flex justify-between text-base font-bold" style={{ borderTop: '1px solid var(--card-border)' }}>
              <span style={{ color: 'var(--foreground)' }}>Total</span>
              <span style={{ color: 'var(--accent)' }}>{fmt(total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex gap-3">
        <a href="/dashboard/faturas"
          className="px-6 py-2.5 rounded-lg text-sm font-medium"
          style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
          {t(tx.common.cancel)}
        </a>
        <button type="submit" disabled={isPending || clientes.length === 0}
          className="px-6 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
          style={{ background: 'var(--accent)' }}>
          {isPending ? t(tx.invoices2.formSaving) : isEditing ? t(tx.invoices2.formSave) : t(tx.invoices2.formCreate)}
        </button>
      </div>
    </form>
  )
}
