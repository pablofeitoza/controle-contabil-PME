import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { criarFaturasRecorrentes } from '@/lib/actions/faturas'

function verificarCron(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  return req.headers.get('authorization') === `Bearer ${secret}`
}

export async function POST(req: NextRequest) {
  try {
    const isCron = verificarCron(req)

    if (!isCron) {
      const supabase = await createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const resultado = await criarFaturasRecorrentes()
    return NextResponse.json({ ok: true, ...resultado })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
