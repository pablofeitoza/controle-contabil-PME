import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { empresa_id } = await req.json()
  if (!empresa_id) return NextResponse.json({ error: 'empresa_id obrigatório' }, { status: 400 })

  // Verifica que o usuário é dono da empresa
  const { data } = await supabase
    .from('empresas')
    .select('id')
    .eq('id', empresa_id)
    .eq('owner_id', user.id)
    .single()

  if (!data) return NextResponse.json({ error: 'Empresa não encontrada' }, { status: 404 })

  const res = NextResponse.json({ success: true })
  res.cookies.set('empresa_ativa_id', empresa_id, {
    httpOnly: false,
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  return res
}
