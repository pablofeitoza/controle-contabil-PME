'use server'

import { createClient } from '@/lib/supabase-server'
import { funcionarioSchema, funcionarioIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type FuncionarioState = { error?: string } | null

export async function criarFuncionario(prevState: FuncionarioState, formData: FormData): Promise<FuncionarioState> {
  const parsed = funcionarioSchema.safeParse({
    nome: formData.get('nome'),
    email: formData.get('email') || null,
    cargo: formData.get('cargo') || null,
    salario: formData.get('salario') ? formData.get('salario') : null,
    data_admissao: formData.get('data_admissao') || null,
    status: formData.get('status') || 'ativo',
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const dados = {
    ...parsed.data,
    email: parsed.data.email || null,
    data_admissao: parsed.data.data_admissao || null,
  }

  const { error } = await supabase.from('funcionarios').insert({ user_id: user.id, ...dados })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/funcionarios')
  revalidatePath('/dashboard/despesas')
  return null
}

export async function editarFuncionario(prevState: FuncionarioState, formData: FormData): Promise<FuncionarioState> {
  const idParsed = funcionarioIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = funcionarioSchema.safeParse({
    nome: formData.get('nome'),
    email: formData.get('email') || null,
    cargo: formData.get('cargo') || null,
    salario: formData.get('salario') ? formData.get('salario') : null,
    data_admissao: formData.get('data_admissao') || null,
    status: formData.get('status') || 'ativo',
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const dados = {
    ...parsed.data,
    email: parsed.data.email || null,
    data_admissao: parsed.data.data_admissao || null,
  }

  const { error } = await supabase
    .from('funcionarios')
    .update(dados)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/funcionarios')
  revalidatePath('/dashboard/despesas')
  return null
}

export async function deletarFuncionario(id: string): Promise<{ error?: string }> {
  const idParsed = funcionarioIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('funcionarios')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) {
    if (error.code === '23503') return { error: 'Funcionário possui registros vinculados e não pode ser excluído.' }
    return { error: error.message }
  }

  revalidatePath('/dashboard/funcionarios')
  revalidatePath('/dashboard/despesas')
  return {}
}
