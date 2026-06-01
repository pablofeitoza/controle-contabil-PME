'use server'

import { createClient } from '@/lib/supabase-server'
import { contaSchema, contaIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type ContaState = { error?: string } | null

export async function criarConta(prevState: ContaState, formData: FormData): Promise<ContaState> {
  const parsed = contaSchema.safeParse({
    nome: formData.get('nome'),
    tipo: formData.get('tipo'),
    saldo_inicial: formData.get('saldo_inicial'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase.from('contas').insert({
    user_id: user.id,
    ...parsed.data,
  })

  if (error) return { error: error.message }
  revalidatePath('/dashboard/contas')
  revalidatePath('/dashboard')
  return null
}

export async function editarConta(prevState: ContaState, formData: FormData): Promise<ContaState> {
  const idParsed = contaIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = contaSchema.safeParse({
    nome: formData.get('nome'),
    tipo: formData.get('tipo'),
    saldo_inicial: formData.get('saldo_inicial'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('contas')
    .update(parsed.data)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/contas')
  revalidatePath('/dashboard')
  return null
}

export async function deletarConta(id: string): Promise<{ error?: string }> {
  const idParsed = contaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('contas')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/contas')
  revalidatePath('/dashboard')
  return {}
}
