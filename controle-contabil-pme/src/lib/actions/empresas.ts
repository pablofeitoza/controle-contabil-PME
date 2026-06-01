'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const empresaSchema = z.object({
  nome: z.string().min(1, 'Nom obligatoire'),
  neq: z.string().nullable().optional(),
  gst_number: z.string().nullable().optional(),
  qst_number: z.string().nullable().optional(),
  endereco: z.string().nullable().optional(),
  cidade: z.string().nullable().optional(),
  provincia: z.string().default('QC'),
  cep: z.string().nullable().optional(),
  pais: z.string().default('CA'),
  telefone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal('')),
  setor: z.string().nullable().optional(),
})

export type EmpresaState = { error?: string; id?: string } | null

export async function criarEmpresa(prevState: EmpresaState, formData: FormData): Promise<EmpresaState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const parsed = empresaSchema.safeParse({
    nome: formData.get('nome'),
    neq: formData.get('neq') || null,
    gst_number: formData.get('gst_number') || null,
    qst_number: formData.get('qst_number') || null,
    endereco: formData.get('endereco') || null,
    cidade: formData.get('cidade') || null,
    provincia: formData.get('provincia') || 'QC',
    cep: formData.get('cep') || null,
    pais: formData.get('pais') || 'CA',
    telefone: formData.get('telefone') || null,
    email: formData.get('email') || null,
    setor: formData.get('setor') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { data, error } = await supabase
    .from('empresas')
    .insert({ owner_id: user.id, ...parsed.data })
    .select('id')
    .single()

  if (error) return { error: error.message }

  revalidatePath('/dashboard/empresa')
  return { id: data.id }
}

export async function editarEmpresa(prevState: EmpresaState, formData: FormData): Promise<EmpresaState> {
  const id = formData.get('id') as string
  if (!id) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const parsed = empresaSchema.safeParse({
    nome: formData.get('nome'),
    neq: formData.get('neq') || null,
    gst_number: formData.get('gst_number') || null,
    qst_number: formData.get('qst_number') || null,
    endereco: formData.get('endereco') || null,
    cidade: formData.get('cidade') || null,
    provincia: formData.get('provincia') || 'QC',
    cep: formData.get('cep') || null,
    pais: formData.get('pais') || 'CA',
    telefone: formData.get('telefone') || null,
    email: formData.get('email') || null,
    setor: formData.get('setor') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await supabase
    .from('empresas')
    .update(parsed.data)
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/empresa')
  return null
}

export async function deletarEmpresa(id: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('empresas')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/empresa')
  return {}
}
