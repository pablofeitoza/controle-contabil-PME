'use server'

import { createClient } from '@/lib/supabase-server'

export interface LinhaCategoria {
  categoria: string
  cor: string
  valor: number
  percentual: number
}

export interface RelatorioPL {
  periodo: { inicio: string; fim: string }
  receitas: LinhaCategoria[]
  despesas: LinhaCategoria[]
  totalReceitas: number
  totalDespesas: number
  resultado: number
  margem: number
}

export interface RelatorioGST {
  periodo: { inicio: string; fim: string }
  baseReceitas: number       // total faturas pagas no período
  gstColetado: number        // 5%
  qstColetado: number        // 9.975%
  totalImpostosColetados: number
  baseDespesas: number       // total despesas no período (para ITC/ITR)
  itcGST: number             // crédito GST sobre despesas (5%)
  itrQST: number             // crédito QST sobre despesas (9.975%)
  gstLiquido: number
  qstLiquido: number
  totalAPagar: number
}

export interface LinhaFolha {
  nome: string
  cargo: string | null
  salarioBruto: number
  qpp: number
  ei: number
  qpip: number
  fss: number
  outrosBeneficios: number
  impostoFederal: number
  impostoProvincial: number
  salarioLiquido: number
  custoTotal: number
}

export interface RelatorioFolha {
  periodo: { inicio: string; fim: string }
  funcionarios: LinhaFolha[]
  totalBruto: number
  totalEncargos: number
  totalCusto: number
}

export async function buscarRelatorioPL(inicio: string, fim: string): Promise<RelatorioPL | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // periodo YYYY-MM para filtrar pagamentos de folha dentro do intervalo
  const periodoInicio = inicio.slice(0, 7)
  const periodoFim = fim.slice(0, 7)

  const [{ data: transacoes }, { data: despesas }, { data: pagamentos }] = await Promise.all([
    supabase
      .from('transacoes')
      .select('valor, tipo, categorias(nome, cor)')
      .eq('user_id', user.id)
      .eq('status', 'efetivado')
      .gte('data', inicio)
      .lte('data', fim),
    supabase
      .from('despesas')
      .select('valor, categorias(nome, cor)')
      .eq('user_id', user.id)
      .eq('status', 'pago')
      .gte('data', inicio)
      .lte('data', fim),
    supabase
      .from('pagamentos')
      .select('custo_total')
      .eq('user_id', user.id)
      .eq('status', 'pago')
      .gte('periodo', periodoInicio)
      .lte('periodo', periodoFim),
  ])

  if (!transacoes) return { error: 'Erro ao buscar transações' }

  const mapReceitas = new Map<string, { cor: string; valor: number }>()
  const mapDespesas = new Map<string, { cor: string; valor: number }>()

  for (const t of transacoes) {
    const cat = (t.categorias as unknown as { nome: string; cor: string } | null)
    const nome = cat?.nome ?? 'Sem categoria'
    const cor = cat?.cor ?? '#64748b'
    const map = t.tipo === 'receita' ? mapReceitas : mapDespesas
    const prev = map.get(nome) ?? { cor, valor: 0 }
    map.set(nome, { cor, valor: prev.valor + Number(t.valor) })
  }

  // Inclui despesas do módulo de despesas no P&L
  for (const d of (despesas ?? [])) {
    const cat = (d.categorias as unknown as { nome: string; cor: string } | null)
    const nome = cat?.nome ?? 'Outras Despesas'
    const cor = cat?.cor ?? '#64748b'
    const prev = mapDespesas.get(nome) ?? { cor, valor: 0 }
    mapDespesas.set(nome, { cor, valor: prev.valor + Number(d.valor) })
  }

  // Inclui custo total da folha de pagamento no P&L como "Salaires/Salários"
  const totalFolha = (pagamentos ?? []).reduce((s, p) => s + Number(p.custo_total), 0)
  if (totalFolha > 0) {
    const prevFolha = mapDespesas.get('Salaires/Salários') ?? { cor: '#8b5cf6', valor: 0 }
    mapDespesas.set('Salaires/Salários', { cor: '#8b5cf6', valor: prevFolha.valor + totalFolha })
  }

  const totalReceitas = Array.from(mapReceitas.values()).reduce((s, v) => s + v.valor, 0)
  const totalDespesas = Array.from(mapDespesas.values()).reduce((s, v) => s + v.valor, 0)
  const resultado = totalReceitas - totalDespesas
  const margem = totalReceitas > 0 ? (resultado / totalReceitas) * 100 : 0

  const toLinhas = (map: Map<string, { cor: string; valor: number }>, total: number): LinhaCategoria[] =>
    Array.from(map.entries())
      .map(([categoria, { cor, valor }]) => ({
        categoria,
        cor,
        valor,
        percentual: total > 0 ? (valor / total) * 100 : 0,
      }))
      .sort((a, b) => b.valor - a.valor)

  return {
    periodo: { inicio, fim },
    receitas: toLinhas(mapReceitas, totalReceitas),
    despesas: toLinhas(mapDespesas, totalDespesas),
    totalReceitas,
    totalDespesas,
    resultado,
    margem,
  }
}

export async function buscarRelatorioGST(inicio: string, fim: string): Promise<RelatorioGST | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // Faturas pagas no período como base de receitas tributáveis
  const { data: faturas } = await supabase
    .from('faturas')
    .select('subtotal, desconto, gst, qst, total')
    .eq('user_id', user.id)
    .eq('status', 'paga')
    .gte('data_emissao', inicio)
    .lte('data_emissao', fim)

  // Despesas no período como base para ITC/ITR
  const { data: despesas } = await supabase
    .from('despesas')
    .select('valor')
    .eq('user_id', user.id)
    .eq('status', 'pago')
    .gte('data', inicio)
    .lte('data', fim)

  const baseReceitas = (faturas ?? []).reduce((s, f) => s + Number(f.subtotal) - Number(f.desconto), 0)
  const gstColetado = (faturas ?? []).reduce((s, f) => s + Number(f.gst), 0)
  const qstColetado = (faturas ?? []).reduce((s, f) => s + Number(f.qst), 0)
  const totalImpostosColetados = gstColetado + qstColetado

  const baseDespesas = (despesas ?? []).reduce((s, d) => s + Number(d.valor), 0)
  const itcGST = parseFloat((baseDespesas * 0.05).toFixed(2))
  const itrQST = parseFloat((baseDespesas * 0.09975).toFixed(2))

  const gstLiquido = parseFloat((gstColetado - itcGST).toFixed(2))
  const qstLiquido = parseFloat((qstColetado - itrQST).toFixed(2))
  const totalAPagar = gstLiquido + qstLiquido

  return {
    periodo: { inicio, fim },
    baseReceitas,
    gstColetado,
    qstColetado,
    totalImpostosColetados,
    baseDespesas,
    itcGST,
    itrQST,
    gstLiquido,
    qstLiquido,
    totalAPagar,
  }
}

export async function buscarRelatorioFolha(inicio: string, fim: string): Promise<RelatorioFolha | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  // periodo no formato YYYY-MM — busca pagamentos cujo período está dentro do intervalo
  const periodoInicio = inicio.slice(0, 7)
  const periodoFim = fim.slice(0, 7)

  const { data: pagamentos } = await supabase
    .from('pagamentos')
    .select('*, funcionarios(nome, cargo)')
    .eq('user_id', user.id)
    .gte('periodo', periodoInicio)
    .lte('periodo', periodoFim)

  if (!pagamentos) return { error: 'Erro ao buscar pagamentos' }

  const map = new Map<string, LinhaFolha>()
  for (const p of pagamentos) {
    const func = p.funcionarios as { nome: string; cargo: string | null } | null
    const nome = func?.nome ?? '—'
    const prev = map.get(p.funcionario_id) ?? {
      nome,
      cargo: func?.cargo ?? null,
      salarioBruto: 0,
      qpp: 0,
      ei: 0,
      qpip: 0,
      fss: 0,
      outrosBeneficios: 0,
      impostoFederal: 0,
      impostoProvincial: 0,
      salarioLiquido: 0,
      custoTotal: 0,
    }
    const bruto = Number(p.salario_bruto)
    const impFed = Number(p.imposto_federal ?? 0)
    const impProv = Number(p.imposto_provincial ?? 0)
    map.set(p.funcionario_id, {
      nome,
      cargo: func?.cargo ?? null,
      salarioBruto:      prev.salarioBruto + bruto,
      qpp:               prev.qpp + Number(p.qpp),
      ei:                prev.ei + Number(p.ei),
      qpip:              prev.qpip + Number(p.qpip),
      fss:               prev.fss + Number(p.fss),
      outrosBeneficios:  prev.outrosBeneficios + Number(p.outros_beneficios),
      impostoFederal:    prev.impostoFederal + impFed,
      impostoProvincial: prev.impostoProvincial + impProv,
      salarioLiquido:    prev.salarioLiquido + (bruto - impFed - impProv),
      custoTotal:        prev.custoTotal + Number(p.custo_total),
    })
  }

  const funcionarios = Array.from(map.values()).sort((a, b) => b.custoTotal - a.custoTotal)
  const totalBruto = funcionarios.reduce((s, f) => s + f.salarioBruto, 0)
  const totalEncargos = funcionarios.reduce((s, f) => s + f.qpp + f.ei + f.qpip + f.fss + f.outrosBeneficios, 0)
  const totalCusto = funcionarios.reduce((s, f) => s + f.custoTotal, 0)

  return { periodo: { inicio, fim }, funcionarios, totalBruto, totalEncargos, totalCusto }
}

export interface MesComparativo {
  mes: string      // '01'..'12'
  label: string    // 'Jan', 'Fev', etc
  receitas: number
  despesas: number
  receitasAnt: number
  despesasAnt: number
}

export async function buscarComparativoAnual(): Promise<MesComparativo[] | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const anoAtual = new Date().getFullYear()
  const anoAnt = anoAtual - 1

  const [{ data: txAtual }, { data: txAnt }] = await Promise.all([
    supabase
      .from('transacoes')
      .select('valor, tipo, data')
      .eq('user_id', user.id)
      .eq('status', 'efetivado')
      .gte('data', `${anoAtual}-01-01`)
      .lte('data', `${anoAtual}-12-31`),
    supabase
      .from('transacoes')
      .select('valor, tipo, data')
      .eq('user_id', user.id)
      .eq('status', 'efetivado')
      .gte('data', `${anoAnt}-01-01`)
      .lte('data', `${anoAnt}-12-31`),
  ])

  const labels = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']

  const acumular = (rows: { valor: number; tipo: string; data: string }[] | null) => {
    const rec = Array(12).fill(0)
    const dep = Array(12).fill(0)
    for (const t of rows ?? []) {
      const m = parseInt(t.data.slice(5, 7)) - 1
      if (t.tipo === 'receita') rec[m] += Number(t.valor)
      else dep[m] += Number(t.valor)
    }
    return { rec, dep }
  }

  const atual = acumular(txAtual)
  const ant = acumular(txAnt)

  return Array.from({ length: 12 }, (_, i) => ({
    mes: String(i + 1).padStart(2, '0'),
    label: labels[i],
    receitas: atual.rec[i],
    despesas: atual.dep[i],
    receitasAnt: ant.rec[i],
    despesasAnt: ant.dep[i],
  }))
}
