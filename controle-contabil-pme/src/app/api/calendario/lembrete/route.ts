import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { titulo, data, hora, descricao, email } = await req.json()
  if (!titulo || !data || !email) {
    return NextResponse.json({ error: 'Parâmetros obrigatórios: titulo, data, email' }, { status: 400 })
  }

  const dataFormatada = new Date(data + 'T12:00:00').toLocaleDateString('fr-CA', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:500px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:linear-gradient(135deg,#6366f1,#4f46e5);padding:28px;text-align:center">
      <div style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;background:rgba(255,255,255,0.2);border-radius:12px;margin-bottom:10px">
        <span style="font-size:20px">🔔</span>
      </div>
      <h1 style="color:#fff;margin:0;font-size:18px;font-weight:700">Rappel d'événement / Lembrete de evento</h1>
    </div>
    <div style="padding:28px">
      <h2 style="margin:0 0 8px;font-size:20px;font-weight:700;color:#1e293b">${titulo}</h2>
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px">
        <span style="font-size:14px;color:#6366f1;font-weight:600">📅 ${dataFormatada}</span>
        ${hora ? `<span style="font-size:14px;color:#64748b">· 🕐 ${hora.slice(0, 5)}</span>` : ''}
      </div>
      ${descricao ? `<p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.6">${descricao}</p>` : ''}
      <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/dashboard/calendario"
         style="display:inline-block;background:#6366f1;color:#fff;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:600">
        Voir le calendrier →
      </a>
    </div>
    <div style="background:#f8fafc;padding:16px 28px;text-align:center;border-top:1px solid #e2e8f0">
      <p style="margin:0;font-size:12px;color:#94a3b8">FinControl PME Québec · Rappel automatique</p>
    </div>
  </div>
</body>
</html>`

  const { data: emailData, error } = await resend.emails.send({
    from: 'FinControl PME <onboarding@resend.dev>',
    to: email,
    subject: `🔔 Rappel: ${titulo} — ${dataFormatada}`,
    html,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, id: emailData?.id })
}
