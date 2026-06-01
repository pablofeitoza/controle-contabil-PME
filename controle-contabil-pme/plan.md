# Plano de Implementação — Controle Contábil PME

Cada milestone é um incremento entregável e testável antes de avançar para o próximo.

---

## Milestone 1 — Fundação & Autenticação ✅

**Objetivo**: App funcional com login, rotas protegidas e layout base.

- [x] Configurar Supabase Auth (email/senha) via `@supabase/ssr`
- [x] Páginas: `/login`, `/register`, `/forgot-password`
- [x] `src/proxy.ts` para proteger rotas (Next.js 16 — renomeado de middleware)
- [x] Layout base: Sidebar + Header + área de conteúdo
- [x] Design tokens no `globals.css` (light/dark mode via CSS vars)
- [x] Metadata e favicon customizados (`FinControl PME`)
- [x] `page.tsx` redireciona `/` → `/dashboard`
- [x] Server Actions: `login`, `register`, `logout`, `forgotPassword`
- [x] Dashboard placeholder com 4 cards de resumo

**Nota técnica**: Next.js 16 usa `proxy.ts` (não `middleware.ts`). Função exportada deve se chamar `proxy`.

**Entrega**: Usuário consegue criar conta, fazer login e ver layout com menu.

---

## Milestone 2 — Dashboard & Transações (Core Financeiro) ✅

**Objetivo**: Coração do app — registrar e visualizar movimentações financeiras.

- [x] Schema: `contas`, `categorias`, `transacoes` + RLS por `user_id` (migration aplicada)
- [x] CRUD de Contas (`/dashboard/contas`) — cards com saldo real calculado
- [x] CRUD de Transações (`/dashboard/transacoes`) — tabela com filtros, busca, modal
- [x] Categorias padrão globais (FR/EN) populadas no banco
- [x] Dashboard com cards reais: Saldo Total, Receitas, Despesas, Resultado
- [x] Gráfico de fluxo de caixa — barras por semana (recharts, lazy load)
- [x] Projeção de caixa 30/60/90 dias (transações pendentes)
- [x] Filtros: tipo (receita/despesa), status, busca por descrição
- [x] Alerta visual saldo < $500
- [x] Lista de últimas transações no dashboard

**Notas técnicas**:
- `dynamic({ ssr: false })` só pode ser usado em Client Components (Next.js 16)
- URL Supabase: `.supabase.co` (não `.supabase.com`)
- Anon key JWT funciona melhor com `@supabase/ssr` do que a publishable key

**Entrega**: Usuário registra e visualiza todas as movimentações financeiras.

---

## Milestone 3 — Faturas & Cobranças ✅

**Objetivo**: Emitir faturas profissionais com impostos canadenses e enviar por e-mail.

- [x] Schema: `clientes`, `faturas`, `itens_fatura` + RLS
- [x] CRUD de Clientes (`/dashboard/clientes`)
- [x] Criação de fatura com itens, desconto, GST (5%) e QST (9,975%) calculados ao vivo
- [x] Preview e PDF da fatura (página `/imprimir` + Ctrl+P do browser)
- [x] Envio de fatura por e-mail via Resend (requer `RESEND_API_KEY` no `.env.local`)
- [x] Status da fatura: rascunho, enviada, paga, vencida
- [x] Lista de inadimplentes com filtro de atraso (7, 15, 30 dias)
- [ ] Envio de lembrete de cobrança automático via Resend (M8 — Automações)

**Notas técnicas**:
- Numeração automática: `FAT-YYYY-NNN` por usuário
- Edição disponível apenas para faturas em rascunho
- `itens_fatura` protegido por RLS via JOIN com `faturas` (sem `user_id` direto)
- Validação Zod em todas as Server Actions (clientes, faturas, itens)

**Entrega**: Usuário emite, envia e acompanha faturas com cálculo fiscal correto.

---

## Milestone 4 — Despesas & Reembolsos ✅

**Objetivo**: Controlar despesas operacionais e reembolsos de funcionários.

- [x] Schema: `funcionarios`, `despesas`, `reembolsos`, `recibos`
- [x] Cadastro de funcionários
- [x] Registro de despesas fixas (aluguel, internet, software, seguros)
- [x] Registro de quilometragem (padrão CRA: km × taxa)
- [x] Upload de foto de recibo (Supabase Storage)
- [x] Fluxo de aprovação de reembolso (pendente → aprovado / rejeitado)
- [ ] Categorização automática por IA (usando padrão de descrição/fornecedor)

**Entrega**: Usuário controla todas as despesas e processa reembolsos com comprovante.

---

## Milestone 5 — Folha de Pagamento ✅

**Objetivo**: Visibilidade do custo real de cada funcionário.

- [x] Schema: `pagamentos` + RLS (QPP, EI, QPIP, FSS)
- [x] Custo total por funcionário: salário bruto + encargos empregador
- [x] Cálculo automático QPP 6.4%, EI 1.834%, QPIP 0.692%, FSS 4.26% (Quebec 2025)
- [x] Histórico de pagamentos por período com filtro de mês
- [x] CRUD de pagamentos com modal (criar, editar, excluir)
- [x] Cards de resumo: custo total, funcionários ativos, pago, pendente
- [ ] Integração com Wagepoint (M8+)
- [ ] Geração de resumo T4 (M6 — Relatórios)

**Entrega**: Usuário sabe o custo exato da equipe e mantém histórico de pagamentos.

---

## Milestone 6 — Relatórios & Fiscal ✅

**Objetivo**: Relatórios prontos para o contador e para Revenu Québec.

- [x] Relatório de Lucro e Perda (P&L) por período com breakdown por categoria
- [x] Relatório GST/QST formatado para Revenu Québec (ITC/ITR, líquido a pagar)
- [x] Resumo de Folha de Pagamento por período (T4-like)
- [x] Filtros de período: mês, T1, T2, ano e datas customizadas
- [x] Exportação CSV: P&L, GST/QST, Folha, QuickBooks
- [x] Envio de relatório mensal por e-mail via Resend (HTML responsivo)
- [ ] Relatório mensal automático agendado (M8 — Automações)
- [ ] Exportação PDF (via Ctrl+P do browser — M10)

**Entrega**: Usuário gera e exporta todos os relatórios fiscais e contábeis.

---

## Milestone 7 — Conciliação Bancária ✅

**Objetivo**: Importar extratos e reconciliar automaticamente.

- [x] Importação de extrato bancário via CSV (manual) — suporte RBC, TD, BMO, Desjardins, BNC, CIBC
- [x] Matching automático: extrato ↔ transação cadastrada (data + valor + tipo)
- [x] Interface de revisão: filtros por status, Ignorer, Réouvrir, Criar transação da linha
- [x] Histórico de extratos importados com barra de progresso de conciliação
- [x] Categorias e contas vinculadas ao criar transação da linha
- [ ] Integração Flinks para importação automática (M8+)
- [ ] Categorização de despesas por IA (M8)

**Notas técnicas**:
- Upload de arquivo via API route (`/api/conciliacao/importar`) — Server Actions com File conflitam com middleware Supabase no Next.js 16
- `type="button"` + `onClick` para evitar native form submit que ignora React handlers
- `useEffect` auto-carrega linhas ao trocar para aba "Revisar"
- CSV parser detecta separador (`,`/`;`), múltiplos formatos de data, colunas Debit/Credit separadas ou Amount único

**Entrega**: Usuário importa extrato CSV e reconcilia o banco sem planilhas manuais.

---

## Milestone 8 — Captura de Recibo com IA & Assistente & Automações ✅

**Objetivo**: Eliminar entrada manual — IA captura, categoriza e registra; assistente responde perguntas sobre os dados reais.

### 8a — Captura de Recibo com IA (Claude Vision) ✅
- [x] Botão "IA" (câmera) na página de Despesas, ao lado do botão de nova despesa
- [x] Upload de imagem (JPG, PNG, GIF, WebP) via celular, tablet ou desktop (drag & drop ou clique)
- [x] `POST /api/despesas/ocr` — Claude Haiku extrai: fornecedor, valor, data, GST, QST, categoria sugerida
- [x] Formulário de despesa pré-preenchido — usuário confirma em 1 toque (badge "pré-preenchido via IA")
- [ ] Histórico de recibos capturados vinculado à despesa (M8 futuro)

### 8b — Assistente IA (Chat FR/EN) ✅
- [x] Chat FR/EN com streaming via `POST /api/assistente/chat` (claude-sonnet-4-6)
- [x] Página `/dashboard/assistente` com UI de chat completa (sugestões, avatares, markdown inline)
- [x] Contexto real: transações, faturas, funcionários, despesas, folha de pagamento do usuário
- [x] Sugestões pré-definidas em FR/EN para onboarding rápido

### 8c — Automações ✅
- [x] Página `/dashboard/automacoes` com alertas calculados em tempo real:
  - Saldo negativo ou baixo (< $500)
  - Faturas vencidas (status "enviada" + data_vencimento passada)
  - Faturas vencendo em 7 dias
  - Reembolsos aprovados pendentes de pagamento
  - Vencimento GST/QST trimestral ≤ 30 dias
  - Ratio despesas > 80% das receitas do mês
- [x] Disparo manual do relatório mensal por e-mail (P&L + GST/QST) via Resend
- [ ] Automação de lembrete de cobrança automático (M9)
- [ ] Relatório mensal agendado automático (M9)
- [ ] Exportação QuickBooks Online (OAuth 2.0 Intuit — requer aprovação ~2–4 semanas)

**Notas técnicas**:
- `ANTHROPIC_API_KEY` obrigatório no `.env.local`
- Claude Haiku para OCR (~$0.001–$0.003/imagem), claude-sonnet-4-6 para o assistente
- Joins Supabase retornam array — cast para `unknown` antes do tipo customizado
- Streaming SSE via `ReadableStream` nativo no Next.js 16

**Entrega**: Usuário fotografa recibo → despesa pré-preenchida. Assistente responde perguntas financeiras em FR/EN com dados reais. Dashboard de alertas inteligentes com relatório por e-mail.

---

## Milestone 9 — Calendário & Notificações ✅

**Objetivo**: Nunca perder um vencimento fiscal ou data de payroll.

- [x] Calendário visual mensal interativo (`/dashboard/calendario`)
- [x] Eventos auto-gerados: faturas vencendo, pagamentos de folha pendentes, remessas GST/QST trimestrais (T1–T4 Quebec)
- [x] Criação e edição de eventos manuais (tipos: manual, reunião, fiscal, fatura, folha, GST/QST)
- [x] Notificações in-app — badge no Header (faturas vencidas + eventos próximos em 7 dias), link direto ao calendário
- [x] Lembrete por e-mail para qualquer evento via `POST /api/calendario/lembrete` (Resend)
- [x] Datas de remessa GST/QST marcadas automaticamente (Apr 30, Jul 31, Oct 31, Jan 31)
- [ ] Integração Google Calendar bidirecional (OAuth 2.0 — M10)
- [ ] Lembretes automáticos agendados (M10)

**Notas técnicas**:
- Tabela `eventos` no Supabase + RLS por user_id
- Eventos auto-gerados calculados server-side na page, não persistidos no banco
- Janela de exibição: 3 meses passados + 6 meses futuros
- Header é Server Component — badge calculado em tempo real a cada request

**Entrega**: Usuário tem visão completa de obrigações fiscais, faturas e folha no calendário, com lembretes por e-mail e badge de alertas no header.

---

## Milestone 10 — Multi-empresa, Permissões & Landing Page ✅

**Objetivo**: Produto completo e pronto para aquisição de clientes.

- [x] Schema: `empresas`, `empresa_membros`, `tarefas` + RLS
- [x] Suporte a múltiplas empresas por conta de usuário (`/dashboard/empresa`)
- [x] Troca rápida entre empresas — EmpresaSwitcher no Sidebar (cookie `empresa_ativa_id`)
- [x] Perfis de permissão: admin, contador, funcionário, somente leitura (UI + banco)
- [x] Kanban de tarefas financeiras (`/dashboard/tarefas`) — 3 colunas, prioridade, vencimento
- [x] Landing Page pública em `/` — hero, features, pricing (Free/$29), CTA (redirect se logado)
- [x] Onboarding guiado para novos usuários (modal 2 etapas, aparece sem empresa)
- [x] `/dashboard/configuracoes` — conta, taxas fiscais QC 2025, integrações futuras
- [x] API `POST /api/empresa/trocar` — persiste empresa ativa em cookie

**Notas técnicas**:
- Landing page: SSR com redirect para `/dashboard` se usuário autenticado
- EmpresaAtiva: helper server-side `getEmpresaAtiva()` lê cookie + fallback para primeira empresa
- Sidebar convertido para aceitar `empresas[]` + `empresaAtiva` como props (Server Component → Client)
- Dashboard layout busca empresas em paralelo e injeta no Sidebar + OnboardingModal
- Kanban sem drag-and-drop (botões de mover) — sem dependência externa

**Entrega**: Produto completo com landing page, onboarding, multi-empresa e kanban. Pronto para primeiros clientes.

---

## Status Atual

| Milestone | Status |
|-----------|--------|
| M1 — Fundação & Auth | ✅ Concluído |
| M2 — Dashboard & Transações | ✅ Concluído |
| M3 — Faturas & Cobranças | ✅ Concluído |
| M4 — Despesas & Reembolsos | ✅ Concluído |
| M5 — Folha de Pagamento | ✅ Concluído |
| M6 — Relatórios & Fiscal | ✅ Concluído |
| M7 — Conciliação Bancária | ✅ Concluído |
| M8 — Assistente IA & Automações | ✅ Concluído |
| M9 — Calendário & Notificações | ✅ Concluído |
| M10 — Multi-empresa & Landing Page | ✅ Concluído |
