-- Migration: m2_core_financeiro
-- Aplicado via mcp__supabase__apply_migration em 2026-05-23

-- Contas bancárias e caixas
CREATE TABLE contas (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('corrente', 'poupanca', 'caixa')),
  saldo_inicial numeric(15,2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Categorias (user_id NULL = global, preenchida = do usuário)
CREATE TABLE categorias (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('receita', 'despesa')),
  cor text DEFAULT '#6366f1',
  created_at timestamptz DEFAULT now()
);

-- Transações financeiras
CREATE TABLE transacoes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  tipo text NOT NULL CHECK (tipo IN ('receita', 'despesa')),
  data date NOT NULL,
  categoria_id uuid REFERENCES categorias(id) ON DELETE SET NULL,
  conta_id uuid REFERENCES contas(id) ON DELETE SET NULL,
  status text DEFAULT 'efetivado' CHECK (status IN ('efetivado', 'pendente')),
  observacao text,
  created_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE contas ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE transacoes ENABLE ROW LEVEL SECURITY;

-- Políticas contas
CREATE POLICY "contas_select" ON contas FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "contas_insert" ON contas FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "contas_update" ON contas FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "contas_delete" ON contas FOR DELETE USING (auth.uid() = user_id);

-- Políticas categorias
CREATE POLICY "categorias_select" ON categorias FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "categorias_insert" ON categorias FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "categorias_update" ON categorias FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "categorias_delete" ON categorias FOR DELETE USING (auth.uid() = user_id);

-- Políticas transações
CREATE POLICY "transacoes_select" ON transacoes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "transacoes_insert" ON transacoes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "transacoes_update" ON transacoes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "transacoes_delete" ON transacoes FOR DELETE USING (auth.uid() = user_id);

-- Migration: m4_despesas_reembolsos
-- Aplicado via mcp__supabase__apply_migration em 2026-05-24

-- Funcionários
CREATE TABLE funcionarios (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  email text,
  cargo text,
  salario numeric(15,2),
  data_admissao date,
  status text DEFAULT 'ativo' CHECK (status IN ('ativo', 'inativo')),
  created_at timestamptz DEFAULT now()
);

-- Despesas operacionais
CREATE TABLE despesas (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  data date NOT NULL,
  categoria_id uuid REFERENCES categorias(id) ON DELETE SET NULL,
  conta_id uuid REFERENCES contas(id) ON DELETE SET NULL,
  tipo text DEFAULT 'variavel' CHECK (tipo IN ('fixa', 'variavel', 'quilometragem')),
  status text DEFAULT 'pago' CHECK (status IN ('pendente', 'pago')),
  km numeric(10,2),
  taxa_km numeric(10,4) DEFAULT 0.72,
  funcionario_id uuid REFERENCES funcionarios(id) ON DELETE SET NULL,
  observacao text,
  created_at timestamptz DEFAULT now()
);

-- Reembolsos de funcionários
CREATE TABLE reembolsos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  funcionario_id uuid NOT NULL REFERENCES funcionarios(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  valor numeric(15,2) NOT NULL CHECK (valor > 0),
  data date NOT NULL,
  status text DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'rejeitado', 'pago')),
  observacao text,
  created_at timestamptz DEFAULT now()
);

-- Recibos (comprovantes)
CREATE TABLE recibos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reembolso_id uuid NOT NULL REFERENCES reembolsos(id) ON DELETE CASCADE,
  nome_arquivo text NOT NULL,
  url text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Migration: m5_folha_pagamento
-- Aplicado via mcp__supabase__apply_migration em 2026-05-25

-- Histórico de pagamentos (folha de pagamento)
CREATE TABLE pagamentos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  funcionario_id uuid NOT NULL REFERENCES funcionarios(id) ON DELETE CASCADE,
  periodo text NOT NULL,                        -- 'YYYY-MM'
  salario_bruto numeric(15,2) NOT NULL CHECK (salario_bruto > 0),
  qpp numeric(15,2) DEFAULT 0,                  -- Quebec Pension Plan (empregador) 6.4%
  ei numeric(15,2) DEFAULT 0,                   -- Employment Insurance (empregador) 1.834%
  qpip numeric(15,2) DEFAULT 0,                 -- Quebec Parental Insurance Plan (empregador) 0.692%
  fss numeric(15,2) DEFAULT 0,                  -- Fund for Health Services 4.26%
  outros_beneficios numeric(15,2) DEFAULT 0,
  custo_total numeric(15,2) NOT NULL,
  data_pagamento date,
  status text DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago')),
  observacao text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pagamentos_select" ON pagamentos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pagamentos_insert" ON pagamentos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "pagamentos_update" ON pagamentos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "pagamentos_delete" ON pagamentos FOR DELETE USING (auth.uid() = user_id);

-- Migration: m7_conciliacao_bancaria
-- Aplicado via mcp__supabase__apply_migration em 2026-05-25

-- Cabeçalho do extrato importado
CREATE TABLE extratos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conta_id uuid REFERENCES contas(id) ON DELETE SET NULL,
  nome_arquivo text NOT NULL,
  banco text,
  data_inicio date,
  data_fim date,
  total_linhas int DEFAULT 0,
  linhas_conciliadas int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Linhas do extrato bancário
CREATE TABLE linhas_extrato (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  extrato_id uuid NOT NULL REFERENCES extratos(id) ON DELETE CASCADE,
  data date NOT NULL,
  descricao text NOT NULL,
  valor numeric(15,2) NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('credito', 'debito')),
  saldo numeric(15,2),
  status text DEFAULT 'pendente' CHECK (status IN ('pendente', 'conciliado', 'ignorado')),
  transacao_id uuid REFERENCES transacoes(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE extratos ENABLE ROW LEVEL SECURITY;
ALTER TABLE linhas_extrato ENABLE ROW LEVEL SECURITY;

CREATE POLICY "extratos_select" ON extratos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "extratos_insert" ON extratos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "extratos_update" ON extratos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "extratos_delete" ON extratos FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "linhas_select" ON linhas_extrato FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "linhas_insert" ON linhas_extrato FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "linhas_update" ON linhas_extrato FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "linhas_delete" ON linhas_extrato FOR DELETE USING (auth.uid() = user_id);

-- Migration: m9_calendario_eventos
-- Aplicado via mcp__supabase__apply_migration em 2026-05-25

CREATE TABLE eventos (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  descricao text,
  data date NOT NULL,
  hora time,
  tipo text DEFAULT 'manual' CHECK (tipo IN ('manual', 'fatura', 'folha', 'gst_qst', 'fiscal', 'reuniao')),
  cor text DEFAULT '#6366f1',
  lembrete_enviado boolean DEFAULT false,
  lembrete_dias int DEFAULT 3,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE eventos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "eventos_select" ON eventos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "eventos_insert" ON eventos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "eventos_update" ON eventos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "eventos_delete" ON eventos FOR DELETE USING (auth.uid() = user_id);

-- Migration: m10_empresas_tarefas
-- Aplicado via mcp__supabase__apply_migration em 2026-05-25

CREATE TABLE empresas (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  neq text,
  gst_number text,
  qst_number text,
  endereco text,
  cidade text,
  provincia text DEFAULT 'QC',
  cep text,
  pais text DEFAULT 'CA',
  telefone text,
  email text,
  setor text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE empresa_membros (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text DEFAULT 'admin' CHECK (role IN ('admin', 'contador', 'funcionario', 'leitura')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (empresa_id, user_id)
);

CREATE TABLE tarefas (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  descricao text,
  status text DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluido')),
  prioridade text DEFAULT 'media' CHECK (prioridade IN ('baixa', 'media', 'alta')),
  data_vencimento date,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE empresa_membros ENABLE ROW LEVEL SECURITY;
ALTER TABLE tarefas ENABLE ROW LEVEL SECURITY;

-- Políticas omitidas aqui por brevidade (ver migration m10_empresas_tarefas)

-- Categorias padrão globais (user_id NULL)
INSERT INTO categorias (nome, tipo, cor) VALUES
  ('Ventes / Vendas', 'receita', '#22c55e'),
  ('Services / Serviços', 'receita', '#3b82f6'),
  ('Autres revenus / Outras Receitas', 'receita', '#a855f7'),
  ('Loyer / Aluguel', 'despesa', '#ef4444'),
  ('Salaires / Salários', 'despesa', '#f97316'),
  ('Fournisseurs / Fornecedores', 'despesa', '#eab308'),
  ('Impôts / Impostos', 'despesa', '#ec4899'),
  ('Autres dépenses / Outras Despesas', 'despesa', '#64748b');
