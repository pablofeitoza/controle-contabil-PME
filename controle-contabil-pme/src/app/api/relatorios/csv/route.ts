import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { buscarRelatorioPL, buscarRelatorioGST, buscarRelatorioFolha } from '@/lib/actions/relatorios'

function csvEscape(v: string | number | null | undefined): string {
  const s = String(v ?? '')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`
  return s
}

function linhas(rows: string[][]): string {
  return rows.map(r => r.map(csvEscape).join(',')).join('\n')
}

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const tipo = searchParams.get('tipo') ?? 'pl'
  const inicio = searchParams.get('inicio') ?? new Date().toISOString().slice(0, 7) + '-01'
  const fim = searchParams.get('fim') ?? new Date().toISOString().slice(0, 10)

  let csv = ''
  let filename = 'relatorio.csv'

  if (tipo === 'pl') {
    const data = await buscarRelatorioPL(inicio, fim)
    if ('error' in data) return NextResponse.json({ error: data.error }, { status: 500 })
    filename = `PL_${inicio}_${fim}.csv`
    csv = linhas([
      ['Relatório de Lucro e Perda', `${inicio} a ${fim}`],
      [],
      ['RECEITAS'],
      ['Categoria', 'Valor ($)', '% do Total'],
      ...data.receitas.map(r => [r.categoria, r.valor.toFixed(2), r.percentual.toFixed(1) + '%']),
      ['TOTAL RECEITAS', data.totalReceitas.toFixed(2), '100%'],
      [],
      ['DESPESAS'],
      ['Categoria', 'Valor ($)', '% do Total'],
      ...data.despesas.map(d => [d.categoria, d.valor.toFixed(2), d.percentual.toFixed(1) + '%']),
      ['TOTAL DESPESAS', data.totalDespesas.toFixed(2), '100%'],
      [],
      ['RESULTADO LÍQUIDO', data.resultado.toFixed(2), ''],
      ['MARGEM', data.margem.toFixed(1) + '%', ''],
    ])
  } else if (tipo === 'gst') {
    const data = await buscarRelatorioGST(inicio, fim)
    if ('error' in data) return NextResponse.json({ error: data.error }, { status: 500 })
    filename = `GST_QST_${inicio}_${fim}.csv`
    csv = linhas([
      ['Relatório GST/QST — Revenu Québec', `${inicio} a ${fim}`],
      [],
      ['IMPOSTOS COLETADOS'],
      ['Descrição', 'Base ($)', 'Taxa', 'Valor ($)'],
      ['Base de receitas tributáveis (faturas pagas)', data.baseReceitas.toFixed(2), '', ''],
      ['GST coletado', data.baseReceitas.toFixed(2), '5%', data.gstColetado.toFixed(2)],
      ['QST coletado', data.baseReceitas.toFixed(2), '9.975%', data.qstColetado.toFixed(2)],
      ['Total impostos coletados', '', '', data.totalImpostosColetados.toFixed(2)],
      [],
      ['CRÉDITOS (ITC/ITR)'],
      ['Descrição', 'Base ($)', 'Taxa', 'Valor ($)'],
      ['Base de despesas pagas', data.baseDespesas.toFixed(2), '', ''],
      ['ITC — crédito GST', data.baseDespesas.toFixed(2), '5%', data.itcGST.toFixed(2)],
      ['ITR — crédito QST', data.baseDespesas.toFixed(2), '9.975%', data.itrQST.toFixed(2)],
      [],
      ['LÍQUIDO A PAGAR'],
      ['GST líquido', data.gstLiquido.toFixed(2)],
      ['QST líquido', data.qstLiquido.toFixed(2)],
      ['TOTAL A PAGAR', data.totalAPagar.toFixed(2)],
    ])
  } else if (tipo === 'folha') {
    const data = await buscarRelatorioFolha(inicio, fim)
    if ('error' in data) return NextResponse.json({ error: data.error }, { status: 500 })
    filename = `Folha_${inicio}_${fim}.csv`
    csv = linhas([
      ['Resumo Folha de Pagamento', `${inicio} a ${fim}`],
      [],
      ['Funcionário', 'Cargo', 'Salário Bruto ($)', 'QPP ($)', 'EI ($)', 'QPIP ($)', 'FSS ($)', 'Outros ($)', 'Custo Total ($)'],
      ...data.funcionarios.map(f => [
        f.nome, f.cargo ?? '', f.salarioBruto.toFixed(2),
        f.qpp.toFixed(2), f.ei.toFixed(2), f.qpip.toFixed(2),
        f.fss.toFixed(2), f.outrosBeneficios.toFixed(2), f.custoTotal.toFixed(2),
      ]),
      [],
      ['TOTAIS', '', data.totalBruto.toFixed(2), '', '', '', '', '', data.totalCusto.toFixed(2)],
    ])
  } else if (tipo === 'quickbooks') {
    // Formato CSV compatível com QuickBooks (IIF simplificado)
    const data = await buscarRelatorioPL(inicio, fim)
    if ('error' in data) return NextResponse.json({ error: data.error }, { status: 500 })
    filename = `QuickBooks_${inicio}_${fim}.csv`
    csv = linhas([
      ['!ACCNT', 'NAME', 'ACCNTTYPE'],
      ['ACCNT', 'Receitas', 'INC'],
      ['ACCNT', 'Despesas', 'EXP'],
      [],
      ['!TRNS', 'DATE', 'ACCNT', 'MEMO', 'AMOUNT'],
      ...data.receitas.map(r => ['TRNS', inicio, r.categoria, 'Receita', r.valor.toFixed(2)]),
      ...data.despesas.map(d => ['TRNS', inicio, d.categoria, 'Despesa', (-d.valor).toFixed(2)]),
    ])
  }

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
