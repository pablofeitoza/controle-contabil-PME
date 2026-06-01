'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const tarefaSchema = z.object({
  titulo: z.string().min(1, 'Titre obligatoire'),
  descricao: z.string().nullable().optional(),
  status: z.enum(['pendente', 'em_andamento', 'concluido']).default('pendente'),
  prioridade: z.enum(['baixa', 'media', 'alta']).default('media'),
  data_vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
})

export type TarefaState = { error?: string } | null

export async function criarTarefa(prevState: TarefaState, formData: FormData): Promise<TarefaState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const parsed = tarefaSchema.safeParse({
    titulo: formData.get('titulo'),
    descricao: formData.get('descricao') || null,
    status: formData.get('status') || 'pendente',
    prioridade: formData.get('prioridade') || 'media',
    data_vencimento: formData.get('data_vencimento') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await supabase.from('tarefas').insert({ user_id: user.id, ...parsed.data })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/tarefas')
  return null
}

export async function editarTarefa(prevState: TarefaState, formData: FormData): Promise<TarefaState> {
  const id = formData.get('id') as string
  if (!id) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const parsed = tarefaSchema.safeParse({
    titulo: formData.get('titulo'),
    descricao: formData.get('descricao') || null,
    status: formData.get('status') || 'pendente',
    prioridade: formData.get('prioridade') || 'media',
    data_vencimento: formData.get('data_vencimento') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await supabase
    .from('tarefas')
    .update(parsed.data)
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/tarefas')
  return null
}

export async function moverTarefa(id: string, novoStatus: 'pendente' | 'em_andamento' | 'concluido'): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('tarefas')
    .update({ status: novoStatus })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/tarefas')
  return {}
}

export async function deletarTarefa(id: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('tarefas')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/tarefas')
  return {}
}
