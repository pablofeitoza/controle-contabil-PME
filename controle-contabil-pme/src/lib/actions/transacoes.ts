'use server'

import { createClient } from '@/lib/supabase-server'
import { transacaoSchema, transacaoIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type TransacaoState = { error?: string } | null

export async function criarTransacao(prevState: TransacaoState, formData: FormData): Promise<TransacaoState> {
  const parsed = transacaoSchema.safeParse({
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    tipo: formData.get('tipo'),
    data: formData.get('data'),
    status: formData.get('status'),
    categoria_id: formData.get('categoria_id') || null,
    conta_id: formData.get('conta_id') || null,
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase.from('transacoes').insert({
    user_id: user.id,
    ...parsed.data,
  })

  if (error) return { error: error.message }
  revalidatePath('/dashboard/transacoes')
  revalidatePath('/dashboard')
  return null
}

export async function editarTransacao(prevState: TransacaoState, formData: FormData): Promise<TransacaoState> {
  const idParsed = transacaoIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = transacaoSchema.safeParse({
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    tipo: formData.get('tipo'),
    data: formData.get('data'),
    status: formData.get('status'),
    categoria_id: formData.get('categoria_id') || null,
    conta_id: formData.get('conta_id') || null,
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('transacoes')
    .update(parsed.data)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/transacoes')
  revalidatePath('/dashboard')
  return null
}

export async function deletarTransacao(id: string): Promise<{ error?: string }> {
  const idParsed = transacaoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('transacoes')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/transacoes')
  revalidatePath('/dashboard')
  return {}
}
