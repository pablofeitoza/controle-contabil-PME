'use client'

import Link from 'next/link'
import FluxoCaixaWrapper from './FluxoCaixaWrapper'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { PontoFluxo, ProjecaoCaixa } from '@/types'
import type { FaturaVencida, ContaSaldo, VencimentoFiscal } from '@/app/(dashboard)/dashboard/page'

const fmt = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)

function Variacao({ pct, inverso = false }: { pct: number | null; inverso?: boolean }) {
  if (pct === null) return null
  const positivo = inverso ? pct < 0 : pct >= 0
  const cor = positivo ? 'var(--success)' : 'var(--danger)'
  return (
    <span className="text-xs font-medium flex items-center gap-0.5" style={{ color: cor }}>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        {positivo
          ? <polyline points="18 15 12 9 6 15" />
          : <polyline points="6 9 12 15 18 9" />}
      </svg>
      {Math.abs(pct).toFixed(1)}%
    </span>
  )
}

interface EntradaResumida {
  id: string
  descricao: string
  valor: number
  tipo: 'receita' | 'despesa'
  data: string
  status: 'efetivado' | 'pendente'
  _origem: 'manual' | 'despesa' | 'folha'
}

interface DashboardClientProps {
  email: string | undefined
  saldoTotal: number
  receitasMes: number
  despesasMes: number
  resultadoMes: number
  margemMes: number
  varReceitas: number | null
  varDespesas: number | null
  dadosGrafico: PontoFluxo[]
  projecao: ProjecaoCaixa
  ultimasEntradas: EntradaResumida[]
  alertaSaldoBaixo: boolean
  contasSaldo: ContaSaldo[]
  faturasVencidas: FaturaVencida[]
  totalVencido: number
  faturasAbertas: FaturaVencida[]
  vencimentosFiscais: VencimentoFiscal[]
}

export default function DashboardClient({
  email,
  saldoTotal,
  receitasMes,
  despesasMes,
  resultadoMes,
  margemMes,
  varReceitas,
  varDespesas,
  dadosGrafico,
  projecao,
  ultimasEntradas,
  alertaSaldoBaixo,
  contasSaldo,
  faturasVencidas,
  totalVencido,
  faturasAbertas,
  vencimentosFiscais,
}: DashboardClientProps) {
  const { t, lang } = useLanguage()

  const fmtData = (d: string) =>
    new Date(d + 'T00:00:00').toLocaleDateString(
      lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
    )

  const diasLabels = lang === 'en'
    ? ['30 days', '60 days', '90 days']
    : lang === 'pt'
    ? ['30 dias', '60 dias', '90 dias']
    : ['30 jours', '60 jours', '90 jours']

  const tipoContaLabel = (tipo: string) => {
    const map: Record<string, Record<string, string>> = {
      corrente:  { fr: 'Chèques',  en: 'Chequing', pt: 'Corrente' },
      poupanca:  { fr: 'Épargne',  en: 'Savings',  pt: 'Poupança' },
      caixa:     { fr: 'Caisse',   en: 'Cash',     pt: 'Caixa'    },
    }
    return map[tipo]?.[lang] ?? tipo
  }

  return (
    <div className="space-y-6">
      {/* Saudação */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
          {t(tx.dashboard.greeting)}, {email?.split('@')[0]} 👋
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
          {t(tx.dashboard.subtitle)}
        </p>
      </div>

      {/* Alertas */}
      {faturasVencidas.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl"
          style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)', color: 'var(--danger)' }}>
          <div className="flex items-center gap-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <p className="text-sm font-medium">
              {faturasVencidas.length} {lang === 'en' ? 'overdue invoice' : lang === 'pt' ? 'fatura vencida' : 'facture en retard'}{faturasVencidas.length > 1 ? 's' : ''}
              {' '}—{' '}
              <strong>{fmt(totalVencido)}</strong>
              {' '}{lang === 'en' ? 'outstanding' : lang === 'pt' ? 'em aberto' : 'à recevoir'}
            </p>
          </div>
          <Link href="/dashboard/faturas" className="text-xs font-semibold px-3 py-1.5 rounded-lg flex-none"
            style={{ background: 'color-mix(in srgb, var(--danger) 15%, transparent)', color: 'var(--danger)' }}>
            {lang === 'en' ? 'View' : lang === 'pt' ? 'Ver' : 'Voir'}
          </Link>
        </div>
      )}

      {alertaSaldoBaixo && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
          style={{ background: 'color-mix(in srgb, var(--warning) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--warning) 30%, transparent)', color: 'var(--warning)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          <p className="text-sm font-medium">{t(tx.dashboard.lowBalance)}</p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Saldo */}
        <div className="rounded-xl p-5 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.dashboard.balance)}</p>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            </div>
          </div>
          <p className="text-2xl font-bold" style={{ color: saldoTotal >= 0 ? 'var(--foreground)' : 'var(--danger)' }}>{fmt(saldoTotal)}</p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {lang === 'en' ? 'All accounts' : lang === 'pt' ? 'Todas as contas' : 'Toutes les comptes'}
          </p>
        </div>

        {/* Receitas */}
        <div className="rounded-xl p-5 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.dashboard.revenue)}</p>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--success) 12%, transparent)', color: 'var(--success)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
            </div>
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--success)' }}>{fmt(receitasMes)}</p>
          <div className="flex items-center gap-1.5">
            <Variacao pct={varReceitas} />
            {varReceitas !== null && (
              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                {lang === 'en' ? 'vs last month' : lang === 'pt' ? 'vs mês ant.' : 'vs mois préc.'}
              </span>
            )}
          </div>
        </div>

        {/* Despesas */}
        <div className="rounded-xl p-5 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.dashboard.expenses)}</p>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
            </div>
          </div>
          <p className="text-2xl font-bold" style={{ color: 'var(--danger)' }}>{fmt(despesasMes)}</p>
          <div className="flex items-center gap-1.5">
            <Variacao pct={varDespesas} inverso />
            {varDespesas !== null && (
              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                {lang === 'en' ? 'vs last month' : lang === 'pt' ? 'vs mês ant.' : 'vs mois préc.'}
              </span>
            )}
          </div>
        </div>

        {/* Resultado + Margem */}
        <div className="rounded-xl p-5 space-y-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t(tx.dashboard.net)}</p>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `color-mix(in srgb, ${resultadoMes >= 0 ? 'var(--success)' : 'var(--danger)'} 12%, transparent)`, color: resultadoMes >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </div>
          </div>
          <p className="text-2xl font-bold" style={{ color: resultadoMes >= 0 ? 'var(--success)' : 'var(--danger)' }}>{fmt(resultadoMes)}</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--card-border)' }}>
              <div className="h-full rounded-full transition-all" style={{
                width: `${Math.min(Math.max(margemMes, 0), 100)}%`,
                background: margemMes >= 20 ? 'var(--success)' : margemMes >= 0 ? 'var(--warning)' : 'var(--danger)',
              }} />
            </div>
            <span className="text-xs font-semibold flex-none" style={{ color: margemMes >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              {margemMes.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Gráfico + Projeção */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--foreground)' }}>{t(tx.dashboard.cashflow)}</h2>
          <FluxoCaixaWrapper dados={dadosGrafico} />
        </div>

        <div className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.dashboard.projection)}</h2>
          {([
            { label: diasLabels[0], valor: projecao.dias30 },
            { label: diasLabels[1], valor: projecao.dias60 },
            { label: diasLabels[2], valor: projecao.dias90 },
          ]).map((p) => (
            <div key={p.label} className="flex items-center justify-between py-3" style={{ borderBottom: '1px solid var(--card-border)' }}>
              <span className="text-sm" style={{ color: 'var(--muted)' }}>{p.label}</span>
              <span className="text-sm font-bold" style={{ color: p.valor >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {p.valor >= 0 ? '+' : ''}{fmt(p.valor)}
              </span>
            </div>
          ))}
          <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.dashboard.projectionNote)}</p>
        </div>
      </div>

      {/* Saldo por conta + Vencimentos fiscais */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Saldo por conta */}
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          <div className="px-5 py-4" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {lang === 'en' ? 'Account Balances' : lang === 'pt' ? 'Saldo por Conta' : 'Solde par compte'}
            </h2>
          </div>
          <div style={{ background: 'var(--card-bg)' }}>
            {contasSaldo.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm" style={{ color: 'var(--muted)' }}>
                  <Link href="/dashboard/contas" style={{ color: 'var(--accent)' }}>
                    {lang === 'en' ? 'Add a bank account' : lang === 'pt' ? 'Adicionar uma conta' : 'Ajouter un compte'}
                  </Link>
                </p>
              </div>
            ) : (
              contasSaldo.map((conta, i) => (
                <div key={conta.id} className="flex items-center justify-between px-5 py-3.5"
                  style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{conta.nome}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>{tipoContaLabel(conta.tipo)}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold" style={{ color: conta.saldo >= 0 ? 'var(--foreground)' : 'var(--danger)' }}>
                    {fmt(conta.saldo)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Vencimentos fiscais */}
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          <div className="px-5 py-4" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {lang === 'en' ? 'Upcoming Tax Deadlines' : lang === 'pt' ? 'Vencimentos Fiscais' : 'Échéances fiscales'}
            </h2>
          </div>
          <div style={{ background: 'var(--card-bg)' }}>
            {vencimentosFiscais.map((v, i) => {
              const urgente = v.diasRestantes <= 30
              const proximo = v.diasRestantes <= 60
              const cor = urgente ? 'var(--danger)' : proximo ? 'var(--warning)' : 'var(--success)'
              return (
                <div key={v.data} className="flex items-center justify-between px-5 py-3.5"
                  style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `color-mix(in srgb, ${cor} 12%, transparent)`, color: cor }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{v.label}</p>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>{fmtData(v.data)}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded-lg" style={{ background: `color-mix(in srgb, ${cor} 12%, transparent)`, color: cor }}>
                    {v.diasRestantes === 0
                      ? (lang === 'en' ? 'Today' : lang === 'pt' ? 'Hoje' : "Auj.")
                      : `${v.diasRestantes}d`}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Faturas abertas (a receber) */}
      {faturasAbertas.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
          <div className="flex items-center justify-between px-6 py-4" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {lang === 'en' ? 'Awaiting Payment' : lang === 'pt' ? 'Aguardando Pagamento' : 'En attente de paiement'}
            </h2>
            <Link href="/dashboard/faturas" className="text-sm font-medium" style={{ color: 'var(--accent)' }}>
              {t(tx.dashboard.seeAll)}
            </Link>
          </div>
          <div style={{ background: 'var(--card-bg)' }}>
            {faturasAbertas.map((f, i) => (
              <div key={f.id} className="flex items-center justify-between px-6 py-3.5"
                style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{f.cliente_nome} — {f.numero}</p>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      {lang === 'en' ? 'Due' : lang === 'pt' ? 'Vence' : 'Échéance'} {fmtData(f.data_vencimento)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold" style={{ color: 'var(--accent)' }}>{fmt(f.total)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Últimas entradas */}
      <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between px-6 py-4" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
          <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.dashboard.recentTx)}</h2>
          <Link href="/dashboard/transacoes" className="text-sm font-medium" style={{ color: 'var(--accent)' }}>
            {t(tx.dashboard.seeAll)}
          </Link>
        </div>

        {ultimasEntradas.length === 0 ? (
          <div className="p-8 text-center" style={{ background: 'var(--card-bg)' }}>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {t(tx.dashboard.noTx)}{' '}
              <Link href="/dashboard/transacoes" style={{ color: 'var(--accent)' }}>{t(tx.dashboard.addFirst)}</Link>
            </p>
          </div>
        ) : (
          <div style={{ background: 'var(--card-bg)' }}>
            {ultimasEntradas.map((entry, i) => (
              <div key={entry.id} className="flex items-center justify-between px-6 py-3.5"
                style={{ borderTop: i > 0 ? '1px solid var(--card-border)' : undefined }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
                    background: entry.tipo === 'receita' ? 'color-mix(in srgb, var(--success) 12%, transparent)' : 'color-mix(in srgb, var(--danger) 12%, transparent)',
                    color: entry.tipo === 'receita' ? 'var(--success)' : 'var(--danger)',
                  }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      {entry.tipo === 'receita' ? <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/> : <polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/>}
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      {entry._origem === 'despesa' && (
                        <span className="text-xs px-1.5 py-0.5 rounded font-medium" style={{ background: 'color-mix(in srgb, var(--warning) 15%, transparent)', color: 'var(--warning)', fontSize: 10 }}>
                          {t(tx.transactions.depBadge)}
                        </span>
                      )}
                      {entry._origem === 'folha' && (
                        <span className="text-xs px-1.5 py-0.5 rounded font-medium" style={{ background: 'color-mix(in srgb, #8b5cf6 15%, transparent)', color: '#8b5cf6', fontSize: 10 }}>
                          {t(tx.transactions.payBadge)}
                        </span>
                      )}
                      <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{entry.descricao}</p>
                    </div>
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      {fmtData(entry.data)}
                      {entry.status === 'pendente' && ` · ${t(tx.status.pending)}`}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold" style={{ color: entry.tipo === 'receita' ? 'var(--success)' : 'var(--danger)' }}>
                  {entry.tipo === 'receita' ? '+' : '-'}{fmt(entry.valor)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
