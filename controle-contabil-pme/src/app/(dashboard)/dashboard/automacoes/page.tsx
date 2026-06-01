import { createClient } from '@/lib/supabase-server'
import AutomacoesClient from '@/components/automacoes/AutomacoesClient'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Automations & Alerts' }

function inicioMes(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export default async function AutomacoesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const hoje = new Date().toISOString().split('T')[0]
  const mesInicio = inicioMes()
  const em7Dias = new Date()
  em7Dias.setDate(em7Dias.getDate() + 7)
  const limite7 = em7Dias.toISOString().split('T')[0]

  const [
    { data: contas },
    { data: transacoes },
    { data: faturasVencidas },
    { data: faturasVencendo },
    { data: reembolsosPendentes },
    { data: transacoesMes },
    { data: configRaw },
  ] = await Promise.all([
    supabase.from('contas').select('saldo_inicial').eq('user_id', user.id),
    supabase.from('transacoes').select('valor, tipo, status').eq('user_id', user.id).eq('status', 'efetivado'),
    supabase.from('faturas').select('numero, total, clientes(nome)').eq('user_id', user.id).eq('status', 'enviada').lt('data_vencimento', hoje),
    supabase.from('faturas').select('numero, total').eq('user_id', user.id).eq('status', 'enviada').gte('data_vencimento', hoje).lte('data_vencimento', limite7),
    supabase.from('reembolsos').select('valor').eq('user_id', user.id).eq('status', 'aprovado'),
    supabase.from('transacoes').select('valor, tipo').eq('user_id', user.id).gte('data', mesInicio).eq('status', 'efetivado'),
    supabase.from('configuracoes_automacoes').select('*').eq('user_id', user.id).maybeSingle(),
  ])

  const saldoBase = (contas ?? []).reduce((s, c) => s + (c.saldo_inicial ?? 0), 0)
  const ajuste = (transacoes ?? []).reduce((s, t) => s + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
  const saldoTotal = saldoBase + ajuste

  const receitas = (transacoesMes ?? []).filter(t => t.tipo === 'receita').reduce((s, t) => s + t.valor, 0)
  const despesasMes = (transacoesMes ?? []).filter(t => t.tipo === 'despesa').reduce((s, t) => s + t.valor, 0)

  const mes = new Date().getMonth() + 1
  const trimestresGST = [3, 6, 9, 12]
  const proximoTrimestre = trimestresGST.find(t => t >= mes) ?? 3
  const diasGST = Math.ceil((new Date(new Date().getFullYear(), proximoTrimestre, 0).getTime() - Date.now()) / 86400000)

  const faturasVencidasData = (faturasVencidas ?? []).map(f => {
    const cl = f.clientes as unknown as { nome: string } | null
    return { numero: f.numero as string, total: f.total as number, clienteNome: cl?.nome ?? '' }
  })
  const faturasVcendoData = (faturasVencendo ?? []).map(f => ({ numero: f.numero as string, total: f.total as number }))
  const reembolsosData = (reembolsosPendentes ?? []).map(r => ({ valor: r.valor as number }))

  const config = configRaw ?? null

  return (
    <AutomacoesClient
      emailUsuario={user.email ?? ''}
      saldoTotal={saldoTotal}
      faturasVencidas={faturasVencidasData}
      faturasVencendo={faturasVcendoData}
      reembolsosPendentes={reembolsosData}
      diasGST={diasGST}
      receitas={receitas}
      despesasMes={despesasMes}
      config={config}
    />
  )
}
