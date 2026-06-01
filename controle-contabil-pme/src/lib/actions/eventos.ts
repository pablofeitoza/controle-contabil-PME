'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const eventoSchema = z.object({
  titulo: z.string().min(1, 'Titre obligatoire'),
  descricao: z.string().nullable().optional(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide'),
  hora: z.string().nullable().optional(),
  tipo: z.enum(['manual', 'fatura', 'folha', 'gst_qst', 'fiscal', 'reuniao']).default('manual'),
  cor: z.string().default('#6366f1'),
  lembrete_dias: z.coerce.number().int().min(0).max(30).default(3),
})

const eventoIdSchema = z.string().uuid('ID inválido')

export type EventoState = { error?: string } | null

export async function criarEvento(prevState: EventoState, formData: FormData): Promise<EventoState> {
  const parsed = eventoSchema.safeParse({
    titulo: formData.get('titulo'),
    descricao: formData.get('descricao') || null,
    data: formData.get('data'),
    hora: formData.get('hora') || null,
    tipo: formData.get('tipo') || 'manual',
    cor: formData.get('cor') || '#6366f1',
    lembrete_dias: formData.get('lembrete_dias') || 3,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase.from('eventos').insert({ user_id: user.id, ...parsed.data })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/calendario')
  return null
}

export async function editarEvento(prevState: EventoState, formData: FormData): Promise<EventoState> {
  const idParsed = eventoIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = eventoSchema.safeParse({
    titulo: formData.get('titulo'),
    descricao: formData.get('descricao') || null,
    data: formData.get('data'),
    hora: formData.get('hora') || null,
    tipo: formData.get('tipo') || 'manual',
    cor: formData.get('cor') || '#6366f1',
    lembrete_dias: formData.get('lembrete_dias') || 3,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('eventos')
    .update(parsed.data)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/calendario')
  return null
}

export async function deletarEvento(id: string): Promise<{ error?: string }> {
  const idParsed = eventoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('eventos')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/calendario')
  return {}
}

export async function marcarLembreteEnviado(id: string): Promise<{ error?: string }> {
  const idParsed = eventoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('eventos')
    .update({ lembrete_enviado: true })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/calendario')
  return {}
}
