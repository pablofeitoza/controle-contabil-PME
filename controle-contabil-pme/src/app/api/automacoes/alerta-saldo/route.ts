import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { createClient } from '@/lib/supabase-server'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

function fmt(v: number) {
  return new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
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
      return await processarTodosUsuarios()
    }

    // Chamada manual autenticada — usa cliente normal (anon key)
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

    return await processarUsuario(user.id, supabase)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro interno'
    return NextResponse.json({ error: msg, enviado: false }, { status: 500 })
  }
}

async function processarTodosUsuarios() {
  const admin = createAdminClient()
  const { data: configs } = await admin
    .from('configuracoes_automacoes')
    .select('user_id')
    .eq('alerta_saldo_ativo', true)

  if (!configs?.length) return NextResponse.json({ enviados: 0 })

  let total = 0
  for (const cfg of configs) {
    const res = await processarUsuario(cfg.user_id, admin)
    const json = await res.json()
    if (json.enviado) total++
  }

  return NextResponse.json({ enviados: total })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function processarUsuario(userId: string, db?: any) {
  const admin = db ?? createAdminClient()

  const { data: config } = await admin
    .from('configuracoes_automacoes')
    .select('email_notificacao, alerta_saldo_limite, alerta_saldo_ultimo')
    .eq('user_id', userId)
    .single()

  if (!config?.email_notificacao) {
    return NextResponse.json({ error: 'E-mail não configurado', enviado: false })
  }

  // Não enviar mais de uma vez por dia
  if (config.alerta_saldo_ultimo) {
    const ontem = new Date()
    ontem.setDate(ontem.getDate() - 1)
    if (new Date(config.alerta_saldo_ultimo) > ontem) {
      return NextResponse.json({ enviado: false, motivo: 'já enviado hoje' })
    }
  }

  // Calcular saldo atual
  const [{ data: contas }, { data: transacoes }] = await Promise.all([
    admin.from('contas').select('saldo_inicial').eq('user_id', userId),
    admin.from('transacoes').select('valor, tipo').eq('user_id', userId).eq('status', 'efetivado'),
  ])

  const saldoBase = (contas ?? []).reduce((s: number, c: { saldo_inicial: number | null }) => s + Number(c.saldo_inicial ?? 0), 0)
  const ajuste = (transacoes ?? []).reduce((s: number, t: { valor: number; tipo: string }) => s + (t.tipo === 'receita' ? Number(t.valor) : -Number(t.valor)), 0)
  const saldoTotal = saldoBase + ajuste
  const limite = Number(config.alerta_saldo_limite ?? 500)

  if (saldoTotal >= limite) {
    return NextResponse.json({ enviado: false, motivo: 'saldo acima do limite' })
  }

  const isNegativo = saldoTotal < 0
  const corHeader = isNegativo ? '#dc2626' : '#f59e0b'
  const bgHeader = isNegativo ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'linear-gradient(135deg,#f59e0b,#d97706)'

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:520px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:${bgHeader};padding:28px 32px">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;background:rgba(255,255,255,0.2);border-radius:10px;margin-bottom:10px">
        <span style="color:#fff;font-size:18px;font-weight:700">FC</span>
      </div>
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:700">
        ${isNegativo ? 'Solde négatif détecté' : 'Alerte : solde bas'}
      </h1>
      <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:13px">FinControl PME</p>
    </div>
    <div style="padding:28px 32px">
      <p style="margin:0 0 20px;color:#374151;font-size:14px;line-height:1.6">
        ${isNegativo
          ? `Votre solde total est <strong>négatif</strong> : <strong style="color:#dc2626">${fmt(saldoTotal)}</strong>. Une action immédiate est recommandée.`
          : `Votre solde total de <strong style="color:#d97706">${fmt(saldoTotal)}</strong> est inférieur au seuil d'alerte configuré (${fmt(limite)}).`
        }
      </p>
      <div style="background:${isNegativo ? '#fef2f2' : '#fffbeb'};border:1px solid ${isNegativo ? '#fecaca' : '#fed7aa'};border-radius:12px;padding:16px;margin-bottom:24px;text-align:center">
        <p style="margin:0 0 4px;font-size:12px;color:${corHeader};font-weight:600;text-transform:uppercase">Solde actuel</p>
        <p style="margin:0;font-size:28px;font-weight:700;color:${corHeader}">${fmt(saldoTotal)}</p>
      </div>
      <p style="margin:0;color:#6b7280;font-size:13px;line-height:1.6">
        Connectez-vous à <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/dashboard" style="color:#4f46e5">FinControl PME</a>
        pour vérifier vos comptes et transactions.
      </p>
    </div>
    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e5e7eb;text-align:center">
      <p style="margin:0;font-size:11px;color:#9ca3af">FinControl PME Québec — Alerte automatique</p>
    </div>
  </div>
</body>
</html>`

  const { error } = await resend.emails.send({
    from: 'FinControl PME <onboarding@resend.dev>',
    to: config.email_notificacao,
    subject: isNegativo
      ? `⚠️ Solde négatif : ${fmt(saldoTotal)} — FinControl PME`
      : `⚠️ Alerte solde bas : ${fmt(saldoTotal)} — FinControl PME`,
    html,
  })

  if (error) return NextResponse.json({ error: error.message, enviado: false })

  // Registrar última data de envio
  await admin.from('configuracoes_automacoes')
    .update({ alerta_saldo_ultimo: new Date().toISOString() })
    .eq('user_id', userId)

  return NextResponse.json({ enviado: true, saldo: saldoTotal })
}
