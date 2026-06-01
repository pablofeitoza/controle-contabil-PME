import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const extratoId = req.nextUrl.searchParams.get('extrato_id')
  if (!extratoId) return NextResponse.json({ error: 'extrato_id obrigatório' }, { status: 400 })

  const { data: linhas, error } = await supabase
    .from('linhas_extrato')
    .select('*')
    .eq('extrato_id', extratoId)
    .eq('user_id', user.id)
    .order('data', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ linhas: linhas ?? [] })
}
