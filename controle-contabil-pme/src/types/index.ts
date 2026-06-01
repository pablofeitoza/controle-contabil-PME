export type ContaTipo = 'corrente' | 'poupanca' | 'caixa'
export type TransacaoTipo = 'receita' | 'despesa'
export type TransacaoStatus = 'efetivado' | 'pendente'

export interface Conta {
  id: string
  user_id: string
  nome: string
  tipo: ContaTipo
  saldo_inicial: number
  created_at: string
}

export interface Categoria {
  id: string
  user_id: string | null
  nome: string
  tipo: TransacaoTipo
  cor: string
  created_at: string
}

export interface Transacao {
  id: string
  user_id: string
  descricao: string
  valor: number
  tipo: TransacaoTipo
  data: string
  categoria_id: string | null
  conta_id: string | null
  status: TransacaoStatus
  observacao: string | null
  created_at: string
  categorias?: Pick<Categoria, 'nome' | 'cor'> | null
  contas?: Pick<Conta, 'nome' | 'tipo'> | null
  _origem?: 'manual' | 'despesa' | 'folha'
}

// Totais calculados para o dashboard
export interface ResumoFinanceiro {
  saldoTotal: number
  receitasMes: number
  despesasMes: number
  resultadoMes: number
}

// Ponto de dado para o gráfico semanal
export interface PontoFluxo {
  semana: string
  receitas: number
  despesas: number
}

// Projeção de caixa
export interface ProjecaoCaixa {
  dias30: number
  dias60: number
  dias90: number
}

// --- M3: Faturas ---

export interface Cliente {
  id: string
  user_id: string
  nome: string
  email: string | null
  telefone: string | null
  endereco: string | null
  cidade: string | null
  provincia: string
  cep: string | null
  pais: string
  numero_empresa: string | null
  created_at: string
}

export type FaturaStatus = 'rascunho' | 'enviada' | 'paga' | 'vencida'
export type FaturaFrequencia = 'mensal' | 'trimestral' | 'anual'

export interface ItemFatura {
  id: string
  fatura_id: string
  descricao: string
  quantidade: number
  preco_unitario: number
  total: number
  created_at: string
}

export interface Fatura {
  id: string
  user_id: string
  cliente_id: string
  numero: string
  status: FaturaStatus
  data_emissao: string
  data_vencimento: string
  subtotal: number
  desconto: number
  gst: number
  qst: number
  total: number
  notas: string | null
  enviada_em: string | null
  paga_em: string | null
  created_at: string
  // Recorrência
  recorrente?: boolean
  frequencia?: FaturaFrequencia | null
  proxima_geracao?: string | null
  // Pagamento parcial
  valor_pago?: number
  clientes?: Pick<Cliente, 'nome' | 'email'> | null
  itens_fatura?: ItemFatura[]
}

// --- M4: Despesas & Reembolsos ---

export type FuncionarioStatus = 'ativo' | 'inativo'

export interface Funcionario {
  id: string
  user_id: string
  nome: string
  email: string | null
  cargo: string | null
  salario: number | null
  data_admissao: string | null
  status: FuncionarioStatus
  created_at: string
}

export type DespesaTipo = 'fixa' | 'variavel' | 'quilometragem'
export type DespesaStatus = 'pendente' | 'pago'

export interface Despesa {
  id: string
  user_id: string
  descricao: string
  valor: number
  data: string
  categoria_id: string | null
  conta_id: string | null
  tipo: DespesaTipo
  status: DespesaStatus
  km: number | null
  taxa_km: number | null
  funcionario_id: string | null
  observacao: string | null
  created_at: string
  categorias?: Pick<Categoria, 'nome' | 'cor'> | null
  contas?: Pick<Conta, 'nome' | 'tipo'> | null
  funcionarios?: Pick<Funcionario, 'nome'> | null
}

export type ReembolsoStatus = 'pendente' | 'aprovado' | 'rejeitado' | 'pago'

export interface Reembolso {
  id: string
  user_id: string
  funcionario_id: string
  descricao: string
  valor: number
  data: string
  status: ReembolsoStatus
  observacao: string | null
  created_at: string
  funcionarios?: Pick<Funcionario, 'nome'> | null
  recibos?: Recibo[]
}

export interface Recibo {
  id: string
  user_id: string
  reembolso_id: string
  nome_arquivo: string
  url: string
  created_at: string
}

// --- M5: Folha de Pagamento ---

export type PagamentoStatus = 'pendente' | 'pago'

export interface Pagamento {
  id: string
  user_id: string
  funcionario_id: string
  periodo: string
  periodo_inicio: string | null
  periodo_fim: string | null
  salario_bruto: number
  qpp: number
  ei: number
  qpip: number
  fss: number
  outros_beneficios: number
  imposto_federal: number
  imposto_provincial: number
  custo_total: number
  data_pagamento: string | null
  status: PagamentoStatus
  observacao: string | null
  created_at: string
  funcionarios?: Pick<Funcionario, 'nome' | 'cargo' | 'salario'> | null
}

export interface CustoFuncionario {
  funcionario: Funcionario
  salario_bruto: number
  qpp: number
  ei: number
  qpip: number
  fss: number
  custo_total: number
}

export interface ResumoFolha {
  totalMes: number
  funcionariosAtivos: number
  pagoMes: number
  pendentesMes: number
}

// --- M9: Calendário ---

export type EventoTipo = 'manual' | 'fatura' | 'folha' | 'gst_qst' | 'fiscal' | 'reuniao'

export interface Evento {
  id: string
  user_id: string
  titulo: string
  descricao: string | null
  data: string
  hora: string | null
  tipo: EventoTipo
  cor: string
  lembrete_enviado: boolean
  lembrete_dias: number
  created_at: string
}

// Evento gerado dinamicamente (não persistido)
export interface EventoGeradoAutoData {
  numero?: string
  clienteNome?: string
  total?: number
  periodo?: string
  trimestre?: string
  vencida?: boolean
}

export interface EventoGerado {
  id: string
  titulo: string
  descricao: string | null
  data: string
  hora: string | null
  tipo: EventoTipo
  cor: string
  origem: 'manual' | 'automatico'
  link?: string
  autoData?: EventoGeradoAutoData
}

// --- M10: Multi-empresa & Tarefas ---

export type EmpresaRole = 'admin' | 'contador' | 'funcionario' | 'leitura'

export interface Empresa {
  id: string
  owner_id: string
  nome: string
  neq: string | null
  gst_number: string | null
  qst_number: string | null
  endereco: string | null
  cidade: string | null
  provincia: string
  cep: string | null
  pais: string
  telefone: string | null
  email: string | null
  setor: string | null
  created_at: string
}

export interface EmpresaMembro {
  id: string
  empresa_id: string
  user_id: string
  role: EmpresaRole
  created_at: string
}

export type TarefaStatus = 'pendente' | 'em_andamento' | 'concluido'
export type TarefaPrioridade = 'baixa' | 'media' | 'alta'

export interface Tarefa {
  id: string
  user_id: string
  titulo: string
  descricao: string | null
  status: TarefaStatus
  prioridade: TarefaPrioridade
  data_vencimento: string | null
  created_at: string
}

// --- M7: Conciliação Bancária ---

export interface Extrato {
  id: string
  user_id: string
  conta_id: string | null
  nome_arquivo: string
  banco: string | null
  data_inicio: string | null
  data_fim: string | null
  total_linhas: number
  linhas_conciliadas: number
  created_at: string
  contas?: Pick<Conta, 'nome' | 'tipo'> | null
}

export type LinhaExtratoStatus = 'pendente' | 'conciliado' | 'ignorado'
export type LinhaExtratoTipo = 'credito' | 'debito'

export interface LinhaExtrato {
  id: string
  user_id: string
  extrato_id: string
  data: string
  descricao: string
  valor: number
  tipo: LinhaExtratoTipo
  saldo: number | null
  status: LinhaExtratoStatus
  transacao_id: string | null
  created_at: string
  transacoes?: Pick<Transacao, 'descricao' | 'valor' | 'tipo'> | null
}
