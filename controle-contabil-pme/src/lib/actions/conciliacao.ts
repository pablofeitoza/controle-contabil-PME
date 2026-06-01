'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export interface LinhaCSV {
  data: string
  descricao: string
  valor: number
  tipo: 'credito' | 'debito'
  saldo?: number
}

// Detecta e parseia formatos CSV de bancos canadenses
function parsearCSV(texto: string): LinhaCSV[] {
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (linhas.length < 2) return []

  // Remove BOM se presente
  const primeiraLinha = linhas[0].replace(/^﻿/, '')

  // Detectar separador: vírgula ou ponto-e-vírgula
  const sep = primeiraLinha.includes(';') ? ';' : ','

  const cabecalho = primeiraLinha.toLowerCase().split(sep).map(h => h.replace(/['"]/g, '').trim())

  // Mapeamento flexível de colunas
  const iData = cabecalho.findIndex(h => h.includes('date') || h.includes('data'))
  const iDesc = cabecalho.findIndex(h => h.includes('desc') || h.includes('libel') || h.includes('narrat'))
  const iDebit = cabecalho.findIndex(h => h.includes('debit') || h.includes('débit') || h.includes('withdrawal') || h.includes('out'))
  const iCredit = cabecalho.findIndex(h => h.includes('credit') || h.includes('crédit') || h.includes('deposit') || h.includes('in'))
  const iValor = cabecalho.findIndex(h => h === 'amount' || h === 'montant' || h === 'valor' || h === 'value')
  const iSaldo = cabecalho.findIndex(h => h.includes('balance') || h.includes('solde') || h.includes('saldo'))

  const resultado: LinhaCSV[] = []

  for (let i = 1; i < linhas.length; i++) {
    const cols = splitCSVLinha(linhas[i], sep)
    if (cols.length < 2) continue

    const dataRaw = iData >= 0 ? cols[iData]?.replace(/['"]/g, '').trim() : ''
    const descRaw = iDesc >= 0 ? cols[iDesc]?.replace(/['"]/g, '').trim() : cols[1]?.replace(/['"]/g, '').trim() ?? ''
    const saldoRaw = iSaldo >= 0 ? cols[iSaldo]?.replace(/['"$, ]/g, '') : undefined

    // Tentar parsear data em múltiplos formatos
    const data = normalizarData(dataRaw)
    if (!data) continue

    let valor = 0
    let tipo: 'credito' | 'debito' = 'debito'

    if (iDebit >= 0 && iCredit >= 0) {
      const debitRaw = cols[iDebit]?.replace(/['"$, ]/g, '') ?? ''
      const creditRaw = cols[iCredit]?.replace(/['"$, ]/g, '') ?? ''
      const debit = parseFloat(debitRaw) || 0
      const credit = parseFloat(creditRaw) || 0
      if (credit > 0) { valor = credit; tipo = 'credito' }
      else if (debit > 0) { valor = debit; tipo = 'debito' }
      else continue
    } else if (iValor >= 0) {
      const raw = cols[iValor]?.replace(/['"$, ]/g, '') ?? ''
      const num = parseFloat(raw)
      if (isNaN(num)) continue
      valor = Math.abs(num)
      tipo = num >= 0 ? 'credito' : 'debito'
    } else {
      continue
    }

    resultado.push({
      data,
      descricao: descRaw || 'Sem descrição',
      valor: parseFloat(valor.toFixed(2)),
      tipo,
      saldo: saldoRaw ? parseFloat(saldoRaw) || undefined : undefined,
    })
  }

  return resultado
}

function splitCSVLinha(linha: string, sep: string): string[] {
  const resultado: string[] = []
  let atual = ''
  let dentroAspas = false
  for (const c of linha) {
    if (c === '"') { dentroAspas = !dentroAspas }
    else if (c === sep && !dentroAspas) { resultado.push(atual); atual = '' }
    else { atual += c }
  }
  resultado.push(atual)
  return resultado
}

function normalizarData(raw: string): string | null {
  if (!raw) return null
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  // MM/DD/YYYY
  const mdY = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdY) return `${mdY[3]}-${mdY[1].padStart(2, '0')}-${mdY[2].padStart(2, '0')}`
  // DD/MM/YYYY
  const dmY = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (dmY) {
    const ano = dmY[3].length === 2 ? `20${dmY[3]}` : dmY[3]
    return `${ano}-${dmY[2].padStart(2, '0')}-${dmY[1].padStart(2, '0')}`
  }
  // Tentar Date nativo como fallback
  const d = new Date(raw)
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  return null
}

export async function importarExtrato(formData: FormData): Promise<{ error?: string; extratoId?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const arquivo = formData.get('arquivo') as File | null
  const contaId = formData.get('conta_id') as string | null
  const banco = formData.get('banco') as string | null

  if (!arquivo || arquivo.size === 0) return { error: 'Arquivo CSV obrigatório' }

  const texto = await arquivo.text()
  const linhas = parsearCSV(texto)

  if (linhas.length === 0) return { error: 'Nenhuma linha válida encontrada no CSV. Verifique o formato do arquivo.' }

  const datas = linhas.map(l => l.data).sort()
  const dataInicio = datas[0]
  const dataFim = datas[datas.length - 1]

  const { data: extrato, error: errExtrato } = await supabase
    .from('extratos')
    .insert({
      user_id: user.id,
      conta_id: contaId || null,
      nome_arquivo: arquivo.name,
      banco: banco || null,
      data_inicio: dataInicio,
      data_fim: dataFim,
      total_linhas: linhas.length,
      linhas_conciliadas: 0,
    })
    .select('id')
    .single()

  if (errExtrato || !extrato) return { error: 'Erro ao salvar extrato' }

  const linhasInsert = linhas.map(l => ({
    user_id: user.id,
    extrato_id: extrato.id,
    data: l.data,
    descricao: l.descricao,
    valor: l.valor,
    tipo: l.tipo,
    saldo: l.saldo ?? null,
    status: 'pendente',
  }))

  const { error: errLinhas } = await supabase.from('linhas_extrato').insert(linhasInsert)
  if (errLinhas) {
    await supabase.from('extratos').delete().eq('id', extrato.id)
    return { error: 'Erro ao salvar linhas do extrato' }
  }

  // Tentar matching automático: mesma data + mesmo valor + status pendente
  const { data: transacoes } = await supabase
    .from('transacoes')
    .select('id, data, valor, tipo')
    .eq('user_id', user.id)
    .gte('data', dataInicio)
    .lte('data', dataFim)

  if (transacoes && transacoes.length > 0) {
    const { data: linhasInseridas } = await supabase
      .from('linhas_extrato')
      .select('id, data, valor, tipo')
      .eq('extrato_id', extrato.id)

    if (linhasInseridas) {
      for (const linha of linhasInseridas) {
        const tipoTransacao = linha.tipo === 'credito' ? 'receita' : 'despesa'
        const match = transacoes.find(t =>
          t.data === linha.data &&
          Math.abs(Number(t.valor) - Number(linha.valor)) < 0.01 &&
          t.tipo === tipoTransacao
        )
        if (match) {
          await supabase
            .from('linhas_extrato')
            .update({ status: 'conciliado', transacao_id: match.id })
            .eq('id', linha.id)
        }
      }
    }

    // Atualizar contador de conciliadas
    const { count } = await supabase
      .from('linhas_extrato')
      .select('id', { count: 'exact', head: true })
      .eq('extrato_id', extrato.id)
      .eq('status', 'conciliado')

    await supabase
      .from('extratos')
      .update({ linhas_conciliadas: count ?? 0 })
      .eq('id', extrato.id)
  }

  revalidatePath('/dashboard/conciliacao')
  return { extratoId: extrato.id }
}

export async function conciliarLinha(linhaId: string, transacaoId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('linhas_extrato')
    .update({ status: 'conciliado', transacao_id: transacaoId })
    .eq('id', linhaId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  // Atualizar contador do extrato
  const { data: linha } = await supabase.from('linhas_extrato').select('extrato_id').eq('id', linhaId).single()
  if (linha) {
    const { count } = await supabase
      .from('linhas_extrato')
      .select('id', { count: 'exact', head: true })
      .eq('extrato_id', linha.extrato_id)
      .eq('status', 'conciliado')
    await supabase.from('extratos').update({ linhas_conciliadas: count ?? 0 }).eq('id', linha.extrato_id)
  }

  revalidatePath('/dashboard/conciliacao')
  return {}
}

export async function ignorarLinha(linhaId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('linhas_extrato')
    .update({ status: 'ignorado', transacao_id: null })
    .eq('id', linhaId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/conciliacao')
  return {}
}

export async function reabrirLinha(linhaId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('linhas_extrato')
    .update({ status: 'pendente', transacao_id: null })
    .eq('id', linhaId)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/conciliacao')
  return {}
}

export async function criarTransacaoDaLinha(
  linhaId: string,
  categoriaId: string | null,
  contaId: string | null
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: linha, error: errLinha } = await supabase
    .from('linhas_extrato')
    .select('*')
    .eq('id', linhaId)
    .eq('user_id', user.id)
    .single()

  if (errLinha || !linha) return { error: 'Linha não encontrada' }

  const { data: transacao, error: errT } = await supabase
    .from('transacoes')
    .insert({
      user_id: user.id,
      descricao: linha.descricao,
      valor: linha.valor,
      tipo: linha.tipo === 'credito' ? 'receita' : 'despesa',
      data: linha.data,
      categoria_id: categoriaId || null,
      conta_id: contaId || null,
      status: 'efetivado',
    })
    .select('id')
    .single()

  if (errT || !transacao) return { error: 'Erro ao criar transação' }

  await supabase
    .from('linhas_extrato')
    .update({ status: 'conciliado', transacao_id: transacao.id })
    .eq('id', linhaId)

  // Atualizar contador
  const { count } = await supabase
    .from('linhas_extrato')
    .select('id', { count: 'exact', head: true })
    .eq('extrato_id', linha.extrato_id)
    .eq('status', 'conciliado')
  await supabase.from('extratos').update({ linhas_conciliadas: count ?? 0 }).eq('id', linha.extrato_id)

  revalidatePath('/dashboard/conciliacao')
  revalidatePath('/dashboard/transacoes')
  return {}
}

export async function deletarExtrato(extratoId: string): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase.from('extratos').delete().eq('id', extratoId).eq('user_id', user.id)
  if (error) return { error: error.message }

  revalidatePath('/dashboard/conciliacao')
  return {}
}
