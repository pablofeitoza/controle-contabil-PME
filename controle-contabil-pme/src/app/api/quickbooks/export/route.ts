import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { qbPost, qbGet } from '@/lib/quickbooks/client'

type ExportType = 'clientes' | 'faturas' | 'despesas' | 'transacoes' | 'folha' | 'reembolsos' | 'quilometragem'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function qbDate(d: string) { return d.slice(0, 10) }

function buildCustomer(c: { nome: string; email: string | null; endereco: string | null; cidade: string | null; provincia: string; cep: string | null; telefone: string | null }) {
  return {
    DisplayName: c.nome,
    ...(c.email    ? { PrimaryEmailAddr: { Address: c.email } } : {}),
    ...(c.telefone ? { PrimaryPhone: { FreeFormNumber: c.telefone } } : {}),
    BillAddr: {
      Line1:                  c.endereco ?? '',
      City:                   c.cidade ?? '',
      CountrySubDivisionCode: c.provincia ?? 'QC',
      PostalCode:             c.cep ?? '',
      Country:                'CA',
    },
  }
}

function buildInvoice(f: {
  numero: string; data_emissao: string; data_vencimento: string
  subtotal: number; desconto: number; gst: number; qst: number; total: number
  itens_fatura: { descricao: string; quantidade: number; preco_unitario: number; total: number }[]
}, qbCustomerId: string) {
  const linhas = f.itens_fatura.map((it, i) => ({
    Id:          String(i + 1),
    LineNum:     i + 1,
    Amount:      it.total,
    DetailType:  'SalesItemLineDetail',
    SalesItemLineDetail: {
      Qty:        it.quantidade,
      UnitPrice:  it.preco_unitario,
      ItemRef:    { value: '1', name: 'Services' },
      TaxCodeRef: { value: 'TAX' },
    },
    Description: it.descricao,
  }))

  if (f.desconto > 0) {
    linhas.push({
      Id: String(linhas.length + 1),
      LineNum: linhas.length + 1,
      Amount: -f.desconto,
      DetailType: 'DiscountLineDetail' as never,
      SalesItemLineDetail: {} as never,
      Description: 'Remise / Discount',
    })
  }

  return {
    DocNumber:   f.numero,
    TxnDate:     qbDate(f.data_emissao),
    DueDate:     qbDate(f.data_vencimento),
    CustomerRef: { value: qbCustomerId },
    Line:        linhas,
    TxnTaxDetail: {
      TotalTax: f.gst + f.qst,
    },
    CurrencyRef: { value: 'CAD' },
  }
}

function buildExpense(d: {
  descricao: string; valor: number; data: string
  categorias?: { nome: string } | null
}, bankAccountId: string, expenseAccountId: string) {
  return {
    PaymentType: 'Cash',
    AccountRef:  { value: bankAccountId },
    TxnDate:     qbDate(d.data),
    PrivateNote: d.descricao,
    CurrencyRef: { value: 'CAD' },
    Line: [{
      Amount:      d.valor,
      DetailType:  'AccountBasedExpenseLineDetail',
      Description: d.descricao,
      AccountBasedExpenseLineDetail: {
        AccountRef: { value: expenseAccountId, name: d.categorias?.nome ?? 'Other Expenses' },
      },
    }],
  }
}

async function getVehicleAccountId(userId: string): Promise<string> {
  try {
    const q = encodeURIComponent("SELECT * FROM Account WHERE FullyQualifiedName LIKE '%Vehicle%' OR FullyQualifiedName LIKE '%Automobile%' OR FullyQualifiedName LIKE '%Kilom%' MAXRESULTS 1")
    const res = await qbGet(userId, `/query?query=${q}`)
    const id = res?.QueryResponse?.Account?.[0]?.Id
    if (id) return id
  } catch { /* fallback to expense account */ }
  return getDefaultExpenseAccountId(userId)
}

function buildMileageExpense(d: {
  descricao: string; km: number; taxa_km: number; valor: number; data: string
}, bankAccountId: string, vehicleAccountId: string) {
  const km = Number(d.km ?? 0)
  const taxa = Number(d.taxa_km ?? 0.72)
  const valor = Number(d.valor ?? 0)
  const desc = `${d.descricao} — ${km.toFixed(1)} km × $${taxa.toFixed(4)}/km = $${valor.toFixed(2)} (CRA rate)`

  return {
    PaymentType: 'Cash',
    AccountRef:  { value: bankAccountId },
    TxnDate:     qbDate(d.data),
    PrivateNote: desc,
    CurrencyRef: { value: 'CAD' },
    Line: [{
      Amount:      valor,
      DetailType:  'AccountBasedExpenseLineDetail',
      Description: desc,
      AccountBasedExpenseLineDetail: {
        AccountRef: { value: vehicleAccountId, name: 'Automobile / Motor Vehicle' },
      },
    }],
  }
}

function buildJournalEntry(label: string, date: string, debit: number, creditAccountName: string) {
  return {
    TxnDate:     qbDate(date),
    PrivateNote: label,
    CurrencyRef: { value: 'CAD' },
    Line: [
      {
        JournalEntryLineDetail: { PostingType: 'Debit',  AccountRef: { name: 'Payroll Expenses', value: '1' } },
        DetailType: 'JournalEntryLineDetail',
        Amount: debit,
        Description: label,
      },
      {
        JournalEntryLineDetail: { PostingType: 'Credit', AccountRef: { name: creditAccountName, value: '2' } },
        DetailType: 'JournalEntryLineDetail',
        Amount: debit,
        Description: label,
      },
    ],
  }
}

// ─── Account lookup ───────────────────────────────────────────────────────────

let cachedBankAccountId: string | null = null
let cachedExpenseAccountId: string | null = null

async function getDefaultBankAccountId(userId: string): Promise<string> {
  if (cachedBankAccountId) return cachedBankAccountId
  try {
    const q = encodeURIComponent("SELECT * FROM Account WHERE AccountType = 'Bank' MAXRESULTS 1")
    const res = await qbGet(userId, `/query?query=${q}`)
    const id = res?.QueryResponse?.Account?.[0]?.Id
    if (id) { cachedBankAccountId = id; return id }
  } catch { /* fallback */ }
  return '1'
}

async function getDefaultExpenseAccountId(userId: string): Promise<string> {
  if (cachedExpenseAccountId) return cachedExpenseAccountId
  try {
    const q = encodeURIComponent("SELECT * FROM Account WHERE AccountType = 'Expense' MAXRESULTS 1")
    const res = await qbGet(userId, `/query?query=${q}`)
    const id = res?.QueryResponse?.Account?.[0]?.Id
    if (id) { cachedExpenseAccountId = id; return id }
  } catch { /* fallback */ }
  return '7'
}

// ─── Upsert helpers ───────────────────────────────────────────────────────────

type CustomerInput = Parameters<typeof buildCustomer>[0]

async function findOrCreateCustomer(userId: string, cliente: CustomerInput): Promise<string> {
  try {
    const res = await qbPost(userId, '/customer', buildCustomer(cliente))
    return res.Customer?.Id ?? '1'
  } catch (e) {
    const msg = (e as Error).message
    if (!msg.includes('Duplicate Name Exists')) throw e
    // Customer already exists — find it by DisplayName
    const name = cliente.nome.replace(/'/g, "\\'")
    const q = encodeURIComponent(`SELECT * FROM Customer WHERE DisplayName = '${name}' MAXRESULTS 1`)
    const found = await qbGet(userId, `/query?query=${q}`)
    const id = found?.QueryResponse?.Customer?.[0]?.Id
    if (!id) throw new Error(`Cliente "${cliente.nome}" duplicado mas não encontrado no QB`)
    return id
  }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { tipo, ano }: { tipo: ExportType; ano?: number } = await req.json()
  const anoFiltro = ano ?? new Date().getFullYear()
  const dataInicio = `${anoFiltro}-01-01`
  const dataFim    = `${anoFiltro}-12-31`

  const resultados: { ok: number; erros: string[] } = { ok: 0, erros: [] }

  try {
    // ── Clientes ────────────────────────────────────────────────────────────
    if (tipo === 'clientes') {
      const { data: clientes } = await supabase
        .from('clientes').select('*').eq('user_id', user.id)

      for (const c of clientes ?? []) {
        try {
          await findOrCreateCustomer(user.id, c)
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Cliente ${c.nome}: ${(e as Error).message}`)
        }
      }
    }

    // ── Faturas ─────────────────────────────────────────────────────────────
    else if (tipo === 'faturas') {
      const { data: faturas } = await supabase
        .from('faturas')
        .select('*, clientes(*), itens_fatura(*)')
        .eq('user_id', user.id)
        .in('status', ['enviada', 'paga'])   // exclui rascunhos — não relevantes fiscalmente
        .gte('data_emissao', dataInicio)
        .lte('data_emissao', dataFim)

      for (const f of faturas ?? []) {
        try {
          // Create/get customer in QB first
          const cliente = f.clientes as { nome: string; email: string | null; endereco: string | null; cidade: string | null; provincia: string; cep: string | null; telefone: string | null } | null
          let qbCustomerId = '1'
          if (cliente) {
            qbCustomerId = await findOrCreateCustomer(user.id, cliente)
          }
          await qbPost(user.id, '/invoice', buildInvoice(f, qbCustomerId))
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Fatura ${f.numero}: ${(e as Error).message}`)
        }
      }
    }

    // ── Despesas ────────────────────────────────────────────────────────────
    else if (tipo === 'despesas') {
      const { data: despesas } = await supabase
        .from('despesas')
        .select('*, categorias(nome)')
        .eq('user_id', user.id)
        .gte('data', dataInicio)
        .lte('data', dataFim)

      const [bankId, expenseId] = await Promise.all([
        getDefaultBankAccountId(user.id),
        getDefaultExpenseAccountId(user.id),
      ])
      for (const d of despesas ?? []) {
        try {
          await qbPost(user.id, '/purchase', buildExpense(d, bankId, expenseId))
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Despesa ${d.descricao}: ${(e as Error).message}`)
        }
      }
    }

    // ── Transações (receitas e despesas do livro caixa) ────────────────────
    else if (tipo === 'transacoes') {
      const { data: transacoes } = await supabase
        .from('transacoes')
        .select('*, categorias(nome)')
        .eq('user_id', user.id)
        .eq('status', 'efetivado')
        .gte('data', dataInicio)
        .lte('data', dataFim)

      for (const t of transacoes ?? []) {
        try {
          if (t.tipo === 'receita') {
            await qbPost(user.id, '/journalentry', buildJournalEntry(
              t.descricao, t.data, t.valor, 'Sales Revenue'
            ))
          } else {
            // Despesas do livro caixa — exporta como Purchase/Cash
            const [bankId, expenseId] = await Promise.all([
              getDefaultBankAccountId(user.id),
              getDefaultExpenseAccountId(user.id),
            ])
            await qbPost(user.id, '/purchase', buildExpense(
              { descricao: t.descricao, valor: t.valor, data: t.data, categorias: t.categorias as { nome: string } | null },
              bankId, expenseId,
            ))
          }
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Transação ${t.descricao}: ${(e as Error).message}`)
        }
      }
    }

    // ── Folha de pagamento (T4/RL-1 detalhado) ─────────────────────────────
    else if (tipo === 'folha') {
      const { data: pagamentos } = await supabase
        .from('pagamentos')
        .select('*, funcionarios(nome)')
        .eq('user_id', user.id)
        .gte('periodo', dataInicio.slice(0, 7))
        .lte('periodo', dataFim.slice(0, 7))

      for (const p of pagamentos ?? []) {
        const fn = (p.funcionarios as { nome: string } | null)?.nome ?? 'Employé'
        const date = p.data_pagamento ?? p.periodo + '-01'
        const label = `Paie — ${fn} — ${p.periodo}`

        const bruto       = Number(p.salario_bruto ?? 0)
        const qpp         = Number(p.qpp ?? 0)
        const ei          = Number(p.ei ?? 0)
        const qpip        = Number(p.qpip ?? 0)
        const fss         = Number(p.fss ?? 0)
        const outros      = Number(p.outros_beneficios ?? 0)
        // Part patronale EI = 1.4× la part employé (taux fédéral Canada)
        const eiPatronal  = parseFloat((ei * 1.4).toFixed(2))
        const net         = parseFloat((bruto - qpp - ei - qpip).toFixed(2))

        // Journal entry multi-lignes pour T4/RL-1
        const lines: object[] = []
        let lineId = 1

        function addLine(debit: boolean, amount: number, accountName: string, note: string) {
          if (amount <= 0) return
          lines.push({
            JournalEntryLineDetail: {
              PostingType: debit ? 'Debit' : 'Credit',
              AccountRef: { name: accountName, value: String(lineId) },
            },
            DetailType: 'JournalEntryLineDetail',
            Amount: amount,
            Description: `${label} — ${note}`,
          })
          lineId++
        }

        // Débits (charges de l'employeur)
        addLine(true, bruto,      'Salaires bruts / Gross Wages',           'Salaire brut — Box 14 T4')
        addLine(true, qpp,        'Charges QPP patronales',                 'QPP employeur — Box 26 T4 / Case A RL-1')
        addLine(true, eiPatronal, 'Charges AE/EI patronales',               'AE employeur (1.4×) — Box 18 T4')
        addLine(true, qpip,       'Charges RQAP/QPIP patronales',           'RQAP employeur — Case L RL-1')
        addLine(true, fss,        'Cotisation FSS (Revenu Québec)',          'FSS — Fonds services santé')
        addLine(true, outros,     'Autres avantages imposables',            'Autres bénéfices — Box 40 T4')

        // Crédits (obligations à payer)
        addLine(false, net,          'Salaires nets à payer',               'Salaire net versé à l\'employé')
        addLine(false, qpp * 2,      'QPP à remettre (CRA/Revenu Qc)',      'QPP total employé + employeur')
        addLine(false, ei + eiPatronal, 'AE/EI à remettre (CRA)',           'AE total employé + employeur')
        addLine(false, qpip * 2,     'RQAP à remettre (Revenu Québec)',     'RQAP total employé + employeur')
        addLine(false, fss,          'FSS à remettre (Revenu Québec)',      'Fonds services santé')
        if (outros > 0) addLine(false, outros, 'Autres avantages à payer', 'Autres bénéfices')

        try {
          await qbPost(user.id, '/journalentry', {
            TxnDate:     qbDate(date),
            PrivateNote: label,
            CurrencyRef: { value: 'CAD' },
            Line: lines,
          })
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Paie ${fn}: ${(e as Error).message}`)
        }
      }
    }

    // ── Reembolsos de despesas (employés) ───────────────────────────────────
    else if (tipo === 'reembolsos') {
      const { data: reembolsos } = await supabase
        .from('reembolsos')
        .select('*, funcionarios(nome)')
        .eq('user_id', user.id)
        .in('status', ['pago', 'aprovado'])
        .gte('data', dataInicio)
        .lte('data', dataFim)

      const [bankId, expenseId] = await Promise.all([
        getDefaultBankAccountId(user.id),
        getDefaultExpenseAccountId(user.id),
      ])

      for (const r of reembolsos ?? []) {
        const fn = (r.funcionarios as { nome: string } | null)?.nome ?? 'Employé'
        try {
          await qbPost(user.id, '/purchase', buildExpense(
            { descricao: `Remboursement — ${fn} — ${r.descricao}`, valor: r.valor, data: r.data },
            bankId, expenseId,
          ))
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Remboursement ${fn}: ${(e as Error).message}`)
        }
      }
    }

    // ── Quilometragem profissional (T2125 / Motor Vehicle) ─────────────────
    else if (tipo === 'quilometragem') {
      const { data: despesas } = await supabase
        .from('despesas')
        .select('descricao, valor, data, km, taxa_km')
        .eq('user_id', user.id)
        .eq('tipo', 'quilometragem')
        .eq('status', 'pago')
        .gte('data', dataInicio)
        .lte('data', dataFim)
        .order('data', { ascending: true })

      if (!despesas?.length) {
        return NextResponse.json({ ok: 0, erros: [], resumo: null })
      }

      const [bankId, vehicleId] = await Promise.all([
        getDefaultBankAccountId(user.id),
        getVehicleAccountId(user.id),
      ])

      let totalKm = 0
      let totalValor = 0

      for (const d of despesas) {
        const km    = Number(d.km ?? 0)
        const taxa  = Number(d.taxa_km ?? 0.72)
        const valor = Number(d.valor ?? 0)
        totalKm    += km
        totalValor += valor
        try {
          await qbPost(user.id, '/purchase', buildMileageExpense(
            { descricao: d.descricao, km, taxa_km: taxa, valor, data: d.data },
            bankId, vehicleId,
          ))
          resultados.ok++
        } catch (e) {
          resultados.erros.push(`Km ${d.data} (${km}km): ${(e as Error).message}`)
        }
      }

      return NextResponse.json({
        ...resultados,
        resumo: {
          entradas: despesas.length,
          totalKm: parseFloat(totalKm.toFixed(1)),
          totalValor: parseFloat(totalValor.toFixed(2)),
          periodo: `${dataInicio} — ${dataFim}`,
        },
      })
    }

  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }

  return NextResponse.json(resultados)
}
