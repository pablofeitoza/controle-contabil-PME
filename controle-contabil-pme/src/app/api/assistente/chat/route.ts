import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import Anthropic from '@anthropic-ai/sdk'
import { Resend } from 'resend'
import { revalidatePath } from 'next/cache'

const resend = new Resend(process.env.RESEND_API_KEY)

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const fmt = (v: number) => `$${v.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// Taxas patronais Quebec 2024
const QPP_EMP  = 0.064
const EI_EMP   = 0.01834
const QPIP_EMP = 0.00692
const FSS_EMP  = 0.0426

function inicioMes(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

// ─── Tools disponíveis para o assistente ───────────────────────────────────

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'criar_evento',
    description: 'Cria um evento ou lembrete no calendário. Use para reuniões, compromissos, lembretes de prazo fiscal ou qualquer data importante.',
    input_schema: {
      type: 'object' as const,
      properties: {
        titulo: { type: 'string', description: 'Título do evento' },
        data: { type: 'string', description: 'Data no formato YYYY-MM-DD. Converta "amanhã", "sexta", etc. usando a data atual do contexto.' },
        hora: { type: 'string', description: 'Hora no formato HH:MM, ou null se não especificada' },
        descricao: { type: 'string', description: 'Descrição opcional do evento' },
        tipo: { type: 'string', enum: ['manual', 'reuniao', 'fiscal'] },
      },
      required: ['titulo', 'data'],
    },
  },
  {
    name: 'criar_transacao',
    description: 'Cria uma transação financeira manual (receita ou despesa) no livro-caixa.',
    input_schema: {
      type: 'object' as const,
      properties: {
        descricao: { type: 'string' },
        valor: { type: 'number', description: 'Valor positivo' },
        tipo: { type: 'string', enum: ['receita', 'despesa'] },
        data: { type: 'string', description: 'YYYY-MM-DD. Padrão: hoje' },
        status: { type: 'string', enum: ['efetivado', 'pendente'] },
        categoria_nome: { type: 'string', description: 'Nome aproximado da categoria (ex: Vendas, Aluguel, Fornecedores)' },
      },
      required: ['descricao', 'valor', 'tipo'],
    },
  },
  {
    name: 'criar_despesa',
    description: 'Cria uma despesa operacional. Para quilometragem (viagens de trabalho, visitas a clientes): use tipo_despesa="quilometragem" com km e taxa_km em vez de valor — o valor será calculado automaticamente (km × taxa_km). Para outras despesas: use valor diretamente.',
    input_schema: {
      type: 'object' as const,
      properties: {
        descricao: { type: 'string' },
        valor: { type: 'number', description: 'Valor em dólares — NÃO usar para quilometragem; use km + taxa_km' },
        tipo_despesa: { type: 'string', enum: ['fixa', 'variavel', 'quilometragem'], description: 'Use quilometragem quando o usuário mencionar km, distância ou visita a cliente' },
        km: { type: 'number', description: 'Quilômetros percorridos — OBRIGATÓRIO quando tipo_despesa=quilometragem, em vez de valor' },
        taxa_km: { type: 'number', description: 'Taxa por km em dólares (padrão CRA: 0.72). Usar junto com km' },
        data: { type: 'string', description: 'YYYY-MM-DD. Padrão: hoje' },
        status: { type: 'string', enum: ['pago', 'pendente'] },
        categoria_nome: { type: 'string' },
      },
      required: ['descricao'],
    },
  },
  {
    name: 'criar_fatura',
    description: 'Cria uma fatura (rascunho) para um cliente. Busca o cliente pelo nome; cria um cliente mínimo se não encontrar.',
    input_schema: {
      type: 'object' as const,
      properties: {
        cliente_nome: { type: 'string', description: 'Nome do cliente' },
        descricao_item: { type: 'string', description: 'Descrição do produto ou serviço' },
        valor_unitario: { type: 'number' },
        quantidade: { type: 'number', description: 'Padrão: 1' },
        aplicar_gst: { type: 'boolean', description: 'Aplicar GST 5%? Padrão: true' },
        aplicar_qst: { type: 'boolean', description: 'Aplicar QST 9.975%? Padrão: true' },
        data_vencimento: { type: 'string', description: 'YYYY-MM-DD. Padrão: hoje + 30 dias' },
      },
      required: ['cliente_nome', 'descricao_item', 'valor_unitario'],
    },
  },
  {
    name: 'criar_pagamento_folha',
    description: 'Cria um pagamento de salário na folha de pagamento para um funcionário cadastrado. Use SEMPRE este outil quando o utilisateur demander de payer un employé, enregistrer un salaire, ou créer un bulletin de paie. Ne jamais utiliser criar_transacao pour les salaires.',
    input_schema: {
      type: 'object' as const,
      properties: {
        funcionario_nome: { type: 'string', description: 'Nome do funcionário (busca parcial, case-insensitive)' },
        salario_bruto: { type: 'number', description: 'Salário bruto em dólares' },
        periodo: { type: 'string', description: 'Período no formato YYYY-MM. Padrão: mês atual' },
        status: { type: 'string', enum: ['pago', 'pendente'], description: 'Padrão: pago' },
        imposto_federal: { type: 'number', description: 'Imposto federal retido na fonte (opcional, padrão 0)' },
        imposto_provincial: { type: 'number', description: 'Imposto provincial retido na fonte (opcional, padrão 0)' },
        observacao: { type: 'string', description: 'Observação opcional' },
      },
      required: ['funcionario_nome', 'salario_bruto'],
    },
  },
  {
    name: 'criar_tarefa',
    description: 'Cria uma tarefa no quadro Kanban.',
    input_schema: {
      type: 'object' as const,
      properties: {
        titulo: { type: 'string' },
        descricao: { type: 'string' },
        prioridade: { type: 'string', enum: ['baixa', 'media', 'alta'] },
        data_vencimento: { type: 'string', description: 'YYYY-MM-DD ou null' },
      },
      required: ['titulo'],
    },
  },
  {
    name: 'deletar_tarefa',
    description: 'Deleta tarefas do quadro Kanban. Use todas=true para deletar todas as tarefas do usuário, ou passe titulo (busca parcial) ou id.',
    input_schema: {
      type: 'object' as const,
      properties: {
        titulo: { type: 'string', description: 'Parte do título da tarefa a deletar (busca parcial, case-insensitive)' },
        id: { type: 'string', description: 'UUID exato da tarefa — use quando souber o ID' },
        todas: { type: 'boolean', description: 'Se true, deleta TODAS as tarefas do usuário' },
      },
    },
  },
  {
    name: 'consultar_lancamentos',
    description: 'Consulta transações, despesas ou faturas com filtros de data, status ou categoria. Use quando precisar de dados fora do mês atual ou com filtros específicos que o contexto não cobre.',
    input_schema: {
      type: 'object' as const,
      properties: {
        tipo: {
          type: 'string',
          enum: ['transacoes', 'despesas', 'faturas', 'pagamentos'],
          description: 'Tipo de dado a consultar',
        },
        data_inicio: { type: 'string', description: 'YYYY-MM-DD — início do período' },
        data_fim: { type: 'string', description: 'YYYY-MM-DD — fim do período' },
        status: { type: 'string', description: 'Ex: efetivado, pendente, pago, enviada, vencida, rascunho' },
        limite: { type: 'number', description: 'Máximo de registros (padrão 30, máximo 100)' },
      },
      required: ['tipo'],
    },
  },
  {
    name: 'calcular_impostos',
    description: 'Calcula GST/QST a pagar com base nas transações de receita de um período. Útil para preparar a remessa ao Revenu Québec.',
    input_schema: {
      type: 'object' as const,
      properties: {
        data_inicio: { type: 'string', description: 'YYYY-MM-DD' },
        data_fim: { type: 'string', description: 'YYYY-MM-DD' },
      },
      required: ['data_inicio', 'data_fim'],
    },
  },
  {
    name: 'enviar_email',
    description: 'Envia um e-mail para qualquer pessoa. Use para notificar clientes, enviar documentos, cobranças, lembretes ou qualquer mensagem solicitada pelo usuário.',
    input_schema: {
      type: 'object' as const,
      properties: {
        para: { type: 'string', description: 'Endereço de e-mail do destinatário' },
        assunto: { type: 'string', description: 'Assunto do e-mail' },
        mensagem: { type: 'string', description: 'Corpo do e-mail em texto simples. Pode usar quebras de linha.' },
      },
      required: ['para', 'assunto', 'mensagem'],
    },
  },
]

// ─── Execução de ferramentas ────────────────────────────────────────────────

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

async function executarFerramenta(
  nome: string,
  input: Record<string, unknown>,
  userId: string,
  supabase: SupabaseClient,
): Promise<string> {
  const hoje = new Date().toISOString().split('T')[0]

  if (nome === 'criar_evento') {
    const corMap: Record<string, string> = { reuniao: '#6366f1', fiscal: '#ef4444', manual: '#22c55e' }
    const tipo = (input.tipo as string) ?? 'manual'
    const { error } = await supabase.from('eventos').insert({
      user_id: userId,
      titulo: input.titulo,
      data: input.data,
      hora: input.hora ?? null,
      descricao: input.descricao ?? null,
      tipo,
      cor: corMap[tipo] ?? '#22c55e',
      lembrete_enviado: false,
      lembrete_dias: 1,
    })
    if (error) return `Erreur: ${error.message}`
    revalidatePath('/dashboard/calendario')
    const horaStr = input.hora ? ` às ${input.hora}` : ''
    return `✅ Événement créé: "${input.titulo}" le ${input.data}${horaStr}.`
  }

  if (nome === 'criar_transacao') {
    let categoria_id: string | null = null
    if (input.categoria_nome) {
      const { data: cats } = await supabase
        .from('categorias').select('id, nome')
        .eq('tipo', input.tipo)
      categoria_id = cats?.find(c =>
        c.nome.toLowerCase().includes((input.categoria_nome as string).toLowerCase())
      )?.id ?? null
    }
    const { error } = await supabase.from('transacoes').insert({
      user_id: userId,
      descricao: input.descricao,
      valor: input.valor,
      tipo: input.tipo,
      data: (input.data as string) ?? hoje,
      status: (input.status as string) ?? 'efetivado',
      categoria_id,
      observacao: 'Créé via assistant IA',
    })
    if (error) return `Erreur: ${error.message}`
    revalidatePath('/dashboard/transacoes')
    revalidatePath('/dashboard')
    return `✅ Transaction créée: "${input.descricao}" — ${fmt(input.valor as number)} (${input.tipo}).`
  }

  if (nome === 'criar_despesa') {
    let categoria_id: string | null = null
    if (input.categoria_nome) {
      const { data: cats } = await supabase.from('categorias').select('id, nome').eq('tipo', 'despesa')
      categoria_id = cats?.find(c =>
        c.nome.toLowerCase().includes((input.categoria_nome as string).toLowerCase())
      )?.id ?? null
    }

    const tipoDesp = (input.tipo_despesa as string) ?? 'variavel'
    const kmVal = (input.km as number) ?? null
    const taxaKmVal = (input.taxa_km as number) ?? (kmVal ? 0.72 : null)
    const valor = tipoDesp === 'quilometragem' && kmVal
      ? parseFloat((kmVal * (taxaKmVal ?? 0.72)).toFixed(2))
      : (input.valor as number)

    if (!valor && valor !== 0) return 'Erreur: précisez le montant (valor) ou les kilomètres (km) pour les dépenses de kilométrage.'

    const { error } = await supabase.from('despesas').insert({
      user_id: userId,
      descricao: input.descricao,
      valor,
      tipo: tipoDesp,
      data: (input.data as string) ?? hoje,
      status: (input.status as string) ?? 'pago',
      categoria_id,
      conta_id: null,
      km: kmVal,
      taxa_km: taxaKmVal,
      funcionario_id: null,
      observacao: 'Créé via assistant IA',
    })
    if (error) return `Erreur: ${error.message}`
    revalidatePath('/dashboard/despesas')
    revalidatePath('/dashboard')
    if (tipoDesp === 'quilometragem' && kmVal) {
      return `✅ Dépense kilométrage créée: "${input.descricao}" — ${kmVal} km × $${taxaKmVal}/km = ${fmt(valor)}.`
    }
    return `✅ Dépense créée: "${input.descricao}" — ${fmt(valor)}.`
  }

  if (nome === 'criar_fatura') {
    const { data: clientes } = await supabase.from('clientes').select('id, nome').eq('user_id', userId)
    let clienteId: string
    let clienteNomeReal: string

    const encontrado = clientes?.find(c =>
      c.nome.toLowerCase().includes((input.cliente_nome as string).toLowerCase())
    )

    if (encontrado) {
      clienteId = encontrado.id
      clienteNomeReal = encontrado.nome
    } else {
      const { data: novo, error: errCli } = await supabase
        .from('clientes')
        .insert({ user_id: userId, nome: input.cliente_nome, provincia: 'QC', pais: 'CA' })
        .select('id').single()
      if (errCli || !novo) return `Erreur client: ${errCli?.message}`
      clienteId = novo.id
      clienteNomeReal = input.cliente_nome as string
    }

    const quantidade = (input.quantidade as number) ?? 1
    const valorUnit = input.valor_unitario as number
    const subtotal = parseFloat((quantidade * valorUnit).toFixed(2))
    const aplicarGst = input.aplicar_gst !== false
    const aplicarQst = input.aplicar_qst !== false
    const gst = aplicarGst ? parseFloat((subtotal * 0.05).toFixed(2)) : 0
    const qst = aplicarQst ? parseFloat((subtotal * 0.09975).toFixed(2)) : 0
    const total = parseFloat((subtotal + gst + qst).toFixed(2))

    const { count } = await supabase
      .from('faturas').select('*', { count: 'exact', head: true }).eq('user_id', userId)
    const numero = `INV-${String((count ?? 0) + 1).padStart(4, '0')}`

    const dataVenc = (input.data_vencimento as string) ?? (() => {
      const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().split('T')[0]
    })()

    const { data: fatura, error: errFat } = await supabase
      .from('faturas')
      .insert({
        user_id: userId, cliente_id: clienteId, numero,
        status: 'rascunho', data_emissao: hoje, data_vencimento: dataVenc,
        subtotal, desconto: 0, gst, qst, total, notas: null,
      })
      .select('id').single()

    if (errFat || !fatura) return `Erreur facture: ${errFat?.message}`

    await supabase.from('itens_fatura').insert({
      fatura_id: fatura.id,
      descricao: input.descricao_item,
      quantidade,
      preco_unitario: valorUnit,
      total: subtotal,
    })

    revalidatePath('/dashboard/faturas')
    return `✅ Facture ${numero} créée pour ${clienteNomeReal}: ${input.descricao_item} — Sous-total ${fmt(subtotal)} + GST ${fmt(gst)} + QST ${fmt(qst)} = **Total ${fmt(total)}**. Statut: brouillon.`
  }

  if (nome === 'criar_pagamento_folha') {
    const bruto = input.salario_bruto as number
    const status = (input.status as string) ?? 'pago'
    const impFed  = (input.imposto_federal  as number) ?? 0
    const impProv = (input.imposto_provincial as number) ?? 0

    // Resolve período → YYYY-MM
    const periodoStr = (input.periodo as string) ?? hoje.slice(0, 7)
    const [pAno, pMes] = periodoStr.split('-').map(Number)
    const periodoInicio = `${periodoStr}-01`
    const ultimoDia = new Date(pAno, pMes, 0).getDate()
    const periodoFim = `${periodoStr}-${String(ultimoDia).padStart(2, '0')}`

    // Busca funcionário pelo nome
    const { data: funcs } = await supabase
      .from('funcionarios')
      .select('id, nome, cargo')
      .eq('user_id', userId)
      .ilike('nome', `%${input.funcionario_nome}%`)
      .limit(5)

    if (!funcs?.length) {
      return `❌ Funcionário "${input.funcionario_nome}" não encontrado. Verifique o nome no módulo Folha de Pagamento.`
    }
    if (funcs.length > 1) {
      const nomes = funcs.map(f => f.nome).join(', ')
      return `❌ Vários funcionários encontrados: ${nomes}. Seja mais específico no nome.`
    }
    const func = funcs[0]

    // Calcula encargos patronais
    const qpp  = parseFloat((bruto * QPP_EMP).toFixed(2))
    const ei   = parseFloat((bruto * EI_EMP).toFixed(2))
    const qpip = parseFloat((bruto * QPIP_EMP).toFixed(2))
    const fss  = parseFloat((bruto * FSS_EMP).toFixed(2))
    const custo_total = parseFloat((bruto + qpp + ei + qpip + fss).toFixed(2))

    const { data: novo, error: errPag } = await supabase
      .from('pagamentos')
      .insert({
        user_id: userId,
        funcionario_id: func.id,
        periodo: periodoStr,
        periodo_inicio: periodoInicio,
        periodo_fim: periodoFim,
        salario_bruto: bruto,
        qpp, ei, qpip, fss,
        outros_beneficios: 0,
        imposto_federal: impFed,
        imposto_provincial: impProv,
        custo_total,
        data_pagamento: status === 'pago' ? hoje : null,
        status,
        observacao: (input.observacao as string) ?? 'Créé via assistant IA',
      })
      .select('id')
      .single()

    if (errPag || !novo) return `❌ Erreur création paie: ${errPag?.message}`

    // Cria transação automática se pago
    if (status === 'pago') {
      const contaId = (
        await supabase.from('contas').select('id').eq('user_id', userId).order('created_at').limit(1).single()
      ).data?.id ?? null

      const catResult = await supabase.from('categorias').select('id').eq('user_id', userId).eq('tipo', 'despesa').ilike('nome', '%salaire%').limit(1).single()
      const catId = catResult.data?.id ?? (
        await supabase.from('categorias').select('id').eq('user_id', userId).eq('tipo', 'despesa').order('created_at').limit(1).single()
      ).data?.id ?? null

      await supabase.from('transacoes').insert({
        user_id:      userId,
        descricao:    `Paie — ${func.nome} — ${periodoStr}`,
        valor:        custo_total,
        tipo:         'despesa',
        data:         hoje,
        status:       'efetivado',
        conta_id:     contaId,
        categoria_id: catId,
        observacao:   `auto:pagamento:${novo.id}`,
      })
      revalidatePath('/dashboard/transacoes')
      revalidatePath('/dashboard')
    }

    revalidatePath('/dashboard/folha-pagamento')
    const netPay = bruto - impFed - impProv
    return `✅ Paie enregistrée pour **${func.nome}** — ${periodoStr}\n- Salaire brut: ${fmt(bruto)}\n- Charges patronales (QPP/EI/QPIP/FSS): ${fmt(qpp + ei + qpip + fss)}\n- Coût total employeur: ${fmt(custo_total)}${impFed > 0 || impProv > 0 ? `\n- Salaire net employé: ${fmt(netPay)}` : ''}\n- Statut: ${status}`
  }

  if (nome === 'criar_tarefa') {
    const { error } = await supabase.from('tarefas').insert({
      user_id: userId,
      titulo: input.titulo,
      descricao: (input.descricao as string) ?? null,
      status: 'pendente',
      prioridade: (input.prioridade as string) ?? 'media',
      data_vencimento: (input.data_vencimento as string) ?? null,
    })
    if (error) return `Erreur: ${error.message}`
    revalidatePath('/dashboard/tarefas')
    return `✅ Tâche créée: "${input.titulo}"${input.prioridade ? ` (priorité ${input.prioridade})` : ''}.`
  }

  if (nome === 'deletar_tarefa') {
    if (!input.titulo && !input.id && !input.todas) return "Erreur: précisez le titre, l'ID ou utilisez todas=true pour tout supprimer."

    if (input.todas) {
      const { data: todas } = await supabase
        .from('tarefas')
        .select('id')
        .eq('user_id', userId)
      if (!todas?.length) return 'Aucune tâche à supprimer.'
      const { error } = await supabase
        .from('tarefas')
        .delete()
        .eq('user_id', userId)
      if (error) return `Erreur: ${error.message}`
      revalidatePath('/dashboard/tarefas')
      return `✅ ${todas.length} tâche${todas.length > 1 ? 's supprimées' : ' supprimée'}.`
    }

    if (input.id) {
      const { error } = await supabase
        .from('tarefas')
        .delete()
        .eq('id', input.id as string)
        .eq('user_id', userId)
      if (error) return `Erreur: ${error.message}`
      revalidatePath('/dashboard/tarefas')
      return `✅ Tâche supprimée.`
    }

    // Busca por título parcial
    const { data: encontradas } = await supabase
      .from('tarefas')
      .select('id, titulo')
      .eq('user_id', userId)
      .ilike('titulo', `%${input.titulo}%`)

    if (!encontradas?.length) return `Aucune tâche trouvée avec le titre contenant "${input.titulo}".`

    const ids = encontradas.map(t => t.id)
    const { error } = await supabase
      .from('tarefas')
      .delete()
      .in('id', ids)
      .eq('user_id', userId)

    if (error) return `Erreur: ${error.message}`
    revalidatePath('/dashboard/tarefas')
    const nomes = encontradas.map(t => `"${t.titulo}"`).join(', ')
    return `✅ ${encontradas.length} tâche${encontradas.length > 1 ? 's supprimées' : ' supprimée'}: ${nomes}.`
  }

  if (nome === 'consultar_lancamentos') {
    const tipo = input.tipo as string
    const limite = Math.min((input.limite as number) ?? 30, 100)

    if (tipo === 'transacoes') {
      let q = supabase.from('transacoes')
        .select('descricao, valor, tipo, status, data, categorias(nome)')
        .eq('user_id', userId)
        .order('data', { ascending: false })
        .limit(limite)
      if (input.data_inicio) q = q.gte('data', input.data_inicio as string)
      if (input.data_fim)    q = q.lte('data', input.data_fim as string)
      if (input.status)      q = q.eq('status', input.status as string)
      const { data } = await q
      if (!data?.length) return 'Aucune transaction trouvée pour ces filtres.'
      const linhas = data.map(t => {
        const cat = (t.categorias as unknown as { nome: string } | null)?.nome ?? '—'
        return `${t.data} | ${t.tipo} | ${fmt(t.valor)} | ${cat} | ${t.status} | ${t.descricao}`
      }).join('\n')
      const total = data.reduce((s, t) => s + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
      return `${data.length} transactions trouvées:\n${linhas}\n\nSolde net: ${fmt(total)}`
    }

    if (tipo === 'despesas') {
      let q = supabase.from('despesas')
        .select('descricao, valor, tipo, status, data, categorias(nome)')
        .eq('user_id', userId)
        .order('data', { ascending: false })
        .limit(limite)
      if (input.data_inicio) q = q.gte('data', input.data_inicio as string)
      if (input.data_fim)    q = q.lte('data', input.data_fim as string)
      if (input.status)      q = q.eq('status', input.status as string)
      const { data } = await q
      if (!data?.length) return 'Aucune dépense trouvée.'
      const total = data.reduce((s, d) => s + d.valor, 0)
      const linhas = data.map(d => {
        const cat = (d.categorias as unknown as { nome: string } | null)?.nome ?? '—'
        return `${d.data} | ${fmt(d.valor)} | ${cat} | ${d.status} | ${d.descricao}`
      }).join('\n')
      return `${data.length} dépenses — Total: ${fmt(total)}\n${linhas}`
    }

    if (tipo === 'faturas') {
      const hoje2 = new Date().toISOString().split('T')[0]
      let q = supabase.from('faturas')
        .select('numero, status, total, data_emissao, data_vencimento, clientes(nome)')
        .eq('user_id', userId)
        .order('data_emissao', { ascending: false })
        .limit(limite)
      if (input.data_inicio) q = q.gte('data_emissao', input.data_inicio as string)
      if (input.data_fim)    q = q.lte('data_emissao', input.data_fim as string)
      if (input.status === 'vencida') {
        q = q.eq('status', 'enviada').lt('data_vencimento', hoje2)
      } else if (input.status) {
        q = q.eq('status', input.status as string)
      }
      const { data } = await q
      if (!data?.length) return 'Aucune facture trouvée.'
      const total = data.reduce((s, f) => s + f.total, 0)
      const linhas = data.map(f => {
        const cl = (f.clientes as unknown as { nome: string } | null)?.nome ?? '—'
        const venc = f.data_vencimento < hoje2 && f.status === 'enviada' ? ' ⚠️ VENCIDA' : ''
        return `${f.numero} | ${cl} | ${fmt(f.total)} | ${f.status}${venc} | vence ${f.data_vencimento}`
      }).join('\n')
      return `${data.length} factures — Total: ${fmt(total)}\n${linhas}`
    }

    if (tipo === 'pagamentos') {
      let q = supabase.from('pagamentos')
        .select('periodo, custo_total, status, funcionarios(nome)')
        .eq('user_id', userId)
        .order('periodo', { ascending: false })
        .limit(limite)
      if (input.data_inicio) q = q.gte('periodo', (input.data_inicio as string).slice(0, 7))
      if (input.data_fim)    q = q.lte('periodo', (input.data_fim as string).slice(0, 7))
      const { data } = await q
      if (!data?.length) return 'Aucun paiement de paie trouvé.'
      const total = data.reduce((s, p) => s + p.custo_total, 0)
      const linhas = data.map(p => {
        const fn = (p.funcionarios as unknown as { nome: string } | null)?.nome ?? '—'
        return `${p.periodo} | ${fn} | ${fmt(p.custo_total)} | ${p.status}`
      }).join('\n')
      return `${data.length} paiements — Total: ${fmt(total)}\n${linhas}`
    }

    return 'Type inconnu.'
  }

  if (nome === 'calcular_impostos') {
    const dataInicio = input.data_inicio as string
    const dataFim    = input.data_fim as string

    const { data: faturas } = await supabase.from('faturas')
      .select('subtotal, gst, qst, status')
      .eq('user_id', userId)
      .in('status', ['enviada', 'pago'])
      .gte('data_emissao', dataInicio)
      .lte('data_emissao', dataFim)

    const subtotalTotal = (faturas ?? []).reduce((s, f) => s + f.subtotal, 0)
    const gstTotal      = (faturas ?? []).reduce((s, f) => s + f.gst, 0)
    const qstTotal      = (faturas ?? []).reduce((s, f) => s + f.qst, 0)
    const nFaturas      = (faturas ?? []).length

    return [
      `Période: ${dataInicio} → ${dataFim}`,
      `Factures taxables: ${nFaturas}`,
      `Sous-total (avant taxes): ${fmt(subtotalTotal)}`,
      `GST (5%) à remettre: ${fmt(gstTotal)}`,
      `QST (9,975%) à remettre: ${fmt(qstTotal)}`,
      `Total taxes à remettre: ${fmt(gstTotal + qstTotal)}`,
    ].join('\n')
  }

  if (nome === 'enviar_email') {
    const para     = input.para as string
    const assunto  = input.assunto as string
    const mensagem = input.mensagem as string

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:600px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:linear-gradient(135deg,#6366f1,#4f46e5);padding:24px 32px">
      <span style="color:#fff;font-size:18px;font-weight:700">FinControl PME</span>
    </div>
    <div style="padding:32px">
      ${mensagem.split('\n').map(l => l.trim() ? `<p style="margin:0 0 12px;font-size:15px;color:#1e293b;line-height:1.6">${l}</p>` : '<br>').join('')}
    </div>
    <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center">
      <p style="margin:0;font-size:12px;color:#94a3b8">FinControl PME Québec</p>
    </div>
  </div>
</body>
</html>`

    const { error } = await resend.emails.send({
      from: 'FinControl PME <onboarding@resend.dev>',
      to: para,
      subject: assunto,
      html,
      text: mensagem,
    })

    if (error) return `❌ Erreur envoi e-mail: ${error.message}`
    return `✅ E-mail envoyé à ${para} — Sujet: "${assunto}".`
  }

  return 'Outil inconnu.'
}

// ─── Contexto financeiro ────────────────────────────────────────────────────

async function buscarContexto(userId: string, supabase: SupabaseClient): Promise<string> {
  const mesInicio = inicioMes()
  const hoje = new Date().toISOString().split('T')[0]

  const [
    { data: contas },
    { data: transacoesMes },
    { data: faturas },
    { data: funcionarios },
    { data: despesas },
    { data: pagamentos },
    { data: clientes },
  ] = await Promise.all([
    supabase.from('contas').select('nome, tipo, saldo_inicial').eq('user_id', userId),
    supabase.from('transacoes').select('descricao, valor, tipo, status, data, categorias(nome)').eq('user_id', userId).gte('data', mesInicio).order('data', { ascending: false }).limit(50),
    supabase.from('faturas').select('numero, status, total, data_vencimento, clientes(nome)').eq('user_id', userId).order('data_emissao', { ascending: false }).limit(20),
    supabase.from('funcionarios').select('nome, cargo, salario, status').eq('user_id', userId),
    supabase.from('despesas').select('descricao, valor, tipo, status, data, categorias(nome)').eq('user_id', userId).gte('data', mesInicio).limit(30),
    supabase.from('pagamentos').select('periodo, custo_total, status').eq('user_id', userId).order('periodo', { ascending: false }).limit(3),
    supabase.from('clientes').select('id, nome').eq('user_id', userId).limit(20),
  ])

  const saldoBase = (contas ?? []).reduce((s, c) => s + (c.saldo_inicial ?? 0), 0)
  const receitas = (transacoesMes ?? []).filter(t => t.tipo === 'receita' && t.status === 'efetivado').reduce((s, t) => s + t.valor, 0)
  const despesasTotal = (transacoesMes ?? []).filter(t => t.tipo === 'despesa' && t.status === 'efetivado').reduce((s, t) => s + t.valor, 0)
  const faturasVencidas = (faturas ?? []).filter(f => f.status === 'enviada' && f.data_vencimento < hoje)
  const faturasEmAberto = (faturas ?? []).filter(f => f.status === 'enviada' || f.status === 'rascunho')
  const funcionariosAtivos = (funcionarios ?? []).filter(f => f.status === 'ativo')

  const linhasFaturas = (faturas ?? []).slice(0, 8).map(f => {
    const cl = f.clientes as unknown as { nome: string } | null
    return `  - ${f.numero} | ${cl?.nome ?? 'Client'} | ${fmt(f.total)} | ${f.status} | vence ${f.data_vencimento}`
  }).join('\n')

  const linhasDespesas = (despesas ?? []).slice(0, 10).map(d => {
    const cat = (d.categorias as unknown as { nome: string } | null)?.nome ?? 'Sem categoria'
    return `  - ${d.descricao} | ${fmt(d.valor)} | ${cat} | ${d.status}`
  }).join('\n')

  const nomesClientes = (clientes ?? []).map(c => c.nome).join(', ')

  return `
DATA ATUAL: ${hoje}
CONTEXTO: PME no Québec, Canadá. Impostos: GST 5%, QST 9,975%.

=== RESUMO FINANCEIRO (mês atual) ===
Saldo base: ${fmt(saldoBase)} | Receitas: ${fmt(receitas)} | Despesas: ${fmt(despesasTotal)} | Resultado: ${fmt(receitas - despesasTotal)}

=== FATURAS (últimas 8) ===
${linhasFaturas || 'Nenhuma fatura'}
Vencidas: ${faturasVencidas.length} | Em aberto: ${faturasEmAberto.length}

=== DESPESAS DO MÊS ===
${linhasDespesas || 'Nenhuma despesa'}

=== FUNCIONÁRIOS ATIVOS (${funcionariosAtivos.length}) ===
${funcionariosAtivos.slice(0, 8).map(f => `  - ${f.nome} | ${f.cargo ?? '—'} | ${f.salario ? fmt(f.salario) + '/mês' : '—'}`).join('\n') || 'Nenhum'}

=== FOLHA (últimos períodos) ===
${(pagamentos ?? []).map(p => `  - ${p.periodo}: ${fmt(p.custo_total)} (${p.status})`).join('\n') || 'Sem registros'}

=== CLIENTES CADASTRADOS ===
${nomesClientes || 'Nenhum cliente'}
`.trim()
}

// ─── Route Handler ──────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Não autenticado', { status: 401 })

  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response('ANTHROPIC_API_KEY não configurada.', { status: 503 })
  }

  const { messages } = await req.json() as { messages: Anthropic.MessageParam[] }
  const contexto = await buscarContexto(user.id, supabase)

  const systemPrompt = `Vous êtes l'assistant financier de FinControl PME — logiciel de comptabilité pour PME au Québec.
Répondez en français ou en anglais selon la langue de la question.
Soyez concis, précis et professionnel. Utilisez les données financières réelles ci-dessous.

Vous pouvez CRÉER des données dans le système:
- criar_evento → calendrier (réunions, rappels, échéances fiscales)
- criar_transacao → livre de caisse (recettes et dépenses manuelles — JAMAIS pour les salaires)
- criar_despesa → module dépenses opérationnelles (⚠️ pour kilométrage: toujours utiliser km + taxa_km, JAMAIS valor)
- criar_fatura → facturation client (crée un brouillon)
- criar_pagamento_folha → ⚠️ OBLIGATOIRE pour tout paiement de salaire/paie à un employé. Utiliser TOUJOURS cet outil quand l'utilisateur mentionne "payer un employé", "salaire", "paie", "folha". Ne JAMAIS utiliser criar_transacao pour les salaires.
- criar_tarefa → tableau Kanban
- deletar_tarefa → supprimer une tâche du Kanban (par titre partiel ou ID)

Vous pouvez aussi CONSULTER des données précises:
- consultar_lancamentos → transactions, dépenses, factures, paiements avec filtres
- calcular_impostos → GST/QST à remettre pour une période donnée

Vous pouvez ENVOYER des e-mails:
- enviar_email → envoie un message à n'importe quelle adresse e-mail (clients, fournisseurs, comptable, etc.)

Quand l'utilisateur demande de créer quelque chose, utilisez l'outil approprié immédiatement.
Pour des questions sur des périodes passées ou des filtres précis, utilisez consultar_lancamentos.
Ne fournissez pas de conseils fiscaux ou juridiques formels.

DONNÉES FINANCIÈRES ACTUELLES:
${contexto}`

  const encoder = new TextEncoder()
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const writer = writable.getWriter()

  ;(async () => {
    try {
      // Phase 1 — streaming, detecta tool_use
      const stream1 = anthropic.messages.stream({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        system: systemPrompt,
        tools: TOOLS,
        tool_choice: { type: 'auto' },
        messages,
      })

      for await (const event of stream1) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          await writer.write(encoder.encode(event.delta.text))
        }
      }

      const msg1 = await stream1.finalMessage()

      if (msg1.stop_reason === 'tool_use') {
        // Executa ferramentas
        const toolResults: Anthropic.ToolResultBlockParam[] = []
        for (const block of msg1.content) {
          if (block.type === 'tool_use') {
            const resultado = await executarFerramenta(
              block.name,
              block.input as Record<string, unknown>,
              user.id,
              supabase,
            )
            toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: resultado })
          }
        }

        // Phase 2 — streaming da resposta final com resultados das tools
        const stream2 = anthropic.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 1024,
          system: systemPrompt,
          tools: TOOLS,
          messages: [
            ...messages,
            { role: 'assistant', content: msg1.content },
            { role: 'user', content: toolResults },
          ],
        })

        for await (const event of stream2) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            await writer.write(encoder.encode(event.delta.text))
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro na API Anthropic'
      await writer.write(encoder.encode(`\n\nErro: ${msg}`))
    } finally {
      await writer.close()
    }
  })()

  return new Response(readable, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
