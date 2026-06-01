'use server'

import { createClient } from '@/lib/supabase-server'
import { faturaSchema, faturaIdSchema, faturaStatusSchema, itemFaturaSchema } from '@/lib/validations'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export type FaturaState = { error?: string } | null

const GST = 0.05
const QST = 0.09975

function calcularImpostos(subtotal: number, desconto: number) {
  const base = Math.max(0, subtotal - desconto)
  const gst = Math.round(base * GST * 100) / 100
  const qst = Math.round(base * QST * 100) / 100
  const total = Math.round((base + gst + qst) * 100) / 100
  return { gst, qst, total }
}

async function gerarNumeroFatura(userId: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const ano = new Date().getFullYear()
  const { count } = await supabase
    .from('faturas')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
  const seq = String((count ?? 0) + 1).padStart(3, '0')
  return `FAT-${ano}-${seq}`
}

function calcularProximaGeracao(dataVencimento: string, frequencia: string): string {
  const d = new Date(dataVencimento + 'T00:00:00')
  if (frequencia === 'mensal')    d.setMonth(d.getMonth() + 1)
  if (frequencia === 'trimestral') d.setMonth(d.getMonth() + 3)
  if (frequencia === 'anual')     d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().split('T')[0]
}

export async function criarFatura(prevState: FaturaState, formData: FormData): Promise<FaturaState> {
  const recorrente = formData.get('recorrente') === 'true'
  const frequencia = recorrente ? (formData.get('frequencia') as string | null) : null

  const parsed = faturaSchema.safeParse({
    cliente_id: formData.get('cliente_id'),
    data_emissao: formData.get('data_emissao'),
    data_vencimento: formData.get('data_vencimento'),
    desconto: formData.get('desconto') || 0,
    notas: formData.get('notas') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  // Parsear itens do FormData (formato: item_descricao_0, item_quantidade_0, item_preco_0, ...)
  const itens = []
  let i = 0
  while (formData.get(`item_descricao_${i}`) !== null) {
    const itemParsed = itemFaturaSchema.safeParse({
      descricao: formData.get(`item_descricao_${i}`),
      quantidade: formData.get(`item_quantidade_${i}`),
      preco_unitario: formData.get(`item_preco_${i}`),
    })
    if (!itemParsed.success) return { error: `Item ${i + 1}: ${itemParsed.error.issues[0].message}` }
    itens.push(itemParsed.data)
    i++
  }

  if (itens.length === 0) return { error: 'Adicione ao menos um item à fatura.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const subtotal = Math.round(itens.reduce((acc, it) => acc + it.quantidade * it.preco_unitario, 0) * 100) / 100
  const { gst, qst, total } = calcularImpostos(subtotal, parsed.data.desconto)
  const numero = await gerarNumeroFatura(user.id, supabase)

  const proxima_geracao = recorrente && frequencia
    ? calcularProximaGeracao(parsed.data.data_vencimento, frequencia)
    : null

  const { data: fatura, error: faturaError } = await supabase
    .from('faturas')
    .insert({
      user_id: user.id,
      ...parsed.data,
      numero,
      subtotal,
      gst,
      qst,
      total,
      recorrente,
      frequencia,
      proxima_geracao,
    })
    .select('id')
    .single()

  if (faturaError) return { error: faturaError.message }

  const itensParaInserir = itens.map(it => ({
    fatura_id: fatura.id,
    descricao: it.descricao,
    quantidade: it.quantidade,
    preco_unitario: it.preco_unitario,
    total: Math.round(it.quantidade * it.preco_unitario * 100) / 100,
  }))

  const { error: itensError } = await supabase.from('itens_fatura').insert(itensParaInserir)
  if (itensError) return { error: itensError.message }

  revalidatePath('/dashboard/faturas')
  redirect(`/dashboard/faturas/${fatura.id}`)
}

export async function atualizarFatura(prevState: FaturaState, formData: FormData): Promise<FaturaState> {
  const idParsed = faturaIdSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'ID inválido' }

  const recorrente = formData.get('recorrente') === 'true'
  const frequencia = recorrente ? (formData.get('frequencia') as string | null) : null

  const parsed = faturaSchema.safeParse({
    cliente_id: formData.get('cliente_id'),
    data_emissao: formData.get('data_emissao'),
    data_vencimento: formData.get('data_vencimento'),
    desconto: formData.get('desconto') || 0,
    notas: formData.get('notas') || null,
  })

  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const itens = []
  let i = 0
  while (formData.get(`item_descricao_${i}`) !== null) {
    const itemParsed = itemFaturaSchema.safeParse({
      descricao: formData.get(`item_descricao_${i}`),
      quantidade: formData.get(`item_quantidade_${i}`),
      preco_unitario: formData.get(`item_preco_${i}`),
    })
    if (!itemParsed.success) return { error: `Item ${i + 1}: ${itemParsed.error.issues[0].message}` }
    itens.push(itemParsed.data)
    i++
  }

  if (itens.length === 0) return { error: 'Adicione ao menos um item à fatura.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const subtotal = Math.round(itens.reduce((acc, it) => acc + it.quantidade * it.preco_unitario, 0) * 100) / 100
  const { gst, qst, total } = calcularImpostos(subtotal, parsed.data.desconto)

  const proxima_geracao = recorrente && frequencia
    ? calcularProximaGeracao(parsed.data.data_vencimento, frequencia)
    : null

  const { error: faturaError } = await supabase
    .from('faturas')
    .update({ ...parsed.data, subtotal, gst, qst, total, recorrente, frequencia, proxima_geracao })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (faturaError) return { error: faturaError.message }

  // Substituir itens: deletar os antigos e inserir os novos
  await supabase.from('itens_fatura').delete().eq('fatura_id', idParsed.data)

  const itensParaInserir = itens.map(it => ({
    fatura_id: idParsed.data,
    descricao: it.descricao,
    quantidade: it.quantidade,
    preco_unitario: it.preco_unitario,
    total: Math.round(it.quantidade * it.preco_unitario * 100) / 100,
  }))

  const { error: itensError } = await supabase.from('itens_fatura').insert(itensParaInserir)
  if (itensError) return { error: itensError.message }

  revalidatePath('/dashboard/faturas')
  revalidatePath(`/dashboard/faturas/${idParsed.data}`)
  redirect(`/dashboard/faturas/${idParsed.data}`)
}

export async function atualizarStatusFatura(id: string, status: string): Promise<{ error?: string }> {
  const idParsed = faturaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const statusParsed = faturaStatusSchema.safeParse(status)
  if (!statusParsed.success) return { error: 'Status inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const extra: Record<string, string | null> = {}
  if (statusParsed.data === 'paga') extra.paga_em = new Date().toISOString()
  if (statusParsed.data === 'enviada') extra.enviada_em = new Date().toISOString()

  const { data: fatura, error } = await supabase
    .from('faturas')
    .update({ status: statusParsed.data, ...extra })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)
    .select('total, numero, clientes(nome)')
    .single()

  if (error) return { error: error.message }

  // Ao marcar como paga, cria transação de receita automaticamente
  if (statusParsed.data === 'paga' && fatura) {
    const { data: conta } = await supabase
      .from('contas')
      .select('id')
      .eq('user_id', user.id)
      .order('created_at')
      .limit(1)
      .single()

    const { data: catReceita } = await supabase
      .from('categorias')
      .select('id')
      .eq('user_id', user.id)
      .eq('tipo', 'receita')
      .order('created_at')
      .limit(1)
      .single()

    const clienteNome = (fatura.clientes as unknown as { nome: string } | null)?.nome ?? ''
    await supabase.from('transacoes').insert({
      user_id:      user.id,
      descricao:    `Paiement facture ${fatura.numero}${clienteNome ? ` — ${clienteNome}` : ''}`,
      valor:        fatura.total,
      tipo:         'receita',
      data:         new Date().toISOString().split('T')[0],
      status:       'efetivado',
      conta_id:     conta?.id ?? null,
      categoria_id: catReceita?.id ?? null,
      observacao:   `Généré automatiquement`,
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/transacoes')
  }

  revalidatePath('/dashboard/faturas')
  revalidatePath(`/dashboard/faturas/${idParsed.data}`)
  return {}
}

export async function deletarFatura(id: string): Promise<{ error?: string }> {
  const idParsed = faturaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { error } = await supabase
    .from('faturas')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/dashboard/faturas')
  return {}
}

export async function enviarFaturaPorEmail(id: string): Promise<{ error?: string }> {
  const idParsed = faturaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: fatura } = await supabase
    .from('faturas')
    .select('*, clientes(nome, email), itens_fatura(*)')
    .eq('id', idParsed.data)
    .eq('user_id', user.id)
    .single()

  if (!fatura) return { error: 'Fatura não encontrada.' }
  if (!fatura.clientes?.email) return { error: 'O cliente não possui e-mail cadastrado.' }

  const resendKey = process.env.RESEND_API_KEY
  if (!resendKey) return { error: 'RESEND_API_KEY não configurada.' }

  const fmt = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  const itensHtml = fatura.itens_fatura
    .map((it: { descricao: string; quantidade: number; preco_unitario: number; total: number }) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb">${it.descricao}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right">${it.quantidade}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(it.preco_unitario)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right">${fmt(it.total)}</td>
      </tr>`)
    .join('')

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#111">
      <h2 style="color:#4f46e5">Facture ${fatura.numero}</h2>
      <p>Bonjour ${fatura.clientes.nome},</p>
      <p>Veuillez trouver ci-joint votre facture <strong>${fatura.numero}</strong> d'un montant de <strong>${fmt(fatura.total)}</strong>, due le ${new Date(fatura.data_vencimento).toLocaleDateString('fr-CA')}.</p>
      <table style="width:100%;border-collapse:collapse;margin:24px 0">
        <thead>
          <tr style="background:#f9fafb">
            <th style="padding:8px 12px;text-align:left;font-size:12px;color:#6b7280">Description</th>
            <th style="padding:8px 12px;text-align:right;font-size:12px;color:#6b7280">Qté</th>
            <th style="padding:8px 12px;text-align:right;font-size:12px;color:#6b7280">Prix unit.</th>
            <th style="padding:8px 12px;text-align:right;font-size:12px;color:#6b7280">Total</th>
          </tr>
        </thead>
        <tbody>${itensHtml}</tbody>
      </table>
      <table style="margin-left:auto;width:220px">
        <tr><td style="padding:4px 0;color:#6b7280">Sous-total</td><td style="text-align:right">${fmt(fatura.subtotal)}</td></tr>
        ${fatura.desconto > 0 ? `<tr><td style="padding:4px 0;color:#6b7280">Remise</td><td style="text-align:right">-${fmt(fatura.desconto)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#6b7280">TPS (5%)</td><td style="text-align:right">${fmt(fatura.gst)}</td></tr>
        <tr><td style="padding:4px 0;color:#6b7280">TVQ (9,975%)</td><td style="text-align:right">${fmt(fatura.qst)}</td></tr>
        <tr style="font-weight:bold;font-size:16px"><td style="padding:8px 0">Total</td><td style="text-align:right">${fmt(fatura.total)}</td></tr>
      </table>
      ${fatura.notas ? `<p style="margin-top:24px;color:#6b7280;font-size:14px"><em>${fatura.notas}</em></p>` : ''}
      <p style="margin-top:32px;font-size:12px;color:#9ca3af">Généré par <a href="${appUrl}" style="color:#4f46e5">FinControl PME</a></p>
    </div>`

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'FinControl PME <facturation@resend.dev>',
      to: fatura.clientes.email,
      subject: `Facture ${fatura.numero} — ${fmt(fatura.total)}`,
      html,
    }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    return { error: (body as { message?: string }).message ?? 'Erro ao enviar e-mail.' }
  }

  await atualizarStatusFatura(id, 'enviada')
  return {}
}

export async function registrarPagamentoParcial(id: string, valor: number): Promise<{ error?: string }> {
  const idParsed = faturaIdSchema.safeParse(id)
  if (!idParsed.success) return { error: 'ID inválido' }
  if (valor <= 0) return { error: 'Valor deve ser positivo.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const { data: fatura } = await supabase
    .from('faturas')
    .select('total, valor_pago, numero, clientes(nome)')
    .eq('id', idParsed.data)
    .eq('user_id', user.id)
    .single()

  if (!fatura) return { error: 'Fatura não encontrada.' }

  const novoValorPago = Math.round((Number(fatura.valor_pago ?? 0) + valor) * 100) / 100
  const totalFatura = Number(fatura.total)

  if (novoValorPago > totalFatura) return { error: `O pagamento excede o saldo restante de ${(totalFatura - Number(fatura.valor_pago ?? 0)).toFixed(2)}.` }

  const totalmente_paga = novoValorPago >= totalFatura

  const { error } = await supabase
    .from('faturas')
    .update({
      valor_pago: novoValorPago,
      ...(totalmente_paga ? { status: 'paga', paga_em: new Date().toISOString() } : {}),
    })
    .eq('id', idParsed.data)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  // Registra transação de receita para o valor parcial recebido
  const { data: conta } = await supabase.from('contas').select('id').eq('user_id', user.id).order('created_at').limit(1).single()
  const { data: catReceita } = await supabase.from('categorias').select('id').eq('user_id', user.id).eq('tipo', 'receita').order('created_at').limit(1).single()
  const clienteNome = (fatura.clientes as unknown as { nome: string } | null)?.nome ?? ''

  await supabase.from('transacoes').insert({
    user_id:      user.id,
    descricao:    `Paiement partiel facture ${fatura.numero}${clienteNome ? ` — ${clienteNome}` : ''}`,
    valor,
    tipo:         'receita',
    data:         new Date().toISOString().split('T')[0],
    status:       'efetivado',
    conta_id:     conta?.id ?? null,
    categoria_id: catReceita?.id ?? null,
    observacao:   'Paiement partiel',
  })

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/faturas')
  revalidatePath(`/dashboard/faturas/${idParsed.data}`)
  revalidatePath('/dashboard/transacoes')
  return {}
}

export async function criarFaturasRecorrentes(): Promise<{ geradas: number; erros: string[] }> {
  const { createAdminClient } = await import('@/lib/supabase-admin')
  const supabase = createAdminClient()
  const hoje = new Date().toISOString().split('T')[0]

  const { data: faturas } = await supabase
    .from('faturas')
    .select('*, itens_fatura(*)')
    .eq('recorrente', true)
    .neq('status', 'rascunho')
    .lte('proxima_geracao', hoje)

  if (!faturas?.length) return { geradas: 0, erros: [] }

  let geradas = 0
  const erros: string[] = []

  for (const fat of faturas) {
    try {
      const dataEmissao = hoje
      const diff = new Date(fat.data_vencimento).getTime() - new Date(fat.data_emissao).getTime()
      const dias = Math.round(diff / 86400000)
      const dataVenc = new Date(hoje)
      dataVenc.setDate(dataVenc.getDate() + dias)
      const data_vencimento = dataVenc.toISOString().split('T')[0]

      const { count } = await supabase.from('faturas').select('*', { count: 'exact', head: true }).eq('user_id', fat.user_id)
      const seq = String((count ?? 0) + 1).padStart(3, '0')
      const numero = `FAT-${new Date().getFullYear()}-${seq}`

      const { data: nova, error: err } = await supabase
        .from('faturas')
        .insert({
          user_id: fat.user_id,
          cliente_id: fat.cliente_id,
          numero,
          status: 'rascunho',
          data_emissao: dataEmissao,
          data_vencimento,
          subtotal: fat.subtotal,
          desconto: fat.desconto,
          gst: fat.gst,
          qst: fat.qst,
          total: fat.total,
          notas: fat.notas,
          recorrente: true,
          frequencia: fat.frequencia,
          proxima_geracao: calcularProximaGeracao(data_vencimento, fat.frequencia),
        })
        .select('id')
        .single()

      if (err || !nova) { erros.push(`Fatura ${fat.numero}: ${err?.message}`); continue }

      if (fat.itens_fatura?.length) {
        await supabase.from('itens_fatura').insert(
          fat.itens_fatura.map((it: { descricao: string; quantidade: number; preco_unitario: number; total: number }) => ({
            fatura_id: nova.id,
            descricao: it.descricao,
            quantidade: it.quantidade,
            preco_unitario: it.preco_unitario,
            total: it.total,
          }))
        )
      }

      // Atualiza proxima_geracao da fatura original
      await supabase
        .from('faturas')
        .update({ proxima_geracao: calcularProximaGeracao(fat.data_vencimento, fat.frequencia) })
        .eq('id', fat.id)

      geradas++
    } catch (e) {
      erros.push(`Fatura ${fat.numero}: ${String(e)}`)
    }
  }

  return { geradas, erros }
}
