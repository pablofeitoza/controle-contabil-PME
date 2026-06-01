import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter ao menos 6 caracteres'),
})

export const registerSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'Senha deve ter ao menos 6 caracteres'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('E-mail inválido'),
})

export const contaSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório').max(100),
  tipo: z.enum(['corrente', 'poupanca', 'caixa'], {
    error: 'Tipo de conta inválido',
  }),
  saldo_inicial: z.coerce
    .number('Saldo deve ser um número')
    .min(-999999999, 'Valor muito baixo')
    .max(999999999, 'Valor muito alto'),
})

export const transacaoSchema = z.object({
  descricao: z.string().min(1, 'Descrição é obrigatória').max(255),
  valor: z.coerce
    .number('Valor deve ser um número')
    .positive('Valor deve ser positivo')
    .max(999999999, 'Valor muito alto'),
  tipo: z.enum(['receita', 'despesa'], {
    error: 'Tipo de transação inválido',
  }),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (esperado YYYY-MM-DD)'),
  status: z.enum(['efetivado', 'pendente'], {
    error: 'Status inválido',
  }),
  categoria_id: z.string().uuid('Categoria inválida').nullable().optional(),
  conta_id: z.string().uuid('Conta inválida').nullable().optional(),
  observacao: z.string().max(500).nullable().optional(),
})

export const transacaoIdSchema = z.string().uuid('ID inválido')
export const contaIdSchema = z.string().uuid('ID inválido')

// --- M3: Faturas ---

export const clienteSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório').max(200),
  email: z.string().email('E-mail inválido').nullable().optional().or(z.literal('')),
  telefone: z.string().max(20).nullable().optional(),
  endereco: z.string().max(300).nullable().optional(),
  cidade: z.string().max(100).nullable().optional(),
  provincia: z.string().max(2).default('QC'),
  cep: z.string().max(10).nullable().optional(),
  pais: z.string().max(2).default('CA'),
  numero_empresa: z.string().max(50).nullable().optional(),
})

export const itemFaturaSchema = z.object({
  descricao: z.string().min(1, 'Descrição do item é obrigatória').max(500),
  quantidade: z.coerce.number('Quantidade deve ser um número').positive('Quantidade deve ser positiva').max(99999),
  preco_unitario: z.coerce.number('Preço deve ser um número').min(0, 'Preço não pode ser negativo').max(999999999),
})

export const faturaSchema = z.object({
  cliente_id: z.string().uuid('Cliente inválido'),
  data_emissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de emissão inválida'),
  data_vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de vencimento inválida'),
  desconto: z.coerce.number().min(0).max(999999999).default(0),
  notas: z.string().max(1000).nullable().optional(),
})

export const faturaStatusSchema = z.enum(['rascunho', 'enviada', 'paga', 'vencida'], {
  error: 'Status inválido',
})

export const clienteIdSchema = z.string().uuid('ID inválido')
export const faturaIdSchema = z.string().uuid('ID inválido')

// --- M4: Despesas & Reembolsos ---

export const funcionarioSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório').max(200),
  email: z.string().email('E-mail inválido').nullable().optional().or(z.literal('')),
  cargo: z.string().max(100).nullable().optional(),
  salario: z.coerce.number().min(0).max(999999999).nullable().optional(),
  data_admissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida').nullable().optional().or(z.literal('')),
  status: z.enum(['ativo', 'inativo']).default('ativo'),
})

export const despesaSchema = z.object({
  descricao: z.string().min(1, 'Descrição é obrigatória').max(255),
  valor: z.coerce.number('Valor deve ser um número').positive('Valor deve ser positivo').max(999999999),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (esperado YYYY-MM-DD)'),
  tipo: z.enum(['fixa', 'variavel', 'quilometragem']).default('variavel'),
  status: z.enum(['pendente', 'pago']).default('pago'),
  categoria_id: z.string().uuid('Categoria inválida').nullable().optional(),
  conta_id: z.string().uuid('Conta inválida').nullable().optional(),
  funcionario_id: z.string().uuid('Funcionário inválido').nullable().optional(),
  km: z.coerce.number().min(0).max(999999).nullable().optional(),
  taxa_km: z.coerce.number().min(0).max(9.9999).nullable().optional(),
  observacao: z.string().max(500).nullable().optional(),
})

export const reembolsoSchema = z.object({
  funcionario_id: z.string().uuid('Funcionário é obrigatório'),
  descricao: z.string().min(1, 'Descrição é obrigatória').max(255),
  valor: z.coerce.number('Valor deve ser um número').positive('Valor deve ser positivo').max(999999999),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (esperado YYYY-MM-DD)'),
  status: z.enum(['pendente', 'aprovado', 'rejeitado', 'pago']).default('pendente'),
  observacao: z.string().max(500).nullable().optional(),
})

export const funcionarioIdSchema = z.string().uuid('ID inválido')
export const despesaIdSchema = z.string().uuid('ID inválido')
export const reembolsoIdSchema = z.string().uuid('ID inválido')

// --- M5: Folha de Pagamento ---

const dateRegex = /^\d{4}-\d{2}-\d{2}$/

export const pagamentoSchema = z.object({
  funcionario_id: z.string().uuid('Funcionário é obrigatório'),
  // periodo_inicio is always required; periodo_fim is optional (null for monthly)
  periodo_inicio: z.string().regex(dateRegex, 'Data de início inválida (YYYY-MM-DD)'),
  periodo_fim: z.string().regex(dateRegex, 'Data de fim inválida (YYYY-MM-DD)').nullable().optional().or(z.literal('')),
  salario_bruto: z.coerce.number('Salário deve ser um número').positive('Salário deve ser positivo').max(999999999),
  qpp: z.coerce.number().min(0).max(999999999).default(0),
  ei: z.coerce.number().min(0).max(999999999).default(0),
  qpip: z.coerce.number().min(0).max(999999999).default(0),
  fss: z.coerce.number().min(0).max(999999999).default(0),
  outros_beneficios: z.coerce.number().min(0).max(999999999).default(0),
  imposto_federal: z.coerce.number().min(0).max(999999999).default(0),
  imposto_provincial: z.coerce.number().min(0).max(999999999).default(0),
  data_pagamento: z.string().regex(dateRegex, 'Data inválida').nullable().optional().or(z.literal('')),
  status: z.enum(['pendente', 'pago']).default('pendente'),
  observacao: z.string().max(500).nullable().optional(),
})

export const pagamentoIdSchema = z.string().uuid('ID inválido')
