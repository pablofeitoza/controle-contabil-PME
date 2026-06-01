import { createClient } from '@/lib/supabase-server'
import TransacoesClient from '@/components/transacoes/TransacoesClient'
import type { Metadata } from 'next'
import type { Transacao, Categoria, Conta, Despesa, Pagamento, Funcionario } from '@/types'

export const metadata: Metadata = { title: 'Transactions' }

export default async function TransacoesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [
    { data: transacoes },
    { data: despesas },
    { data: pagamentos },
    { data: categorias },
    { data: contas },
  ] = await Promise.all([
    supabase
      .from('transacoes')
      .select('*, categorias(nome, cor), contas(nome, tipo)')
      .eq('user_id', user.id)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('despesas')
      .select('*, categorias(nome, cor), contas(nome, tipo)')
      .eq('user_id', user.id)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('pagamentos')
      .select('*, funcionarios(nome)')
      .eq('user_id', user.id)
      .order('periodo', { ascending: false }),
    supabase
      .from('categorias')
      .select('*')
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .order('tipo')
      .order('nome'),
    supabase
      .from('contas')
      .select('*')
      .eq('user_id', user.id)
      .order('nome'),
  ])

  // Normalize despesas into Transacao shape
  const despesasComoTransacoes: Transacao[] = ((despesas ?? []) as Despesa[]).map(d => ({
    id: `despesa-${d.id}`,
    user_id: d.user_id,
    descricao: d.descricao,
    valor: d.valor,
    tipo: 'despesa' as const,
    data: d.data,
    categoria_id: d.categoria_id,
    conta_id: d.conta_id,
    status: d.status === 'pago' ? 'efetivado' as const : 'pendente' as const,
    observacao: d.observacao,
    created_at: d.created_at,
    categorias: d.categorias,
    contas: d.contas,
    _origem: 'despesa' as const,
  }))

  // Normalize pagamentos (folha) into Transacao shape
  // data: data_pagamento if set, else first day of periodo (YYYY-MM → YYYY-MM-01)
  const pagamentosComoTransacoes: Transacao[] = ((pagamentos ?? []) as (Pagamento & { funcionarios?: Pick<Funcionario, 'nome'> | null })[]).map(p => {
    const nomeFunc = p.funcionarios?.nome ?? 'Funcionário'
    const data = p.data_pagamento ?? `${p.periodo}-01`
    return {
      id: `folha-${p.id}`,
      user_id: p.user_id,
      descricao: `Paie — ${nomeFunc}`,
      valor: Number(p.custo_total),
      tipo: 'despesa' as const,
      data,
      categoria_id: null,
      conta_id: null,
      status: p.status === 'pago' ? 'efetivado' as const : 'pendente' as const,
      observacao: `Période: ${p.periodo}`,
      created_at: p.created_at,
      categorias: { nome: 'Salaires/Salários', cor: '#8b5cf6' },
      contas: null,
      _origem: 'folha' as const,
    }
  })

  const todasTransacoes: Transacao[] = [
    ...((transacoes ?? []) as Transacao[]).map(t => ({ ...t, _origem: 'manual' as const })),
    ...despesasComoTransacoes,
    ...pagamentosComoTransacoes,
  ].sort((a, b) => {
    const dataDiff = b.data.localeCompare(a.data)
    if (dataDiff !== 0) return dataDiff
    return b.created_at.localeCompare(a.created_at)
  })

  return (
    <TransacoesClient
      transacoes={todasTransacoes}
      categorias={(categorias ?? []) as Categoria[]}
      contas={(contas ?? []) as Conta[]}
    />
  )
}
