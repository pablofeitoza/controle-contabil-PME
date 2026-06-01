import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase-server'
import type { Empresa } from '@/types'

const COOKIE_NAME = 'empresa_ativa_id'

export async function getEmpresaAtiva(): Promise<Empresa | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const cookieStore = await cookies()
  const empresaId = cookieStore.get(COOKIE_NAME)?.value

  if (empresaId) {
    const { data } = await supabase
      .from('empresas')
      .select('*')
      .eq('id', empresaId)
      .eq('owner_id', user.id)
      .single()
    if (data) return data as Empresa
  }

  // Fallback: primeira empresa do usuário
  const { data } = await supabase
    .from('empresas')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at')
    .limit(1)
    .single()

  return data as Empresa | null
}

export async function getTodasEmpresas(): Promise<Empresa[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data } = await supabase
    .from('empresas')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at')

  return (data ?? []) as Empresa[]
}

export function getEmpresaActivaCookieName() {
  return COOKIE_NAME
}
