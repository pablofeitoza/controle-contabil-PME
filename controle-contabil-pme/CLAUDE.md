@AGENTS.md

# Controle Contábil PME

Sistema de controle financeiro e contábil para pequenas e médias empresas no Quebec, Canadá. Centraliza fluxo de caixa, faturas, folha de pagamento, despesas e obrigações fiscais (GST/QST) em um único app, reduzindo a necessidade de funcionários dedicados à entrada de dados.

## Stack

- **Framework**: Next.js 16.2.6 com App Router e TypeScript
- **UI**: React 19 + Tailwind CSS v4
- **Backend/DB**: Supabase (PostgreSQL + Auth + Storage + Realtime)
- **Email**: Resend (transacional e automações)
- **Hospedagem**: Vercel
- **Integrações futuras**: QuickBooks, Flinks (banco), Wagepoint (payroll), Stripe/Square, Google Calendar

## Design

Interface limpa, foco em produtividade, dark mode disponível. Referência visual: **Syncore Premium SaaS Template** (land-book.com). Menu lateral fixo, cards de resumo no dashboard, tipografia clara.

## Idioma da Interface

O app é **bilíngue FR/EN** (francês e inglês) — contexto Quebec, Canadá. Código e comentários em **português**.

## Comandos

```bash
# Rodar sempre dentro de controle-contabil-pme/
npm run dev    # http://localhost:3000
npm run build
npm run lint
```

## Estrutura de Pastas

```
src/
  app/
    (auth)/        # login, register, recuperação de senha
    (dashboard)/   # área protegida: dashboard, transações, faturas, etc.
    api/           # route handlers Next.js
  components/
    ui/            # componentes base (Button, Input, Modal, etc.)
    layout/        # Sidebar, Header, Footer
    dashboard/     # cards, gráficos
    invoices/      # geração e listagem de faturas
  lib/
    supabase.ts    # browser client
    supabase-server.ts  # server client (com cookies)
    schema.sql     # definição completa do banco
  hooks/           # custom hooks React
  types/           # tipos TypeScript globais
```

## Banco de Dados (Supabase)

**Projeto**: `Controle Contabil PME` — ID: `gkajozlevpscoipwsfjb` — Região: us-east-2

### Tabelas atuais

**`contas`** — contas bancárias e caixas
- `id` (uuid), `nome`, `tipo` (corrente | poupanca | caixa), `saldo_inicial` (numeric 15,2), `created_at`

**`categorias`** — categorias de receitas/despesas
- `id`, `nome`, `tipo` (receita | despesa), `cor` (hex), `created_at`
- Pré-populada com 8 categorias: Vendas, Serviços, Outras Receitas, Aluguel, Salários, Fornecedores, Impostos, Outras Despesas

**`transacoes`** — lançamentos financeiros
- `id`, `descricao`, `valor`, `tipo` (receita | despesa), `data`, `categoria_id` (FK), `conta_id` (FK), `status` (efetivado | pendente), `observacao`, `created_at`

### Tabelas planejadas

`empresas`, `usuarios`, `faturas`, `itens_fatura`, `funcionarios`, `reembolsos`, `recibos`, `alertas`, `configuracoes`

### Clientes Supabase

- **Browser**: `src/lib/supabase.ts` → `createClient()` via `createBrowserClient`
- **Server**: `src/lib/supabase-server.ts` → `createClient()` async, usa `createServerClient` + `await cookies()`

## Convenções Next.js 16

- **Proxy** (proteção de rotas): `src/proxy.ts` — função exportada deve se chamar `proxy`, não `middleware`. O arquivo `middleware.ts` está **depreciado** nesta versão.
- **Server Actions**: em `src/lib/actions/` — assíncrono, `'use server'` no topo
- **Cookies**: `await cookies()` (assíncrono no Next.js 15+)

## Variáveis de Ambiente

`.env.local` (nunca commitar):
```
NEXT_PUBLIC_SUPABASE_URL=https://gkajozlevpscoipwsfjb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...   # apenas server-side
RESEND_API_KEY=...
ANTHROPIC_API_KEY=...           # obrigatório para M8: OCR de recibos + Assistente IA
```

## Integrações MCP disponíveis

- `mcp__supabase__*` — gerenciar banco, aplicar migrations, executar SQL
- `mcp__github__*` — repositório `pablofeitoza/controle-contabil-PME`
- `mcp__resend__*` — emails transacionais e automações

## Funcionalidades Principais (visão geral)

1. **Fluxo de Caixa** — projeção 30/60/90 dias, alertas de saldo baixo
2. **Faturas** — emissão com GST/QST automático, envio por e-mail (Resend), controle de inadimplentes
3. **Conciliação Bancária** — importação de extrato (Flinks), categorização por IA
4. **Folha de Pagamento** — custo total por funcionário, integração Wagepoint, T4
5. **Despesas** — quilometragem (padrão CRA), reembolsos com foto de recibo
6. **Calendário Fiscal** — vencimentos GST/QST, payroll, integração Google Calendar
7. **Assistente IA** — Claude FR/EN respondendo perguntas sobre os dados reais da empresa
8. **Relatórios** — GST/QST (Revenu Québec), P&L, balanço, exportação QuickBooks
9. **Automações** — lembretes de cobrança, categorização automática, relatório mensal por e-mail
10. **Multi-empresa** — suporte a múltiplos CNPJs/empresas por usuário

## Convenções de Código

- Componentes em PascalCase, arquivos em kebab-case
- Tailwind v4 para estilização — sem CSS modules
- Dados fiscais canadenses: GST 5%, QST 9,975%
- Valores monetários sempre em `number` com 2 casas decimais (numeric 15,2 no banco)
- Datas no formato ISO (YYYY-MM-DD) internamente, exibir em formato local (DD/MM/YYYY ou MM/DD/YYYY conforme idioma)
