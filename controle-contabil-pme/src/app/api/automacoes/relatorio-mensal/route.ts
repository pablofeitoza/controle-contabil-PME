import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { createClient } from '@/lib/supabase-server'
import { Resend } from 'resend'
import { translations } from '@/lib/i18n'
import type { Lang } from '@/lib/i18n'

const resend = new Resend(process.env.RESEND_API_KEY)

function fmt(v: number, lang: Lang) {
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  return '$' + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function t(entry: { fr: string; en: string; pt: string }, lang: Lang) { return entry[lang] }

function translateCat(nome: string, lang: Lang): string {
  const map = translations.categoryNames as Record<string, { fr: string; en: string; pt: string }>
  return map[nome] ? map[nome][lang] : nome
}

function periodoMesAnterior() {
  const hoje = new Date()
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0)
  return {
    inicio: inicio.toISOString().split('T')[0],
    fim: fim.toISOString().split('T')[0],
  }
}

function verificarCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  return req.headers.get('authorization') === `Bearer ${secret}`
}

export async function POST(req: NextRequest) {
  try {
    const isCron = verificarCron(req)

    if (isCron) {
      const admin = createAdminClient()
      const { data: configs } = await admin
        .from('configuracoes_automacoes')
        .select('user_id, email_notificacao')
        .eq('relatorio_mensal_ativo', true)

      if (!configs?.length) return NextResponse.json({ enviados: 0 })

      const { inicio, fim } = periodoMesAnterior()
      let total = 0
      for (const cfg of configs) {
        if (!cfg.email_notificacao) continue
        const res = await enviarRelatorioParaUsuario(cfg.user_id, cfg.email_notificacao, inicio, fim, 'fr', admin)
        if (res.ok) total++
      }
      return NextResponse.json({ enviados: total })
    }

    // Chamada manual autenticada
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const lang: Lang = (['fr', 'en', 'pt'].includes(body.lang) ? body.lang : 'fr') as Lang
    const email: string = body.email ?? ''
    if (!email) return NextResponse.json({ error: 'E-mail obrigatório' }, { status: 400 })

    const { inicio, fim } = periodoMesAnterior()
    const res = await enviarRelatorioParaUsuario(user.id, email, inicio, fim, lang, supabase)
    if (!res.ok) return NextResponse.json({ error: res.erro ?? 'Erro ao enviar relatório' }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro interno'
    return NextResponse.json({ error: msg, enviados: 0 }, { status: 500 })
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function enviarRelatorioParaUsuario(
  userId: string,
  email: string,
  inicio: string,
  fim: string,
  lang: Lang,
  db?: any,
): Promise<{ ok: boolean; erro?: string }> {
  const admin = db ?? createAdminClient()
  const periodoInicio = inicio.slice(0, 7)
  const periodoFim = fim.slice(0, 7)

  type TxRow  = { valor: number; tipo: string; categorias: unknown }
  type DepRow = { valor: number; categorias: unknown }
  type PagRow = { custo_total: number }
  type FatRow = { subtotal: number; desconto: number; gst: number; qst: number }

  const [
    { data: transacoesRaw },
    { data: despesasRaw },
    { data: pagamentosRaw },
    { data: faturasRaw },
  ] = await Promise.all([
    admin.from('transacoes').select('valor, tipo, categorias(nome, cor)').eq('user_id', userId).eq('status', 'efetivado').gte('data', inicio).lte('data', fim),
    admin.from('despesas').select('valor, categorias(nome, cor)').eq('user_id', userId).eq('status', 'pago').gte('data', inicio).lte('data', fim),
    admin.from('pagamentos').select('custo_total').eq('user_id', userId).eq('status', 'pago').gte('periodo', periodoInicio).lte('periodo', periodoFim),
    admin.from('faturas').select('subtotal, desconto, gst, qst').eq('user_id', userId).in('status', ['paga', 'enviada']).gte('data_emissao', inicio).lte('data_emissao', fim),
  ])
  const transacoes = (transacoesRaw ?? []) as TxRow[]
  const despesas   = (despesasRaw   ?? []) as DepRow[]
  const pagamentos = (pagamentosRaw ?? []) as PagRow[]
  const faturas    = (faturasRaw    ?? []) as FatRow[]

  // P&L
  const mapReceitas = new Map<string, number>()
  const mapDespesasMap = new Map<string, number>()

  for (const t_ of (transacoes ?? [])) {
    const cat = (t_.categorias as unknown as { nome: string } | null)
    const nome = cat?.nome ?? 'Sem categoria'
    const map = t_.tipo === 'receita' ? mapReceitas : mapDespesasMap
    map.set(nome, (map.get(nome) ?? 0) + Number(t_.valor))
  }
  for (const d of (despesas ?? [])) {
    const cat = (d.categorias as unknown as { nome: string } | null)
    const nome = cat?.nome ?? 'Outras Despesas'
    mapDespesasMap.set(nome, (mapDespesasMap.get(nome) ?? 0) + Number(d.valor))
  }
  const totalFolha = (pagamentos ?? []).reduce((s, p) => s + Number(p.custo_total), 0)
  if (totalFolha > 0) {
    mapDespesasMap.set('Salaires/Salários', (mapDespesasMap.get('Salaires/Salários') ?? 0) + totalFolha)
  }

  const totalReceitas = Array.from(mapReceitas.values()).reduce((s, v) => s + v, 0)
  const totalDespesas = Array.from(mapDespesasMap.values()).reduce((s, v) => s + v, 0)
  const resultado = totalReceitas - totalDespesas
  const margem = totalReceitas > 0 ? (resultado / totalReceitas) * 100 : 0

  // GST/QST
  const gstColetado = (faturas ?? []).reduce((s, f) => s + Number(f.gst), 0)
  const qstColetado = (faturas ?? []).reduce((s, f) => s + Number(f.qst), 0)
  const baseDespesasGST = (despesas ?? []).reduce((s, d) => s + Number(d.valor), 0)
  const itcGST = parseFloat((baseDespesasGST * 0.05).toFixed(2))
  const itrQST = parseFloat((baseDespesasGST * 0.09975).toFixed(2))
  const totalAPagar = parseFloat((gstColetado - itcGST + qstColetado - itrQST).toFixed(2))

  const tx = translations
  const periodo = `${inicio} — ${fim}`

  const linhasReceitas = Array.from(mapReceitas.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat, valor]) =>
      `<tr><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9">${translateCat(cat, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#22c55e;font-weight:600">${fmt(valor, lang)}</td></tr>`
    ).join('')

  const linhasDespesas = Array.from(mapDespesasMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat, valor]) =>
      `<tr><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9">${translateCat(cat, lang)}</td><td style="padding:6px 12px;border-bottom:1px solid #f1f5f9;text-align:right;color:#ef4444;font-weight:600">${fmt(valor, lang)}</td></tr>`
    ).join('')

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:linear-gradient(135deg,#6366f1,#4f46e5);padding:32px;text-align:center">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:rgba(255,255,255,0.2);border-radius:12px;margin-bottom:12px">
        <span style="color:#fff;font-size:20px;font-weight:700">FC</span>
      </div>
      <h1 style="color:#fff;margin:0;font-size:22px;font-weight:700">${t(tx.reports2.sendBtn, lang)}</h1>
      <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px">${periodo}</p>
    </div>
    <div style="padding:32px">
      <div style="display:flex;gap:16px;margin-bottom:32px;flex-wrap:wrap">
        <div style="flex:1;min-width:120px;background:#f0fdf4;border-radius:12px;padding:16px;border:1px solid #bbf7d0">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#16a34a;text-transform:uppercase">${t(tx.reports2.revenue, lang)}</p>
          <p style="margin:0;font-size:22px;font-weight:700;color:#15803d">${fmt(totalReceitas, lang)}</p>
        </div>
        <div style="flex:1;min-width:120px;background:#fef2f2;border-radius:12px;padding:16px;border:1px solid #fecaca">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#dc2626;text-transform:uppercase">${t(tx.reports2.expenses, lang)}</p>
          <p style="margin:0;font-size:22px;font-weight:700;color:#b91c1c">${fmt(totalDespesas, lang)}</p>
        </div>
        <div style="flex:1;min-width:120px;background:${resultado >= 0 ? '#eff6ff' : '#fef2f2'};border-radius:12px;padding:16px;border:1px solid ${resultado >= 0 ? '#bfdbfe' : '#fecaca'}">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:${resultado >= 0 ? '#2563eb' : '#dc2626'};text-transform:uppercase">${t(tx.reports2.netResult, lang)}</p>
          <p style="margin:0;font-size:22px;font-weight:700;color:${resultado >= 0 ? '#1d4ed8' : '#b91c1c'}">${fmt(resultado, lang)}</p>
        </div>
        <div style="flex:1;min-width:120px;background:#faf5ff;border-radius:12px;padding:16px;border:1px solid #e9d5ff">
          <p style="margin:0 0 4px;font-size:11px;font-weight:600;color:#7c3aed;text-transform:uppercase">${t(tx.reports2.margin, lang)}</p>
          <p style="margin:0;font-size:22px;font-weight:700;color:#6d28d9">${margem.toFixed(1)}%</p>
        </div>
      </div>
      <h2 style="font-size:15px;font-weight:600;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #f1f5f9">P&L</h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px">
        <tbody>
          <tr><td colspan="2" style="padding:8px 12px;font-weight:600;color:#22c55e;background:#f0fdf4">${t(tx.reports2.revenue, lang)}</td></tr>
          ${linhasReceitas || `<tr><td colspan="2" style="padding:6px 12px;color:#94a3b8;font-size:13px">${t(tx.reports2.noRecords, lang)}</td></tr>`}
          <tr style="background:#f0fdf4"><td style="padding:8px 12px;font-weight:700">Total</td><td style="padding:8px 12px;text-align:right;font-weight:700;color:#15803d">${fmt(totalReceitas, lang)}</td></tr>
          <tr><td colspan="2" style="padding:8px 12px;font-weight:600;color:#ef4444;background:#fef2f2">${t(tx.reports2.expenses, lang)}</td></tr>
          ${linhasDespesas || `<tr><td colspan="2" style="padding:6px 12px;color:#94a3b8;font-size:13px">${t(tx.reports2.noRecords, lang)}</td></tr>`}
          <tr style="background:#fef2f2"><td style="padding:8px 12px;font-weight:700">Total</td><td style="padding:8px 12px;text-align:right;font-weight:700;color:#b91c1c">${fmt(totalDespesas, lang)}</td></tr>
        </tbody>
      </table>
      <h2 style="font-size:15px;font-weight:600;color:#1e293b;margin:0 0 12px;padding-bottom:8px;border-bottom:2px solid #f1f5f9">GST/QST — Revenu Québec</h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:32px">
        <tbody>
          <tr><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.gstCollected, lang)}</td><td style="padding:6px 12px;text-align:right;font-weight:600">${fmt(gstColetado, lang)}</td></tr>
          <tr style="background:#f8fafc"><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.qstCollected, lang)}</td><td style="padding:6px 12px;text-align:right;font-weight:600">${fmt(qstColetado, lang)}</td></tr>
          <tr><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.itcGst, lang)}</td><td style="padding:6px 12px;text-align:right;color:#22c55e">-${fmt(itcGST, lang)}</td></tr>
          <tr style="background:#f8fafc"><td style="padding:6px 12px;color:#64748b">${t(tx.reports2.itrQst, lang)}</td><td style="padding:6px 12px;text-align:right;color:#22c55e">-${fmt(itrQST, lang)}</td></tr>
          <tr style="border-top:2px solid #e2e8f0"><td style="padding:10px 12px;font-weight:700;color:#1e293b">${t(tx.reports2.totalDue, lang)}</td><td style="padding:10px 12px;text-align:right;font-weight:700;font-size:18px;color:${totalAPagar > 0 ? '#dc2626' : '#16a34a'}">${fmt(totalAPagar, lang)}</td></tr>
        </tbody>
      </table>
    </div>
    <div style="background:#f8fafc;padding:20px 32px;text-align:center;border-top:1px solid #e2e8f0">
      <p style="margin:0;font-size:12px;color:#94a3b8">FinControl PME Québec — Rapport automatique</p>
    </div>
  </div>
</body>
</html>`

  const subjects: Record<Lang, string> = {
    fr: `Rapport mensuel FinControl — ${periodo}`,
    en: `FinControl Monthly Report — ${periodo}`,
    pt: `Relatório Mensal FinControl — ${periodo}`,
  }

  const { error } = await resend.emails.send({
    from: 'FinControl PME <onboarding@resend.dev>',
    to: email,
    subject: subjects[lang],
    html,
  })

  if (error) {
    console.error('[relatorio-mensal] Resend error:', error)
    return { ok: false, erro: error.message }
  }
  return { ok: true }
}
