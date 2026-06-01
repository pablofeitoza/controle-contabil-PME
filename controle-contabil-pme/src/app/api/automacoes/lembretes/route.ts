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
    return NextResponse.json({ error: msg, enviados: 0 }, { status: 500 })
  }
}

async function processarTodosUsuarios() {
  const admin = createAdminClient()
  const { data: configs } = await admin
    .from('configuracoes_automacoes')
    .select('user_id')
    .eq('lembrete_fatura_ativo', true)

  if (!configs?.length) return NextResponse.json({ enviados: 0 })

  let total = 0
  for (const cfg of configs) {
    const res = await processarUsuario(cfg.user_id, admin)
    const json = await res.json()
    total += json.enviados ?? 0
  }

  return NextResponse.json({ enviados: total })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function processarUsuario(userId: string, db?: any) {
  const admin = db ?? createAdminClient()

  const { data: config } = await admin
    .from('configuracoes_automacoes')
    .select('email_notificacao, lembrete_fatura_dias')
    .eq('user_id', userId)
    .single()

  if (!config?.email_notificacao) {
    return NextResponse.json({ error: 'E-mail de notificação não configurado', enviados: 0 })
  }

  const hoje = new Date().toISOString().split('T')[0]
  const diasAtras = new Date()
  diasAtras.setDate(diasAtras.getDate() - (config.lembrete_fatura_dias ?? 7))
  const limiteData = diasAtras.toISOString().split('T')[0]

  type FaturaRow = { id: string; numero: string; total: number; data_vencimento: string; clientes: unknown }
  type LembreteRow = { fatura_id: string }

  // Faturas enviadas e vencidas, sem lembrete enviado ainda
  const { data: faturasRaw } = await admin
    .from('faturas')
    .select('id, numero, total, data_vencimento, clientes(nome, email)')
    .eq('user_id', userId)
    .eq('status', 'enviada')
    .lt('data_vencimento', hoje)
    .lte('data_vencimento', limiteData)
  const faturas = (faturasRaw ?? []) as FaturaRow[]

  if (!faturas.length) return NextResponse.json({ enviados: 0 })

  // IDs já notificados
  const ids = faturas.map(f => f.id)
  const { data: jaEnviadosRaw } = await admin
    .from('lembretes_enviados')
    .select('fatura_id')
    .in('fatura_id', ids)
  const jaEnviados = (jaEnviadosRaw ?? []) as LembreteRow[]

  const jaEnviadosSet = new Set(jaEnviados.map(l => l.fatura_id))
  const pendentes = faturas.filter(f => !jaEnviadosSet.has(f.id))

  let enviados = 0
  for (const fatura of pendentes) {
    const cliente = fatura.clientes as unknown as { nome: string; email: string | null } | null
    const emailCliente = cliente?.email
    if (!emailCliente) continue

    const diasAtraso = Math.floor(
      (Date.now() - new Date(fatura.data_vencimento).getTime()) / 86400000
    )

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:560px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:linear-gradient(135deg,#ef4444,#dc2626);padding:28px 32px">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;background:rgba(255,255,255,0.2);border-radius:10px;margin-bottom:10px">
        <span style="color:#fff;font-size:18px;font-weight:700">FC</span>
      </div>
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:700">Rappel de paiement</h1>
      <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:13px">Facture ${fatura.numero} — en retard de ${diasAtraso} jour${diasAtraso > 1 ? 's' : ''}</p>
    </div>
    <div style="padding:28px 32px">
      <p style="margin:0 0 16px;color:#374151;font-size:15px">Bonjour ${cliente?.nome ?? ''},</p>
      <p style="margin:0 0 20px;color:#374151;font-size:14px;line-height:1.6">
        Nous vous rappelons que la facture <strong>${fatura.numero}</strong> d'un montant de
        <strong style="color:#dc2626">${fmt(fatura.total)}</strong> est arrivée à échéance le
        <strong>${new Date(fatura.data_vencimento).toLocaleDateString('fr-CA')}</strong>
        et demeure impayée.
      </p>
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:16px;margin-bottom:24px">
        <p style="margin:0;font-size:13px;color:#991b1b">
          Montant dû : <strong style="font-size:18px">${fmt(fatura.total)}</strong><br>
          <span style="color:#b91c1c">En retard de ${diasAtraso} jour${diasAtraso > 1 ? 's' : ''}</span>
        </p>
      </div>
      <p style="margin:0;color:#6b7280;font-size:13px">
        Si vous avez déjà effectué ce paiement, veuillez ignorer ce message. Pour toute question,
        répondez à cet e-mail.
      </p>
    </div>
    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e5e7eb;text-align:center">
      <p style="margin:0;font-size:11px;color:#9ca3af">FinControl PME Québec</p>
    </div>
  </div>
</body>
</html>`

    const { error } = await resend.emails.send({
      from: 'FinControl PME <onboarding@resend.dev>',
      to: emailCliente,
      replyTo: config.email_notificacao,
      subject: `Rappel : Facture ${fatura.numero} — ${fmt(fatura.total)} en retard`,
      html,
    })

    if (!error) {
      await admin.from('lembretes_enviados').insert({
        fatura_id: fatura.id,
        user_id: userId,
      })
      enviados++
    }
  }

  return NextResponse.json({ enviados })
}
