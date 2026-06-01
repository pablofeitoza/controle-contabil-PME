import { createClient } from '@/lib/supabase-server'
import ContasClient from '@/components/contas/ContasClient'
import type { Metadata } from 'next'
import type { Conta } from '@/types'

export const metadata: Metadata = { title: 'Comptes' }

export default async function ContasPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: contas } = await supabase
    .from('contas')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at')

  // Calcula saldo real: saldo_inicial + receitas efetivadas - despesas efetivadas por conta
  const { data: totaisPorConta } = await supabase
    .from('transacoes')
    .select('conta_id, tipo, valor')
    .eq('user_id', user.id)
    .eq('status', 'efetivado')

  const saldosPorConta: Record<string, number> = {}
  for (const c of (contas ?? []) as Conta[]) {
    saldosPorConta[c.id] = c.saldo_inicial
  }
  for (const t of (totaisPorConta ?? [])) {
    if (!t.conta_id) continue
    if (!(t.conta_id in saldosPorConta)) saldosPorConta[t.conta_id] = 0
    saldosPorConta[t.conta_id] += t.tipo === 'receita' ? t.valor : -t.valor
  }

  return <ContasClient contas={(contas ?? []) as Conta[]} saldosPorConta={saldosPorConta} />
}
