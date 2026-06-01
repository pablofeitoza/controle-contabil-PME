'use server'

import { createClient } from '@/lib/supabase-server'
import { despesaSchema, despesaIdSchema, reembolsoSchema, reembolsoIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type DespesaState = { error?: string } | null
export type ReembolsoState = { error?: string } | null

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

async function criarTransacaoDespesa(
  userId: string,
  supabase: SupabaseClient,
  despesa: { id: string; descricao: string; valor: number; data: string; conta_id?: string | null; categoria_id?: string | null },
) {
  const contaId = despesa.conta_id ?? (
    await supabase.from('contas').select('id').eq('user_id', userId).order('created_at').limit(1).single()
  ).data?.id ?? null

  const catId = despesa.categoria_id ?? (
    await supabase.from('categorias').select('id').eq('user_id', userId).eq('tipo', 'despesa').order('created_at').limit(1).single()
  ).data?.id ?? null

  await supabase.from('transacoes').insert({
    user_id:      userId,
    descricao:    despesa.descricao,
    valor:        despesa.valor,
    tipo:         'despesa',
    data:         despesa.data,
    status:       'efetivado',
    conta_id:     contaId,
    categoria_id: catId,
    observacao:   `auto:despesa:${despesa.id}`,
  })

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/transacoes')
}

// --- Despesas ---

export async function criarDespesa(prevState: DespesaState, formData: FormData): Promise<DespesaState> {
  const tipo = (formData.get('tipo') as string) || 'variavel'

  const parsed = despesaSchema.safeParse({
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    data: formData.get('data'),
    tipo,
    status: formData.get('status') || 'pago',
    categoria_id: formData.get('categoria_id') || null,
    conta_id: formData.get('conta_id') || null,
    funcionario_id: formData.get('funcionario_id') || null,
    km: tipo === 'quilometragem' ? formData.get('km') : null,
    taxa_km: tipo === 'quilometragem' ? (formData.get('taxa_km') || 0.72) : null,
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: nova, error } = await supabase
    .from('despesas')
    .insert({ user_id: user.id, ...parsed.data })
    .select('id')
    .single()

  if (error) return { error: error.message }

  if (parsed.data.status === 'pago' && nova) {
    await criarTransacaoDespesa(user.id, supabase, {
      id:           nova.id,
      descricao:    parsed.data.descricao,
      valor:        parsed.data.valor,
      data:         parsed.data.data,
      conta_id:     parsed.data.conta_id,
      categoria_id: parsed.data.categoria_id,
    })
  }

  revalidatePath('/dashboard/despesas')
  return null
}

export async function editarDespesa(prevState: DespesaState, formData: FormData): Promise<DespesaState> {
  const idParsed = despesaIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const tipo = (formData.get('tipo') as string) || 'variavel'

  const parsed = despesaSchema.safeParse({
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    data: formData.get('data'),
    tipo,
    status: formData.get('status') || 'pago',
    categoria_id: formData.get('categoria_id') || null,
    conta_id: formData.get('conta_id') || null,
    funcionario_id: formData.get('funcionario_id') || null,
    km: tipo === 'quilometragem' ? formData.get('km') : null,
    taxa_km: tipo === 'quilometragem' ? (formData.get('taxa_km') || 0.72) : null,
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Busca status atual para detectar mudança pendente → pago
  const { data: atual } = await supabase
    .from('despesas')
    .select('status')
    .eq('id', idParsed.data)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase
    .from('despesas')
    .update(parsed.data)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  if (parsed.data.status === 'pago') {
    const { data: transExistente } = await supabase
      .from('transacoes')
      .select('id')
      .eq('user_id', user.id)
      .eq('observacao', `auto:despesa:${idParsed.data}`)
      .maybeSingle()

    if (transExistente) {
      // Atualiza a transação existente para refletir mudanças na despesa
      await supabase
        .from('transacoes')
        .update({
          descricao:    parsed.data.descricao,
          valor:        parsed.data.valor,
          data:         parsed.data.data,
          conta_id:     parsed.data.conta_id ?? null,
          categoria_id: parsed.data.categoria_id ?? null,
        })
        .eq('id', transExistente.id)
        .eq('user_id', user.id)
    } else if (atual?.status !== 'pago') {
      // Mudou de pendente → pago: cria a transação
      await criarTransacaoDespesa(user.id, supabase, {
        id:           idParsed.data,
        descricao:    parsed.data.descricao,
        valor:        parsed.data.valor,
        data:         parsed.data.data,
        conta_id:     parsed.data.conta_id,
        categoria_id: parsed.data.categoria_id,
      })
    }
  } else {
    // Mudou para pendente: remove a transação automática se existir
    await supabase
      .from('transacoes')
      .delete()
      .eq('user_id', user.id)
      .eq('observacao', `auto:despesa:${idParsed.data}`)
  }

  revalidatePath('/dashboard/despesas')
  return null
}

export async function deletarDespesa(id: string): Promise<{ error?: string }> {
  const idParsed = despesaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Remove a transação automática vinculada antes de deletar a despesa
  await supabase
    .from('transacoes')
    .delete()
    .eq('user_id', user.id)
    .eq('observacao', `auto:despesa:${idParsed.data}`)

  const { error } = await supabase
    .from('despesas')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/despesas')
  revalidatePath('/dashboard/transacoes')
  revalidatePath('/dashboard')
  return {}
}

// --- Reembolsos ---

export async function criarReembolso(prevState: ReembolsoState, formData: FormData): Promise<ReembolsoState> {
  const parsed = reembolsoSchema.safeParse({
    funcionario_id: formData.get('funcionario_id'),
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    data: formData.get('data'),
    status: formData.get('status') || 'pendente',
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase.from('reembolsos').insert({ user_id: user.id, ...parsed.data })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/despesas')
  return null
}

export async function editarReembolso(prevState: ReembolsoState, formData: FormData): Promise<ReembolsoState> {
  const idParsed = reembolsoIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = reembolsoSchema.safeParse({
    funcionario_id: formData.get('funcionario_id'),
    descricao: formData.get('descricao'),
    valor: formData.get('valor'),
    data: formData.get('data'),
    status: formData.get('status') || 'pendente',
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('reembolsos')
    .update(parsed.data)
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/despesas')
  return null
}

export async function atualizarStatusReembolso(id: string, status: string): Promise<{ error?: string }> {
  const idParsed = reembolsoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const statusValidos = ['pendente', 'aprovado', 'rejeitado', 'pago']
  if (!statusValidos.includes(status)) return { error: 'Status inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('reembolsos')
    .update({ status })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/despesas')
  return {}
}

export async function deletarReembolso(id: string): Promise<{ error?: string }> {
  const idParsed = reembolsoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('reembolsos')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/despesas')
  return {}
}
