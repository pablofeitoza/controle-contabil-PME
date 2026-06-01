'use server'

import { createClient } from '@/lib/supabase-server'
import { clienteSchema, clienteIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type ClienteState = { error?: string } | null

export async function criarCliente(prevState: ClienteState, formData: FormData): Promise<ClienteState> {
  const parsed = clienteSchema.safeParse({
    nome: formData.get('nome'),
    email: formData.get('email') || null,
    telefone: formData.get('telefone') || null,
    endereco: formData.get('endereco') || null,
    cidade: formData.get('cidade') || null,
    provincia: formData.get('provincia') || 'QC',
    cep: formData.get('cep') || null,
    pais: formData.get('pais') || 'CA',
    numero_empresa: formData.get('numero_empresa') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const dados = { ...parsed.data, email: parsed.data.email || null }

  const { error } = await supabase.from('clientes').insert({ user_id: user.id, ...dados })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/clientes')
  revalidatePath('/dashboard/faturas')
  return null
}

export async function editarCliente(prevState: ClienteState, formData: FormData): Promise<ClienteState> {
  const idParsed = clienteIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = clienteSchema.safeParse({
    nome: formData.get('nome'),
    email: formData.get('email') || null,
    telefone: formData.get('telefone') || null,
    endereco: formData.get('endereco') || null,
    cidade: formData.get('cidade') || null,
    provincia: formData.get('provincia') || 'QC',
    cep: formData.get('cep') || null,
    pais: formData.get('pais') || 'CA',
    numero_empresa: formData.get('numero_empresa') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const dados = { ...parsed.data, email: parsed.data.email || null }

  const { error } = await supabase
    .from('clientes')
    .update(dados)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/clientes')
  revalidatePath('/dashboard/faturas')
  return null
}

export async function deletarCliente(id: string): Promise<{ error?: string }> {
  const idParsed = clienteIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('clientes')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) {
    if (error.code === '23503') return { error: 'Cliente possui faturas e não pode ser excluído.' }
    return { error: error.message }
  }

  revalidatePath('/dashboard/clientes')
  revalidatePath('/dashboard/faturas')
  return {}
}
