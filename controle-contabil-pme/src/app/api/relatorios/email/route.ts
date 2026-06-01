import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { buscarRelatorioPL, buscarRelatorioGST } from '@/lib/actions/relatorios'
import { translations } from '@/lib/i18n'
import type { Lang } from '@/lib/i18n'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

function t(entry: { fr: string; en: string; pt: string }, lang: Lang) { return entry[lang] }
function fmt(v: number, lang: Lang) {
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  return '$' + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function translateCat(nome: string, lang: Lang): string {
  const map = translations.categoryNames as Record<string, { fr: string; en: string; pt: string }>
  return map[nome] ? map[nome][lang] : nome
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const body = await req.json()
  const { inicio, fim, email } = body
  const lang: Lang = (['fr', 'en', 'pt'].includes(body.lang) ? body.lang : 'fr') as Lang

  if (!inicio || !fim || !email) {
    return NextResponse.json({ error: 'Parâmetros obrigatórios: inicio, fim, email' }, { status: 400 })
  }

  const [pl, gst] = await Promise.all([
    buscarRelatorioPL(inicio, fim),
    buscarRelatorioGST(inicio, fim),
  ])

  if ('error' in pl || 'error' in gst) {
    return NextResponse.json({ error: 'Erro ao gerar relatório' }, { status: 500 })
  }

  const tx = translations
  const periodo = `${inicio} — ${fim}`

  const linhasReceitas = pl.receitas.map(r =>
    `<tr><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9">${translateCat(r.categoria, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#22c55e;font-weight:600">${fmt(r.valor, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#94a3b8">${r.percentual.toFixed(1)}%</td></tr>`
  ).join('')

  const linhasDespesas = pl.despesas.map(d =>
    `<tr><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9">${translateCat(d.categoria, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#ef4444;font-weight:600">${fmt(d.valor, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#94a3b8">${d.percentual.toFixed(1)}%</td></tr>`
  ).join('')

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">

    <div style="background:linear-gradient(135deg,#6366f1,#4f46e5);padding:32px;text-align:center">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:12px;margin-bottom:12px">
        <span style="color:#fff;font-size:20px;font-weight:700">FC</span>
      </div>
      <h1 style="color:#fff;margin:0;font-size:22px;font-weight:700">${t(tx.reports2.sendBtn, lang)}</h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px">${periodo}</p>
    </div>

    <div style="padding:32px">

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:32px">
        <div style="background:#f0fdf4;border-radius:12px;padding:16px;border:1px solid #bbf7d0">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#16a34a;text-transform:uppercase;letter-spacing:0.05em">${t(tx.reports2.revenue, lang)}</p>
          <p style="margin:0;font-size:24px;font-weight:700;color:#15803d">${fmt(pl.totalReceitas, lang)}</p>
        </div>
        <div style="background:#fef2f2;border-radius:12px;padding:16px;border:1px solid #fecaca">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#dc2626;text-transform:uppercase;letter-spacing:0.05em">${t(tx.reports2.expenses, lang)}</p>
          <p style="margin:0;font-size:24px;font-weight:700;color:#b91c1c">${fmt(pl.totalDespesas, lang)}</p>
        </div>
        <div style="background:${pl.resultado >= 0 ? '#eff6ff' : '#fef2f2'};border-radius:12px;padding:16px;border:1px solid ${pl.resultado >= 0 ? '#bfdbfe' : '#fecaca'}">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:${pl.resultado >= 0 ? '#2563eb' : '#dc2626'};text-transform:uppercase;letter-spacing:0.05em">${t(tx.reports2.netResult, lang)}</p>
          <p style="margin:0;font-size:24px;font-weight:700;color:${pl.resultado >= 0 ? '#1d4ed8' : '#b91c1c'}">${fmt(pl.resultado, lang)}</p>
        </div>
        <div style="background:#faf5ff;border-radius:12px;padding:16px;border:1px solid #e9d5ff">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#7c3aed;text-transform:uppercase;letter-spacing:0.05em">${t(tx.reports2.margin, lang)}</p>
          <p style="margin:0;font-size:24px;font-weight:700;color:#6d28d9">${pl.margem.toFixed(1)}%</p>
        </div>
      </div>

      <h2 style="font-size:16px;font-weight:600;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #f1f5f9">
        ${t(tx.reports2.tabPl, lang)}
      </h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:8px 12px;text-align:left;font-size:11px;color:#64748b;text-transform:uppercase">${t(tx.transactions.category, lang)}</th>
            <th style="padding:8px 12px;text-align:right;font-size:11px;color:#64748b;text-transform:uppercase">${t(tx.common.new, lang) === 'Nouveau' ? 'Montant' : lang === 'en' ? 'Amount' : 'Valor'}</th>
            <th style="padding:8px 12px;text-align:right;font-size:11px;color:#64748b;text-transform:uppercase">%</th>
          </tr>
        </thead>
        <tbody>
          <tr><td colspan="3" style="padding:8px 12px;font-weight:600;color:#22c55e;background:#f0fdf4">${t(tx.reports2.revenue, lang)}</td></tr>
          ${linhasReceitas || `<tr><td colspan="3" style="padding:6px 12px;color:#94a3b8;font-size:13px">${t(tx.reports2.noRecords, lang)}</td></tr>`}
          <tr style="background:#f0fdf4"><td style="padding:8px 12px;font-weight:700">Total</td><td style="padding:8px 12px;text-align:right;font-weight:700;color:#15803d">${fmt(pl.totalReceitas, lang)}</td><td></td></tr>
          <tr><td colspan="3" style="padding:8px 12px;font-weight:600;color:#ef4444;background:#fef2f2">${t(tx.reports2.expenses, lang)}</td></tr>
          ${linhasDespesas || `<tr><td colspan="3" style="padding:6px 12px;color:#94a3b8;font-size:13px">${t(tx.reports2.noRecords, lang)}</td></tr>`}
          <tr style="background:#fef2f2"><td style="padding:8px 12px;font-weight:700">Total</td><td style="padding:8px 12px;text-align:right;font-weight:700;color:#b91c1c">${fmt(pl.totalDespesas, lang)}</td><td></td></tr>
        </tbody>
      </table>

      <h2 style="font-size:16px;font-weight:600;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #f1f5f9">
        GST/QST — Revenu Québec
      </h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:32px">
        <tbody>
          <tr><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.gstCollected, lang)}</td><td style="padding:6px 12px;text-align:right;font-weight:600">${fmt(gst.gstColetado, lang)}</td></tr>
          <tr style="background:#f8fafc"><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.qstCollected, lang)}</td><td style="padding:6px 12px;text-align:right;font-weight:600">${fmt(gst.qstColetado, lang)}</td></tr>
          <tr><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.itcGst, lang)}</td><td style="padding:6px 12px;text-align:right;color:#22c55e">-${fmt(gst.itcGST, lang)}</td></tr>
          <tr style="background:#f8fafc"><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.itrQst, lang)}</td><td style="padding:6px 12px;text-align:right;color:#22c55e">-${fmt(gst.itrQST, lang)}</td></tr>
          <tr style="border-top:2px solid #e2e8f0"><td style="padding:10px 12px;font-weight:700;color:#1e293b">${t(tx.reports2.totalDue, lang)}</td><td style="padding:10px 12px;text-align:right;font-weight:700;font-size:18px;color:${gst.totalAPagar > 0 ? '#dc2626' : '#16a34a'}">${fmt(gst.totalAPagar, lang)}</td></tr>
        </tbody>
      </table>

    </div>

    <div style="background:#f8fafc;padding:20px 32px;text-align:center;border-top:1px solid #e2e8f0">
      <p style="margin:0;font-size:12px;color:#94a3b8">FinControl PME Québec</p>
    </div>
  </div>
</body>
</html>`

  const subjects: Record<Lang, string> = {
    fr: `Rapport mensuel FinControl — ${periodo}`,
    en: `FinControl Monthly Report — ${periodo}`,
    pt: `Relatório Mensal FinControl — ${periodo}`,
  }

  const { data, error } = await resend.emails.send({
    from: 'FinControl PME <onboarding@resend.dev>',
    to: email,
    subject: subjects[lang],
    html,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, id: data?.id })
}
