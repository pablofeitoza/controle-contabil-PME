'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { atualizarStatusFatura, enviarFaturaPorEmail, registrarPagamentoParcial } from '@/lib/actions/faturas'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Fatura, FaturaStatus } from '@/types'

const STATUS_COLORS: Record<FaturaStatus, string> = {
  rascunho: 'color-mix(in srgb, var(--muted) 20%, transparent)',
  enviada:  'color-mix(in srgb, #3b82f6 15%, transparent)',
  paga:     'color-mix(in srgb, var(--success) 15%, transparent)',
  vencida:  'color-mix(in srgb, var(--danger) 15%, transparent)',
}

const STATUS_TEXT: Record<FaturaStatus, string> = {
  rascunho: 'var(--muted)',
  enviada:  '#3b82f6',
  paga:     'var(--success)',
  vencida:  'var(--danger)',
}

function fmtMoney(v: number, locale: string) { return new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(v) }
function fmtData(d: string, locale: string) { return new Date(d + 'T00:00:00').toLocaleDateString(locale) }

interface Props {
  fatura: Fatura
}

export default function FaturaDetalheClient({ fatura: inicial }: Props) {
  const { t, lang } = useLanguage()
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const router = useRouter()
  const [enviando, setEnviando] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const [msg, setMsg] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null)
  const [pagandoParcial, setPagandoParcial] = useState(false)
  const [valorParcial, setValorParcial] = useState('')
  const fatura = inicial

  const valorPago = Number(fatura.valor_pago ?? 0)
  const saldoRestante = Math.max(0, fatura.total - valorPago)
  const parcialmentePaga = valorPago > 0 && valorPago < fatura.total

  const statusLabels: Record<FaturaStatus, string> = {
    rascunho: t(tx.invoices2.statusDraft),
    enviada:  t(tx.invoices2.statusSent),
    paga:     t(tx.invoices2.statusPaid),
    vencida:  t(tx.invoices2.statusOverdue),
  }

  const hoje = new Date().toISOString().split('T')[0]
  const status: FaturaStatus = fatura.status === 'enviada' && fatura.data_vencimento < hoje
    ? 'vencida'
    : fatura.status as FaturaStatus

  const statusLabelsExtra: Record<string, string> = {
    parcial: lang === 'en' ? 'Partially Paid' : lang === 'pt' ? 'Parc. paga' : 'Part. payée',
  }

  const handleEnviarEmail = async () => {
    if (!fatura.clientes?.email) {
      setMsg({ tipo: 'erro', texto: t(tx.invoices2.noClientEmail) })
      return
    }
    setEnviando(true)
    setMsg(null)
    const result = await enviarFaturaPorEmail(fatura.id)
    if (result.error) {
      setMsg({ tipo: 'erro', texto: result.error })
    } else {
      setMsg({ tipo: 'sucesso', texto: `${t(tx.invoices2.sentTo)} ${fatura.clientes.email}.` })
    }
    setEnviando(false)
  }

  const handleMarcarPaga = async () => {
    setAtualizando(true)
    setMsg(null)
    const result = await atualizarStatusFatura(fatura.id, 'paga')
    if (result.error) setMsg({ tipo: 'erro', texto: result.error })
    else router.refresh()
    setAtualizando(false)
  }

  const handlePagamentoParcial = async () => {
    const v = parseFloat(valorParcial.replace(',', '.'))
    if (!v || v <= 0) { setMsg({ tipo: 'erro', texto: lang === 'en' ? 'Enter a valid amount.' : lang === 'pt' ? 'Informe um valor válido.' : 'Entrez un montant valide.' }); return }
    setAtualizando(true)
    setMsg(null)
    const result = await registrarPagamentoParcial(fatura.id, v)
    if (result.error) setMsg({ tipo: 'erro', texto: result.error })
    else { setMsg({ tipo: 'sucesso', texto: lang === 'en' ? 'Payment recorded.' : lang === 'pt' ? 'Pagamento registrado.' : 'Paiement enregistré.' }); setPagandoParcial(false); setValorParcial(''); router.refresh() }
    setAtualizando(false)
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-start gap-4 justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Link href="/dashboard/faturas" className="text-sm hover:opacity-70" style={{ color: 'var(--muted)' }}>
              {t(tx.invoices2.backTo)}
            </Link>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{fatura.numero}</h1>
          <span className="inline-block mt-1 px-2.5 py-1 rounded-full text-xs font-medium"
            style={{ background: STATUS_COLORS[status], color: STATUS_TEXT[status] }}>
            {statusLabels[status]}
          </span>
          {parcialmentePaga && (
            <span className="inline-block mt-1 ml-2 px-2.5 py-1 rounded-full text-xs font-medium"
              style={{ background: 'color-mix(in srgb, #f97316 15%, transparent)', color: '#f97316' }}>
              {statusLabelsExtra.parcial} — {fmtMoney(valorPago, locale)} / {fmtMoney(fatura.total, locale)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/faturas/${fatura.id}/imprimir`} target="_blank"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium"
            style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            {t(tx.invoices2.printPdf)}
          </Link>

          {fatura.status === 'rascunho' && (
            <Link href={`/dashboard/faturas/${fatura.id}/editar`}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              {t(tx.invoices2.edit)}
            </Link>
          )}

          {(status === 'rascunho' || status === 'enviada' || status === 'vencida') && (
            <button onClick={handleEnviarEmail} disabled={enviando}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium disabled:opacity-60"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
              {enviando ? t(tx.invoices2.sending) : t(tx.invoices2.sendEmail)}
            </button>
          )}

          {status === 'rascunho' && (
            <button onClick={async () => { setAtualizando(true); setMsg(null); const r = await atualizarStatusFatura(fatura.id, 'enviada'); if (r.error) setMsg({ tipo: 'erro', texto: r.error }); else router.refresh(); setAtualizando(false) }} disabled={atualizando}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium disabled:opacity-60"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 2 15 22 11 13 2 9 22 2"/></svg>
              {atualizando ? t(tx.invoices2.updating) : t(tx.invoices2.markSent)}
            </button>
          )}

          {(status === 'enviada' || status === 'vencida') && (
            <button onClick={() => setPagandoParcial(v => !v)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium"
              style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              {lang === 'en' ? 'Partial payment' : lang === 'pt' ? 'Pagamento parcial' : 'Paiement partiel'}
            </button>
          )}

          {(status === 'rascunho' || status === 'enviada' || status === 'vencida') && (
            <button onClick={handleMarcarPaga} disabled={atualizando}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: 'var(--success)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
              {atualizando ? t(tx.invoices2.updating) : t(tx.invoices2.markPaid)}
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="px-4 py-3 rounded-lg text-sm"
          style={{
            background: msg.tipo === 'sucesso' ? 'color-mix(in srgb, var(--success) 12%, transparent)' : 'color-mix(in srgb, var(--danger) 12%, transparent)',
            color: msg.tipo === 'sucesso' ? 'var(--success)' : 'var(--danger)',
            border: `1px solid ${msg.tipo === 'sucesso' ? 'color-mix(in srgb, var(--success) 25%, transparent)' : 'color-mix(in srgb, var(--danger) 25%, transparent)'}`,
          }}>
          {msg.texto}
        </div>
      )}

      {pagandoParcial && (
        <div className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <p className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>
            {lang === 'en' ? 'Record partial payment' : lang === 'pt' ? 'Registrar pagamento parcial' : 'Enregistrer un paiement partiel'}
          </p>
          <p className="text-xs mb-3" style={{ color: 'var(--muted)' }}>
            {lang === 'en' ? `Balance due: ${fmtMoney(saldoRestante, locale)}` : lang === 'pt' ? `Saldo restante: ${fmtMoney(saldoRestante, locale)}` : `Solde dû: ${fmtMoney(saldoRestante, locale)}`}
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min="0.01"
              step="0.01"
              max={saldoRestante}
              value={valorParcial}
              onChange={e => setValorParcial(e.target.value)}
              placeholder="0.00"
              className="px-3 py-2 rounded-lg text-sm outline-none w-40"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
            <button onClick={handlePagamentoParcial} disabled={atualizando || !valorParcial}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: 'var(--accent)' }}>
              {atualizando ? '...' : lang === 'en' ? 'Record' : lang === 'pt' ? 'Registrar' : 'Enregistrer'}
            </button>
            <button onClick={() => { setPagandoParcial(false); setValorParcial('') }}
              className="px-3 py-2 rounded-lg text-sm"
              style={{ color: 'var(--muted)' }}>
              {lang === 'en' ? 'Cancel' : 'Annuler'}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><p style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colClient)}</p><p className="font-semibold mt-0.5" style={{ color: 'var(--foreground)' }}>{fatura.clientes?.nome ?? '—'}</p></div>
          <div><p style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colEmail)}</p><p className="font-semibold mt-0.5" style={{ color: 'var(--foreground)' }}>{fatura.clientes?.email ?? '—'}</p></div>
          <div><p style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colIssueDate)}</p><p className="font-semibold mt-0.5" style={{ color: 'var(--foreground)' }}>{fmtData(fatura.data_emissao, locale)}</p></div>
          <div><p style={{ color: 'var(--muted)' }}>{t(tx.invoices2.colDueDate)}</p><p className="font-semibold mt-0.5" style={{ color: status === 'vencida' ? 'var(--danger)' : 'var(--foreground)' }}>{fmtData(fatura.data_vencimento, locale)}</p></div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
              <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.itemDesc)}</th>
              <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.itemQty)}</th>
              <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.itemPrice)}</th>
              <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>{t(tx.invoices2.itemTotal)}</th>
            </tr>
          </thead>
          <tbody>
            {(fatura.itens_fatura ?? []).map((it, i) => (
              <tr key={it.id} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'var(--background)', borderBottom: '1px solid var(--card-border)' }}>
                <td className="px-4 py-3" style={{ color: 'var(--foreground)' }}>{it.descricao}</td>
                <td className="px-4 py-3 text-right" style={{ color: 'var(--muted)' }}>{it.quantidade}</td>
                <td className="px-4 py-3 text-right" style={{ color: 'var(--muted)' }}>{fmtMoney(it.preco_unitario, locale)}</td>
                <td className="px-4 py-3 text-right font-medium" style={{ color: 'var(--foreground)' }}>{fmtMoney(it.total, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <div className="w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>{t(tx.invoices2.subtotal)}</span><span style={{ color: 'var(--foreground)' }}>{fmtMoney(fatura.subtotal, locale)}</span></div>
          {fatura.desconto > 0 && <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>{t(tx.invoices2.discount)}</span><span style={{ color: 'var(--danger)' }}>-{fmtMoney(fatura.desconto, locale)}</span></div>}
          <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>TPS (5%)</span><span style={{ color: 'var(--foreground)' }}>{fmtMoney(fatura.gst, locale)}</span></div>
          <div className="flex justify-between"><span style={{ color: 'var(--muted)' }}>TVQ (9,975%)</span><span style={{ color: 'var(--foreground)' }}>{fmtMoney(fatura.qst, locale)}</span></div>
          <div className="flex justify-between text-base font-bold pt-2" style={{ borderTop: '1px solid var(--card-border)' }}>
            <span style={{ color: 'var(--foreground)' }}>Total</span>
            <span style={{ color: 'var(--accent)' }}>{fmtMoney(fatura.total, locale)}</span>
          </div>
        </div>
      </div>

      {fatura.notas && (
        <div className="rounded-xl p-4 text-sm" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
          <p className="font-medium mb-1" style={{ color: 'var(--foreground)' }}>{t(tx.invoices2.notes)}</p>
          <p>{fatura.notas}</p>
        </div>
      )}
    </div>
  )
}
