'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export async function criarCategoria(nome: string, tipo: 'receita' | 'despesa'): Promise<{ id: string; nome: string; tipo: string } | { error: string }> {
  const nomeTrimmed = nome.trim()
  if (!nomeTrimmed) return { error: 'Nome obrigatório' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data, error } = await supabase
    .from('categorias')
    .insert({ user_id: user.id, nome: nomeTrimmed, tipo, cor: '#6366f1' })
    .select('id, nome, tipo')
    .single()

  if (error) return { error: error.message }
  revalidatePath('/dashboard/transacoes')
  revalidatePath('/dashboard/despesas')
  return data
}
