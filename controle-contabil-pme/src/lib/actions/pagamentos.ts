'use server'

import { createClient } from '@/lib/supabase-server'
import { pagamentoSchema, pagamentoIdSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'

export type PagamentoState = { error?: string } | null

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

function derivarPeriodo(periodoInicio: string): string {
  return periodoInicio.slice(0, 7)
}

async function criarTransacaoPagamento(
  userId: string,
  supabase: SupabaseClient,
  pagamento: { id: string; funcionarioNome: string; periodo: string; custoTotal: number; data: string },
) {
  const contaId = (
    await supabase.from('contas').select('id').eq('user_id', userId).order('created_at').limit(1).single()
  ).data?.id ?? null

  const catId = (
    await supabase.from('categorias').select('id').eq('user_id', userId).eq('tipo', 'despesa').ilike('nome', '%salaire%').limit(1).single()
  ).data?.id ?? (
    await supabase.from('categorias').select('id').eq('user_id', userId).eq('tipo', 'despesa').order('created_at').limit(1).single()
  ).data?.id ?? null

  await supabase.from('transacoes').insert({
    user_id:      userId,
    descricao:    `Paie — ${pagamento.funcionarioNome} — ${pagamento.periodo}`,
    valor:        pagamento.custoTotal,
    tipo:         'despesa',
    data:         pagamento.data,
    status:       'efetivado',
    conta_id:     contaId,
    categoria_id: catId,
    observacao:   `auto:pagamento:${pagamento.id}`,
  })

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/transacoes')
}

export async function criarPagamento(prevState: PagamentoState, formData: FormData): Promise<PagamentoState> {
  const parsed = pagamentoSchema.safeParse({
    funcionario_id: formData.get('funcionario_id'),
    periodo_inicio: formData.get('periodo_inicio'),
    periodo_fim: formData.get('periodo_fim') || null,
    salario_bruto: formData.get('salario_bruto'),
    qpp: formData.get('qpp') || '0',
    ei: formData.get('ei') || '0',
    qpip: formData.get('qpip') || '0',
    fss: formData.get('fss') || '0',
    outros_beneficios: formData.get('outros_beneficios') || '0',
    imposto_federal: formData.get('imposto_federal') || '0',
    imposto_provincial: formData.get('imposto_provincial') || '0',
    data_pagamento: formData.get('data_pagamento') || null,
    status: formData.get('status') || 'pendente',
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const d = parsed.data
  // custo_total = custo do empregador (bruto + encargos patronais). Impostos de renda são retenções, não aumentam o custo.
  const custo_total = parseFloat((
    d.salario_bruto + d.qpp + d.ei + d.qpip + d.fss + d.outros_beneficios
  ).toFixed(2))

  const { data: novo, error } = await supabase
    .from('pagamentos')
    .insert({
      user_id: user.id,
      funcionario_id: d.funcionario_id,
      periodo: derivarPeriodo(d.periodo_inicio),
      periodo_inicio: d.periodo_inicio,
      periodo_fim: d.periodo_fim || null,
      salario_bruto: d.salario_bruto,
      qpp: d.qpp, ei: d.ei, qpip: d.qpip, fss: d.fss,
      outros_beneficios: d.outros_beneficios,
      imposto_federal: d.imposto_federal,
      imposto_provincial: d.imposto_provincial,
      custo_total,
      data_pagamento: d.data_pagamento || null,
      status: d.status,
      observacao: d.observacao || null,
    })
    .select('id')
    .single()

  if (error) return { error: error.message }

  if (d.status === 'pago' && novo) {
    const { data: func } = await supabase
      .from('funcionarios').select('nome').eq('id', d.funcionario_id).single()

    await criarTransacaoPagamento(user.id, supabase, {
      id:             novo.id,
      funcionarioNome: func?.nome ?? 'Employé',
      periodo:        derivarPeriodo(d.periodo_inicio),
      custoTotal:     custo_total,
      data:           d.data_pagamento ?? d.periodo_inicio,
    })
  }

  revalidatePath('/dashboard/folha-pagamento')
  return null
}

export async function editarPagamento(prevState: PagamentoState, formData: FormData): Promise<PagamentoState> {
  const idParsed = pagamentoIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const parsed = pagamentoSchema.safeParse({
    funcionario_id: formData.get('funcionario_id'),
    periodo_inicio: formData.get('periodo_inicio'),
    periodo_fim: formData.get('periodo_fim') || null,
    salario_bruto: formData.get('salario_bruto'),
    qpp: formData.get('qpp') || '0',
    ei: formData.get('ei') || '0',
    qpip: formData.get('qpip') || '0',
    fss: formData.get('fss') || '0',
    outros_beneficios: formData.get('outros_beneficios') || '0',
    imposto_federal: formData.get('imposto_federal') || '0',
    imposto_provincial: formData.get('imposto_provincial') || '0',
    data_pagamento: formData.get('data_pagamento') || null,
    status: formData.get('status') || 'pendente',
    observacao: formData.get('observacao') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const d = parsed.data
  const custo_total = parseFloat((
    d.salario_bruto + d.qpp + d.ei + d.qpip + d.fss + d.outros_beneficios
  ).toFixed(2))

  // Busca status atual para detectar mudança pendente → pago
  const { data: atual } = await supabase
    .from('pagamentos')
    .select('status')
    .eq('id', idParsed.data)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase
    .from('pagamentos')
    .update({
      funcionario_id: d.funcionario_id,
      periodo: derivarPeriodo(d.periodo_inicio),
      periodo_inicio: d.periodo_inicio,
      periodo_fim: d.periodo_fim || null,
      salario_bruto: d.salario_bruto,
      qpp: d.qpp, ei: d.ei, qpip: d.qpip, fss: d.fss,
      outros_beneficios: d.outros_beneficios,
      imposto_federal: d.imposto_federal,
      imposto_provincial: d.imposto_provincial,
      custo_total,
      data_pagamento: d.data_pagamento || null,
      status: d.status,
      observacao: d.observacao || null,
    })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  // Cria transação somente se mudou para pago e ainda não existe
  if (atual?.status !== 'pago' && d.status === 'pago') {
    const { count } = await supabase
      .from('transacoes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('observacao', `auto:pagamento:${idParsed.data}`)

    if ((count ?? 0) === 0) {
      const { data: func } = await supabase
        .from('funcionarios').select('nome').eq('id', d.funcionario_id).single()

      await criarTransacaoPagamento(user.id, supabase, {
        id:             idParsed.data,
        funcionarioNome: func?.nome ?? 'Employé',
        periodo:        derivarPeriodo(d.periodo_inicio),
        custoTotal:     custo_total,
        data:           d.data_pagamento ?? d.periodo_inicio,
      })
    }
  }

  revalidatePath('/dashboard/folha-pagamento')
  return null
}

export async function deletarPagamento(id: string): Promise<{ error?: string }> {
  const idParsed = pagamentoIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('pagamentos')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/folha-pagamento')
  return {}
}
