import { createClient } from '@/lib/supabase-server'
import DashboardClient from '@/components/dashboard/DashboardClient'
import type { Metadata } from 'next'
import type { Transacao, Conta, Despesa, Pagamento, PontoFluxo, ProjecaoCaixa } from '@/types'

export const metadata: Metadata = { title: 'Tableau de bord' }

function inicioMes(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function fimMes(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-31`
}

function inicioMesAnterior(): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function fimMesAnterior(): string {
  const d = new Date()
  d.setDate(0)
  return d.toISOString().split('T')[0]
}

function periodoMesAtual(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function periodoMesAnterior(): string {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function semanaLabel(data: string): string {
  const d = new Date(data + 'T00:00:00')
  const inicio = new Date(d)
  inicio.setDate(d.getDate() - d.getDay())
  return `${String(inicio.getDate()).padStart(2, '0')}/${String(inicio.getMonth() + 1).padStart(2, '0')}`
}

export interface FaturaVencida {
  id: string
  numero: string
  total: number
  data_vencimento: string
  cliente_nome: string
}

export interface ContaSaldo {
  id: string
  nome: string
  tipo: string
  saldo: number
}

export interface VencimentoFiscal {
  label: string
  data: string
  diasRestantes: number
}

interface EntradaUnificada {
  id: string
  descricao: string
  valor: number
  tipo: 'receita' | 'despesa'
  data: string
  status: 'efetivado' | 'pendente'
  created_at: string
  _origem: 'manual' | 'despesa'
}

function despesaParaEntrada(d: Despesa): EntradaUnificada {
  return {
    id: `despesa-${d.id}`,
    descricao: d.descricao,
    valor: d.valor,
    tipo: 'despesa',
    data: d.data,
    status: d.status === 'pago' ? 'efetivado' : 'pendente',
    created_at: d.created_at,
    _origem: 'despesa',
  }
}

function transacaoParaEntrada(t: Transacao): EntradaUnificada {
  return {
    id: t.id,
    descricao: t.descricao,
    valor: t.valor,
    tipo: t.tipo,
    data: t.data,
    status: t.status,
    created_at: t.created_at,
    _origem: 'manual',
  }
}

function calcularDadosGrafico(entradas: EntradaUnificada[]): PontoFluxo[] {
  const mapa: Record<string, { receitas: number; despesas: number }> = {}
  for (const t of entradas) {
    if (t.status !== 'efetivado') continue
    const key = semanaLabel(t.data)
    if (!mapa[key]) mapa[key] = { receitas: 0, despesas: 0 }
    if (t.tipo === 'receita') mapa[key].receitas += t.valor
    else mapa[key].despesas += t.valor
  }
  return Object.entries(mapa)
    .map(([semana, v]) => ({ semana, ...v }))
    .slice(-8)
}

function calcularProjecao(entradas: EntradaUnificada[]): ProjecaoCaixa {
  const hoje = new Date()
  const pendentes = entradas.filter(t => t.status === 'pendente')
  const soma = (diasFuturos: number) => {
    const limite = new Date(hoje)
    limite.setDate(hoje.getDate() + diasFuturos)
    return pendentes
      .filter(t => new Date(t.data + 'T00:00:00') <= limite)
      .reduce((acc, t) => acc + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
  }
  return { dias30: soma(30), dias60: soma(60), dias90: soma(90) }
}

function calcularVencimentosFiscais(): VencimentoFiscal[] {
  const hoje = new Date()
  const hojeStr = hoje.toISOString().split('T')[0]
  const ano = hoje.getFullYear()

  const candidatos: { label: string; data: string }[] = [
    { label: 'GST/QST — T1', data: `${ano}-04-30` },
    { label: 'GST/QST — T2', data: `${ano}-07-31` },
    { label: 'GST/QST — T3', data: `${ano}-10-31` },
    { label: 'GST/QST — T4', data: `${ano + 1}-01-31` },
    { label: 'T4 / Relevé 1', data: `${ano + 1}-02-28` },
  ]

  return candidatos
    .filter(c => c.data >= hojeStr)
    .slice(0, 3)
    .map(c => {
      const diff = Math.ceil(
        (new Date(c.data).getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)
      )
      return { ...c, diasRestantes: diff }
    })
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const mesInicio      = inicioMes()
  const mesFim         = fimMes()
  const mesAntInicio   = inicioMesAnterior()
  const mesAntFim      = fimMesAnterior()
  const periodoMes     = periodoMesAtual()
  const periodoMesAnt  = periodoMesAnterior()
  const hoje           = new Date().toISOString().split('T')[0]

  const [
    { data: contas },
    { data: transacoesMes },
    { data: todasTransacoes },
    { data: despesasMesData },
    { data: todasDespesas },
    { data: pagamentosMes },
    { data: todosPagamentos },
    { data: transacoesMesAnt },
    { data: despesasMesAntData },
    { data: pagamentosMesAnt },
    { data: faturasVencidasRaw },
    { data: faturasAbertasRaw },
  ] = await Promise.all([
    supabase.from('contas').select('*').eq('user_id', user.id),
    supabase.from('transacoes').select('*, conta_id').eq('user_id', user.id).gte('data', mesInicio),
    supabase.from('transacoes').select('*').eq('user_id', user.id).order('data', { ascending: false }).limit(200),
    supabase.from('despesas').select('*, conta_id').eq('user_id', user.id).gte('data', mesInicio),
    supabase.from('despesas').select('*').eq('user_id', user.id).order('data', { ascending: false }).limit(200),
    supabase.from('pagamentos').select('custo_total, status, periodo').eq('user_id', user.id).eq('periodo', periodoMes),
    supabase.from('pagamentos').select('custo_total, status').eq('user_id', user.id).eq('status', 'pago'),
    supabase.from('transacoes').select('valor, tipo, status').eq('user_id', user.id).gte('data', mesAntInicio).lte('data', mesAntFim),
    supabase.from('despesas').select('valor, status').eq('user_id', user.id).gte('data', mesAntInicio).lte('data', mesAntFim),
    supabase.from('pagamentos').select('custo_total, status').eq('user_id', user.id).eq('periodo', periodoMesAnt),
    supabase.from('faturas').select('id, numero, total, data_vencimento, clientes(nome)').eq('user_id', user.id).eq('status', 'enviada').lt('data_vencimento', hoje).order('data_vencimento'),
    supabase.from('faturas').select('id, numero, total, data_vencimento, clientes(nome)').eq('user_id', user.id).eq('status', 'enviada').gte('data_vencimento', hoje).order('data_vencimento').limit(5),
  ])

  // ── Saldo global ────────────────────────────────────────────────────────────
  const saldoBase = (contas ?? []).reduce((a: number, c: Conta) => a + (c.saldo_inicial ?? 0), 0)
  const ajusteTransacoes = ((todasTransacoes ?? []) as Transacao[])
    .filter(t => t.status === 'efetivado')
    .reduce((a, t) => a + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
  const ajusteDespesas = ((todasDespesas ?? []) as Despesa[])
    .filter(d => d.status === 'pago')
    .reduce((a, d) => a - d.valor, 0)
  const ajusteFolha = ((todosPagamentos ?? []) as Pick<Pagamento, 'custo_total' | 'status'>[])
    .reduce((a, p) => a - Number(p.custo_total), 0)
  const saldoTotal = saldoBase + ajusteTransacoes + ajusteDespesas + ajusteFolha

  // ── Mês atual ───────────────────────────────────────────────────────────────
  const receitasMes = ((transacoesMes ?? []) as Transacao[])
    .filter(t => t.tipo === 'receita' && t.status === 'efetivado')
    .reduce((a, t) => a + t.valor, 0)
  const despesasMesTransacoes = ((transacoesMes ?? []) as Transacao[])
    .filter(t => t.tipo === 'despesa' && t.status === 'efetivado')
    .reduce((a, t) => a + t.valor, 0)
  const despesasMesModulo = ((despesasMesData ?? []) as Despesa[])
    .filter(d => d.status === 'pago')
    .reduce((a, d) => a + d.valor, 0)
  const despesasMesFolha = ((pagamentosMes ?? []) as Pick<Pagamento, 'custo_total' | 'status'>[])
    .filter(p => p.status === 'pago')
    .reduce((a, p) => a + Number(p.custo_total), 0)
  const despesasMes = despesasMesTransacoes + despesasMesModulo + despesasMesFolha
  const resultadoMes = receitasMes - despesasMes
  const margemMes = receitasMes > 0 ? (resultadoMes / receitasMes) * 100 : 0

  // ── Mês anterior ────────────────────────────────────────────────────────────
  const receitasMesAnt = ((transacoesMesAnt ?? []) as Pick<Transacao, 'valor' | 'tipo' | 'status'>[])
    .filter(t => t.tipo === 'receita' && t.status === 'efetivado')
    .reduce((a, t) => a + t.valor, 0)
  const despesasMesAnt = ((despesasMesAntData ?? []) as Pick<Despesa, 'valor' | 'status'>[])
    .filter(d => d.status === 'pago')
    .reduce((a, d) => a + d.valor, 0)
    + ((pagamentosMesAnt ?? []) as Pick<Pagamento, 'custo_total' | 'status'>[])
    .filter(p => p.status === 'pago')
    .reduce((a, p) => a + Number(p.custo_total), 0)

  const varReceitas  = receitasMesAnt > 0 ? ((receitasMes - receitasMesAnt) / receitasMesAnt) * 100 : null
  const varDespesas  = despesasMesAnt > 0 ? ((despesasMes - despesasMesAnt) / despesasMesAnt) * 100 : null

  // ── Saldo por conta ─────────────────────────────────────────────────────────
  const contasSaldo: ContaSaldo[] = (contas ?? []).map((c: Conta) => {
    const txConta = ((todasTransacoes ?? []) as (Transacao & { conta_id?: string })[])
      .filter(t => t.conta_id === c.id && t.status === 'efetivado')
      .reduce((a, t) => a + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
    const depConta = ((todasDespesas ?? []) as (Despesa & { conta_id?: string })[])
      .filter(d => d.conta_id === c.id && d.status === 'pago')
      .reduce((a, d) => a - d.valor, 0)
    return {
      id: c.id,
      nome: c.nome,
      tipo: c.tipo,
      saldo: (c.saldo_inicial ?? 0) + txConta + depConta,
    }
  })

  // ── Faturas vencidas ─────────────────────────────────────────────────────────
  const faturasVencidas: FaturaVencida[] = (faturasVencidasRaw ?? []).map(f => ({
    id: f.id,
    numero: f.numero,
    total: f.total,
    data_vencimento: f.data_vencimento,
    cliente_nome: (f.clientes as unknown as { nome: string } | null)?.nome ?? '—',
  }))
  const totalVencido = faturasVencidas.reduce((a, f) => a + f.total, 0)

  // ── Faturas abertas (não vencidas) ──────────────────────────────────────────
  const faturasAbertas: FaturaVencida[] = (faturasAbertasRaw ?? []).map(f => ({
    id: f.id,
    numero: f.numero,
    total: f.total,
    data_vencimento: f.data_vencimento,
    cliente_nome: (f.clientes as unknown as { nome: string } | null)?.nome ?? '—',
  }))

  // ── Gráfico + projeção + alertas ────────────────────────────────────────────
  const todasEntradasHistorico: EntradaUnificada[] = [
    ...((todasTransacoes ?? []) as Transacao[]).map(transacaoParaEntrada),
    ...((todasDespesas ?? []) as Despesa[]).map(despesaParaEntrada),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.created_at.localeCompare(a.created_at))

  const dadosGrafico    = calcularDadosGrafico(todasEntradasHistorico)
  const projecao        = calcularProjecao(todasEntradasHistorico)
  const alertaSaldoBaixo = saldoTotal > 0 && saldoTotal < 500
  const ultimasEntradas  = todasEntradasHistorico.slice(0, 5)
  const vencimentosFiscais = calcularVencimentosFiscais()

  return (
    <DashboardClient
      email={user.email}
      saldoTotal={saldoTotal}
      receitasMes={receitasMes}
      despesasMes={despesasMes}
      resultadoMes={resultadoMes}
      margemMes={margemMes}
      varReceitas={varReceitas}
      varDespesas={varDespesas}
      dadosGrafico={dadosGrafico}
      projecao={projecao}
      ultimasEntradas={ultimasEntradas}
      alertaSaldoBaixo={alertaSaldoBaixo}
      contasSaldo={contasSaldo}
      faturasVencidas={faturasVencidas}
      totalVencido={totalVencido}
      faturasAbertas={faturasAbertas}
      vencimentosFiscais={vencimentosFiscais}
    />
  )
}
