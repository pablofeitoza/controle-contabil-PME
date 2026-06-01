import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'
import Anthropic from '@anthropic-ai/sdk'

interface LinhaExtrato {
  data: string
  descricao: string
  valor: number
  tipo: 'credito' | 'debito'
  saldo?: number
}

// ─── CSV parser ───────────────────────────────────────────────────────────────

function parsearCSV(texto: string): LinhaExtrato[] {
  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (linhas.length < 2) return []

  const primeiraLinha = linhas[0].replace(/^﻿/, '')
  const sep = primeiraLinha.includes(';') ? ';' : ','
  const cabecalho = primeiraLinha.toLowerCase().split(sep).map(h => h.replace(/['"]/g, '').trim())

  const iData   = cabecalho.findIndex(h => h.includes('date') || h.includes('data'))
  const iDesc   = cabecalho.findIndex(h => h.includes('desc') || h.includes('libel') || h.includes('narrat'))
  const iDebit  = cabecalho.findIndex(h => h.includes('debit') || h.includes('débit') || h.includes('withdrawal') || h.includes('out'))
  const iCredit = cabecalho.findIndex(h => h.includes('credit') || h.includes('crédit') || h.includes('deposit') || h.includes('in'))
  const iValor  = cabecalho.findIndex(h => h === 'amount' || h === 'montant' || h === 'valor' || h === 'value')
  const iSaldo  = cabecalho.findIndex(h => h.includes('balance') || h.includes('solde') || h.includes('saldo'))

  const resultado: LinhaExtrato[] = []

  for (let i = 1; i < linhas.length; i++) {
    const cols = splitLinha(linhas[i], sep)
    if (cols.length < 2) continue

    const dataRaw  = iData >= 0 ? cols[iData]?.replace(/['"]/g, '').trim() : ''
    const descRaw  = iDesc >= 0 ? cols[iDesc]?.replace(/['"]/g, '').trim() : cols[1]?.replace(/['"]/g, '').trim() ?? ''
    const saldoRaw = iSaldo >= 0 ? cols[iSaldo]?.replace(/['"$, ]/g, '') : undefined
    const data = normalizarData(dataRaw)
    if (!data) continue

    let valor = 0
    let tipo: 'credito' | 'debito' = 'debito'

    if (iDebit >= 0 && iCredit >= 0) {
      const debit  = parseFloat(cols[iDebit]?.replace(/['"$, ]/g, '')  ?? '') || 0
      const credit = parseFloat(cols[iCredit]?.replace(/['"$, ]/g, '') ?? '') || 0
      if (credit > 0)      { valor = credit; tipo = 'credito' }
      else if (debit > 0)  { valor = debit;  tipo = 'debito'  }
      else continue
    } else if (iValor >= 0) {
      const num = parseFloat(cols[iValor]?.replace(/['"$, ]/g, '') ?? '')
      if (isNaN(num)) continue
      valor = Math.abs(num)
      tipo  = num >= 0 ? 'credito' : 'debito'
    } else {
      continue
    }

    resultado.push({
      data,
      descricao: descRaw || 'Sans description',
      valor: parseFloat(valor.toFixed(2)),
      tipo,
      saldo: saldoRaw ? parseFloat(saldoRaw) || undefined : undefined,
    })
  }

  return resultado
}

function splitLinha(linha: string, sep: string): string[] {
  const res: string[] = []
  let atual = ''
  let aspas = false
  for (const c of linha) {
    if (c === '"') { aspas = !aspas }
    else if (c === sep && !aspas) { res.push(atual); atual = '' }
    else { atual += c }
  }
  res.push(atual)
  return res
}

function normalizarData(raw: string): string | null {
  if (!raw) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  const mdY = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdY) return `${mdY[3]}-${mdY[1].padStart(2, '0')}-${mdY[2].padStart(2, '0')}`
  const dmY = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
  if (dmY) {
    const ano = dmY[3].length === 2 ? `20${dmY[3]}` : dmY[3]
    return `${ano}-${dmY[2].padStart(2, '0')}-${dmY[1].padStart(2, '0')}`
  }
  const d = new Date(raw)
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  return null
}

// ─── PDF parser via Claude ────────────────────────────────────────────────────

async function parsearPDF(buffer: ArrayBuffer): Promise<LinhaExtrato[]> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY não configurada no servidor.')
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const base64 = Buffer.from(buffer).toString('base64')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const response = await (anthropic.messages.create as any)({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: base64 },
        },
        {
          type: 'text',
          text: `This is a bank statement PDF. Extract ALL transactions and return ONLY a valid JSON array. No markdown, no explanation.

Each transaction must have exactly these fields:
{
  "data": "YYYY-MM-DD",
  "descricao": "transaction description",
  "valor": 123.45,
  "tipo": "credito" or "debito",
  "saldo": 1234.56 or null
}

Rules:
- "credito" = money coming IN (deposit, transfer in, credit)
- "debito" = money going OUT (payment, withdrawal, debit)
- valor must be a positive number
- saldo is the running balance after the transaction, or null if not shown
- Include ALL transactions visible on all pages
- Return [] if no transactions found

Respond with ONLY the JSON array.`,
        },
      ],
    }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text.trim() : ''

  // Extract JSON array even if Claude wraps in code blocks
  const jsonStr = (() => {
    const blocoMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/)
    if (blocoMatch) return blocoMatch[1].trim()
    const arrayMatch = text.match(/\[[\s\S]*\]/)
    if (arrayMatch) return arrayMatch[0]
    return text
  })()

  let parsed: unknown[]
  try {
    parsed = JSON.parse(jsonStr)
    if (!Array.isArray(parsed)) throw new Error('not array')
  } catch {
    throw new Error('Claude não conseguiu extrair transações do PDF. Verifique se o arquivo é um extrato bancário legível.')
  }

  const linhas: LinhaExtrato[] = []
  for (const item of parsed) {
    if (typeof item !== 'object' || !item) continue
    const obj = item as Record<string, unknown>
    const data = normalizarData(String(obj.data ?? ''))
    if (!data) continue
    const valor = parseFloat(String(obj.valor ?? '0'))
    if (isNaN(valor) || valor <= 0) continue
    linhas.push({
      data,
      descricao: String(obj.descricao || 'Sans description').slice(0, 500),
      valor: parseFloat(valor.toFixed(2)),
      tipo: String(obj.tipo) === 'credito' ? 'credito' : 'debito',
      saldo: obj.saldo != null ? parseFloat(String(obj.saldo)) || undefined : undefined,
    })
  }

  return linhas
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const formData = await req.formData()
  const arquivo  = formData.get('arquivo') as File | null
  const contaId  = formData.get('conta_id') as string | null
  const banco    = formData.get('banco') as string | null

  if (!arquivo || arquivo.size === 0) {
    return NextResponse.json({ error: 'Arquivo obrigatório (CSV ou PDF)' }, { status: 400 })
  }

  const isPDF = arquivo.type === 'application/pdf' || arquivo.name.toLowerCase().endsWith('.pdf')
  const isCSV = arquivo.type === 'text/csv' || arquivo.name.toLowerCase().match(/\.(csv|txt)$/)

  if (!isPDF && !isCSV) {
    return NextResponse.json({ error: 'Formato não suportado. Use CSV ou PDF.' }, { status: 415 })
  }

  // PDF: 20 MB limit (Anthropic handles up to ~32 MB)
  if (isPDF && arquivo.size > 20 * 1024 * 1024) {
    return NextResponse.json({ error: 'PDF muito grande. Máximo: 20 MB.' }, { status: 413 })
  }

  let linhas: LinhaExtrato[]

  try {
    if (isPDF) {
      const buffer = await arquivo.arrayBuffer()
      linhas = await parsearPDF(buffer)
    } else {
      const texto = await arquivo.text()
      linhas = parsearCSV(texto)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao processar arquivo'
    return NextResponse.json({ error: msg }, { status: 422 })
  }

  if (linhas.length === 0) {
    return NextResponse.json({
      error: isPDF
        ? 'Nenhuma transação encontrada no PDF. Certifique-se de que é um extrato bancário legível (não escaneado).'
        : 'Nenhuma linha válida encontrada no CSV. Verifique o formato do arquivo.',
    }, { status: 400 })
  }

  const datas      = linhas.map(l => l.data).sort()
  const dataInicio = datas[0]
  const dataFim    = datas[datas.length - 1]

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

  if (errExtrato || !extrato) {
    return NextResponse.json({ error: 'Erro ao salvar extrato' }, { status: 500 })
  }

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
    return NextResponse.json({ error: 'Erro ao salvar linhas do extrato' }, { status: 500 })
  }

  // Auto-matching: same date + value ± 0.01 + matching type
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

    let conciliadas = 0
    if (linhasInseridas) {
      for (const linha of linhasInseridas) {
        const tipoTx = linha.tipo === 'credito' ? 'receita' : 'despesa'
        const match = transacoes.find(t =>
          t.data === linha.data &&
          Math.abs(Number(t.valor) - Number(linha.valor)) < 0.01 &&
          t.tipo === tipoTx
        )
        if (match) {
          await supabase
            .from('linhas_extrato')
            .update({ status: 'conciliado', transacao_id: match.id })
            .eq('id', linha.id)
          conciliadas++
        }
      }
    }

    await supabase
      .from('extratos')
      .update({ linhas_conciliadas: conciliadas })
      .eq('id', extrato.id)
  }

  revalidatePath('/dashboard/conciliacao')
  return NextResponse.json({ extratoId: extrato.id })
}
