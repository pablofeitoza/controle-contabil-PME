'use client'

import { useState, useTransition, useRef } from 'react'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import { salvarConfigAutomacoes } from '@/lib/actions/automacoes'

interface FaturaVencida { numero: string; total: number; clienteNome: string }
interface FaturaVencendo { numero: string; total: number }
interface Reembolso { valor: number }

interface ConfigAutomacoes {
  email_notificacao: string | null
  lembrete_fatura_ativo: boolean
  lembrete_fatura_dias: number
  relatorio_mensal_ativo: boolean
  alerta_saldo_ativo: boolean
  alerta_saldo_limite: number
}

interface AutomacoesClientProps {
  emailUsuario: string
  saldoTotal: number
  faturasVencidas: FaturaVencida[]
  faturasVencendo: FaturaVencendo[]
  reembolsosPendentes: Reembolso[]
  diasGST: number
  receitas: number
  despesasMes: number
  config: ConfigAutomacoes | null
}

interface Alerta {
  tipo: 'danger' | 'warning' | 'info'
  titulo: string
  descricao: string
  acao?: string
  href?: string
}

const COR = {
  danger:  { bg: 'color-mix(in srgb, var(--danger) 10%, transparent)',  border: 'color-mix(in srgb, var(--danger) 30%, transparent)',  color: 'var(--danger)' },
  warning: { bg: 'color-mix(in srgb, var(--warning) 10%, transparent)', border: 'color-mix(in srgb, var(--warning) 30%, transparent)', color: 'var(--warning)' },
  info:    { bg: 'color-mix(in srgb, var(--accent) 8%, transparent)',   border: 'color-mix(in srgb, var(--accent) 25%, transparent)',  color: 'var(--accent)' },
}

const ICONE = {
  danger:  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
  warning: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  info:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      style={{
        position: 'relative', flexShrink: 0, width: 44, height: 24,
        borderRadius: 12, border: 'none', cursor: 'pointer', padding: 0,
        background: checked ? 'var(--accent)' : '#52525b',
        transition: 'background 0.2s',
        outline: '2px solid ' + (checked ? 'transparent' : '#71717a'),
      }}
    >
      <span style={{
        position: 'absolute', top: 2, left: 2, width: 20, height: 20,
        borderRadius: '50%', background: '#ffffff',
        boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
        transition: 'transform 0.2s',
        transform: checked ? 'translateX(20px)' : 'translateX(0)',
      }} />
    </button>
  )
}

export default function AutomacoesClient({
  emailUsuario, saldoTotal, faturasVencidas, faturasVencendo, reembolsosPendentes,
  diasGST, receitas, despesasMes, config,
}: AutomacoesClientProps) {
  const { t, lang } = useLanguage()
  const [pending, startTransition] = useTransition()
  const [saveMsg, setSaveMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

  // Form state
  const [email, setEmail] = useState(config?.email_notificacao ?? emailUsuario)
  const [lembreteAtivo, setLembreteAtivo] = useState(config?.lembrete_fatura_ativo ?? false)
  const [lembreteDias, setLembreteDias] = useState(config?.lembrete_fatura_dias ?? 7)
  const [relatorioAtivo, setRelatorioAtivo] = useState(config?.relatorio_mensal_ativo ?? false)
  const [alertaAtivo, setAlertaAtivo] = useState(config?.alerta_saldo_ativo ?? false)
  const [alertaLimite, setAlertaLimite] = useState(config?.alerta_saldo_limite ?? 500)

  // Test states
  const [testando, setTestando] = useState<'lembretes' | 'relatorio' | 'alerta' | null>(null)
  const [testMsg, setTestMsg] = useState<Record<string, { tipo: 'ok' | 'erro'; texto: string }>>({})

  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const fmt = (v: number) => `$${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const mesInicio = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01` })()
  const mesFim = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()).padStart(2, '0')}` })()
  const mesNome = new Date().toLocaleString(locale, { month: 'long', year: 'numeric' })

  // Alerts
  const alertas: Alerta[] = []
  if (saldoTotal < 0) {
    alertas.push({ tipo: 'danger', titulo: t(tx.automations2.alertNegBal), descricao: `${t(tx.automations2.saldoTotal)}: ${fmt(saldoTotal)}. ${t(tx.automations2.alertNegBalDesc)}`, acao: t(tx.automations2.viewAccounts), href: '/dashboard/contas' })
  } else if (saldoTotal < 500) {
    alertas.push({ tipo: 'warning', titulo: t(tx.automations2.alertLowBal), descricao: `${t(tx.automations2.saldoTotal)}: ${fmt(saldoTotal)} — ${t(tx.automations2.alertLowBalDesc)}`, acao: t(tx.automations2.viewAccounts), href: '/dashboard/contas' })
  }
  if (faturasVencidas.length > 0) {
    const total = faturasVencidas.reduce((s, f) => s + f.total, 0)
    const nomes = faturasVencidas.slice(0, 3).map(f => `${f.numero}${f.clienteNome ? ` (${f.clienteNome})` : ''}`).join(', ')
    alertas.push({ tipo: 'danger', titulo: `${faturasVencidas.length} ${t(tx.automations2.alertOverdue)}`, descricao: `${t(tx.automations2.total)}: ${fmt(total)} — ${nomes}${faturasVencidas.length > 3 ? '...' : ''}`, acao: t(tx.automations2.viewInvoices), href: '/dashboard/faturas' })
  }
  if (faturasVencendo.length > 0) {
    const total = faturasVencendo.reduce((s, f) => s + f.total, 0)
    alertas.push({ tipo: 'warning', titulo: `${faturasVencendo.length} ${t(tx.automations2.alertDueSoon)}`, descricao: `${t(tx.automations2.totalReceivable)}: ${fmt(total)} — ${t(tx.automations2.alertDueSoonDesc)}`, acao: t(tx.automations2.viewInvoices), href: '/dashboard/faturas' })
  }
  if (reembolsosPendentes.length > 0) {
    const total = reembolsosPendentes.reduce((s, r) => s + r.valor, 0)
    alertas.push({ tipo: 'info', titulo: `${reembolsosPendentes.length} ${t(tx.automations2.alertReimb)}`, descricao: `${t(tx.automations2.total)}: ${fmt(total)} — ${t(tx.automations2.alertReimbDesc)}`, acao: t(tx.automations2.viewExpenses), href: '/dashboard/despesas' })
  }
  if (diasGST <= 30) {
    alertas.push({ tipo: 'warning', titulo: `${t(tx.automations2.alertGSTDue)} ${diasGST} ${t(tx.automations2.days)}`, descricao: t(tx.automations2.alertGSTDesc), acao: t(tx.automations2.viewReports), href: '/dashboard/relatorios' })
  }
  if (receitas > 0 && despesasMes > receitas) {
    alertas.push({ tipo: 'danger', titulo: t(tx.automations2.alertHighExp), descricao: `${t(tx.transactions.expenses)}: ${fmt(despesasMes)} / ${t(tx.transactions.revenue)}: ${fmt(receitas)}`, acao: t(tx.automations2.viewTransactions), href: '/dashboard/transacoes' })
  } else if (receitas > 0 && despesasMes > receitas * 0.8) {
    alertas.push({ tipo: 'warning', titulo: t(tx.automations2.alertHighRatio), descricao: `${((despesasMes / receitas) * 100).toFixed(0)}% ${t(tx.automations2.ofRevenue)}`, acao: t(tx.automations2.viewTransactions), href: '/dashboard/transacoes' })
  }

  function handleSalvar() {
    const fd = new FormData()
    fd.set('email_notificacao', email)
    fd.set('lembrete_fatura_ativo', String(lembreteAtivo))
    fd.set('lembrete_fatura_dias', String(lembreteDias))
    fd.set('relatorio_mensal_ativo', String(relatorioAtivo))
    fd.set('alerta_saldo_ativo', String(alertaAtivo))
    fd.set('alerta_saldo_limite', String(alertaLimite))

    startTransition(async () => {
      const result = await salvarConfigAutomacoes(null, fd)
      if (result?.error) setSaveMsg({ tipo: 'erro', texto: result.error })
      else setSaveMsg({ tipo: 'ok', texto: lang === 'fr' ? 'Configuration sauvegardée.' : lang === 'en' ? 'Configuration saved.' : 'Configuração salva.' })
      setTimeout(() => setSaveMsg(null), 3000)
    })
  }

  async function testar(rota: 'lembretes' | 'relatorio-mensal' | 'alerta-saldo', key: string) {
    setTestando(key as typeof testando)
    setTestMsg(prev => ({ ...prev, [key]: { tipo: 'ok', texto: '' } }))
    try {
      const body = rota === 'relatorio-mensal'
        ? { email, lang, inicio: mesInicio, fim: mesFim }
        : {}
      const res = await fetch(`/api/automacoes/${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (res.ok) {
        const enviados = json.enviados ?? (json.enviado ? 1 : json.success ? 1 : 0)
        setTestMsg(prev => ({
          ...prev,
          [key]: {
            tipo: 'ok',
            texto: lang === 'fr' ? `✓ Envoi réussi${enviados > 0 ? ` (${enviados})` : ''}` : lang === 'en' ? `✓ Sent successfully${enviados > 0 ? ` (${enviados})` : ''}` : `✓ Enviado${enviados > 0 ? ` (${enviados})` : ''}`,
          },
        }))
      } else {
        setTestMsg(prev => ({ ...prev, [key]: { tipo: 'erro', texto: json.error ?? 'Erro' } }))
      }
    } catch {
      setTestMsg(prev => ({ ...prev, [key]: { tipo: 'erro', texto: lang === 'fr' ? 'Erreur réseau' : lang === 'en' ? 'Network error' : 'Erro de rede' } }))
    } finally {
      setTestando(null)
    }
  }

  const input = 'w-full px-3 py-2 rounded-lg text-sm outline-none'
  const inputStyle = { background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }
  const labelStyle = { color: 'var(--muted)', fontSize: '12px' }

  const labelBtn = (key: string) => testando === key
    ? (lang === 'fr' ? 'Envoi...' : lang === 'en' ? 'Sending...' : 'Enviando...')
    : (lang === 'fr' ? 'Tester' : lang === 'en' ? 'Test now' : 'Testar agora')

  function TestMsg({ id }: { id: string }) {
    const msg = testMsg[id]
    if (!msg?.texto) return null
    return (
      <p className="text-xs px-2 py-1 rounded mt-2" style={{
        background: msg.tipo === 'ok' ? 'color-mix(in srgb, var(--success) 10%, transparent)' : 'color-mix(in srgb, var(--danger) 10%, transparent)',
        color: msg.tipo === 'ok' ? 'var(--success)' : 'var(--danger)',
      }}>
        {msg.texto}
      </p>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.automations2.title)}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{t(tx.automations2.subtitle)}</p>
      </div>

      {/* Alertas ativos */}
      <section>
        <h2 className="text-base font-semibold mb-3" style={{ color: 'var(--foreground)' }}>
          {t(tx.automations2.alertsSection)}
          <span className="ml-2 px-1.5 py-0.5 rounded text-xs" style={{ background: alertas.some(a => a.tipo === 'danger') ? 'color-mix(in srgb, var(--danger) 15%, transparent)' : 'color-mix(in srgb, var(--muted) 15%, transparent)', color: alertas.some(a => a.tipo === 'danger') ? 'var(--danger)' : 'var(--muted)' }}>
            {alertas.length}
          </span>
        </h2>
        {alertas.length === 0 ? (
          <div className="rounded-xl px-6 py-10 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3" style={{ background: 'color-mix(in srgb, var(--success) 12%, transparent)', color: 'var(--success)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{t(tx.automations2.allGood)}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{t(tx.automations2.noAlerts)}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alertas.map((a, i) => {
              const cores = COR[a.tipo]
              return (
                <div key={i} className="flex items-start gap-3 px-4 py-4 rounded-xl" style={{ background: cores.bg, border: `1px solid ${cores.border}` }}>
                  <span style={{ color: cores.color }} className="flex-none mt-0.5">{ICONE[a.tipo]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{ color: cores.color }}>{a.titulo}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--foreground)' }}>{a.descricao}</p>
                  </div>
                  {a.href && a.acao && (
                    <a href={a.href} className="flex-none text-xs font-medium px-3 py-1.5 rounded-lg whitespace-nowrap" style={{ background: cores.bg, border: `1px solid ${cores.border}`, color: cores.color }}>
                      {a.acao}
                    </a>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Automações configuráveis */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {lang === 'fr' ? 'Automations' : lang === 'en' ? 'Automations' : 'Automações'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              {lang === 'fr' ? 'Activez et configurez les envois automatiques par e-mail.' : lang === 'en' ? 'Enable and configure automatic email sending.' : 'Ative e configure os envios automáticos por e-mail.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSalvar}
            disabled={pending}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
            style={{ background: 'var(--accent)' }}
          >
            {pending
              ? (lang === 'fr' ? 'Sauvegarde...' : lang === 'en' ? 'Saving...' : 'Salvando...')
              : t(tx.common.save)}
          </button>
        </div>

        {saveMsg && (
          <p className="text-sm px-3 py-2 rounded-lg mb-4" style={{
            background: saveMsg.tipo === 'ok' ? 'color-mix(in srgb, var(--success) 10%, transparent)' : 'color-mix(in srgb, var(--danger) 10%, transparent)',
            color: saveMsg.tipo === 'ok' ? 'var(--success)' : 'var(--danger)',
          }}>
            {saveMsg.texto}
          </p>
        )}

        {/* E-mail de notificação */}
        <div className="rounded-xl p-5 mb-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                {lang === 'fr' ? 'E-mail de notification' : lang === 'en' ? 'Notification email' : 'E-mail de notificação'}
              </p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {lang === 'fr' ? 'Utilisé par toutes les automations ci-dessous' : lang === 'en' ? 'Used by all automations below' : 'Usado por todas as automações abaixo'}
              </p>
            </div>
          </div>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={input}
            style={inputStyle}
            placeholder="votre@email.com"
          />
        </div>

        <div className="space-y-4">
          {/* Lembrete fatura vencida */}
          <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none mt-0.5" style={{ background: lembreteAtivo ? 'color-mix(in srgb, var(--danger) 12%, transparent)' : 'color-mix(in srgb, var(--muted) 10%, transparent)', color: lembreteAtivo ? 'var(--danger)' : 'var(--muted)' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0"/></svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                    {lang === 'fr' ? 'Rappel de factures en retard' : lang === 'en' ? 'Overdue invoice reminder' : 'Lembrete de faturas vencidas'}
                  </p>
                  <Toggle checked={lembreteAtivo} onChange={setLembreteAtivo} />
                </div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {lang === 'fr'
                    ? 'Envoie un e-mail de rappel aux clients dont la facture est en retard depuis N jours.'
                    : lang === 'en'
                    ? 'Sends a reminder email to clients whose invoice is N days past due.'
                    : 'Envia um e-mail de lembrete para clientes com faturas vencidas há N dias.'}
                </p>
                {lembreteAtivo && (
                  <div className="mt-3 space-y-2">
                    <div>
                      <label className="block mb-1" style={labelStyle}>
                        {lang === 'fr' ? 'Envoyer après (jours en retard)' : lang === 'en' ? 'Send after (days overdue)' : 'Enviar após (dias de atraso)'}
                      </label>
                      <select value={lembreteDias} onChange={e => setLembreteDias(Number(e.target.value))} className={input} style={{ ...inputStyle, width: '160px' }}>
                        <option value={7}>7 {lang === 'fr' ? 'jours' : lang === 'en' ? 'days' : 'dias'}</option>
                        <option value={14}>14 {lang === 'fr' ? 'jours' : lang === 'en' ? 'days' : 'dias'}</option>
                        <option value={30}>30 {lang === 'fr' ? 'jours' : lang === 'en' ? 'days' : 'dias'}</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button type="button" onClick={() => testar('lembretes', 'lembretes')} disabled={testando === 'lembretes'} className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                        {labelBtn('lembretes')}
                      </button>
                      <TestMsg id="lembretes" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Relatório mensal */}
          <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none mt-0.5" style={{ background: relatorioAtivo ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'color-mix(in srgb, var(--muted) 10%, transparent)', color: relatorioAtivo ? 'var(--accent)' : 'var(--muted)' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                    {lang === 'fr' ? 'Rapport mensuel automatique' : lang === 'en' ? 'Automatic monthly report' : 'Relatório mensal automático'}
                  </p>
                  <Toggle checked={relatorioAtivo} onChange={setRelatorioAtivo} />
                </div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {lang === 'fr'
                    ? `Le rapport P&L + GST/QST est envoyé automatiquement le 1er de chaque mois. Période : ${mesNome}.`
                    : lang === 'en'
                    ? `The P&L + GST/QST report is sent automatically on the 1st of each month. Period: ${mesNome}.`
                    : `O relatório P&L + GST/QST é enviado automaticamente no 1º de cada mês. Período: ${mesNome}.`}
                </p>
                {relatorioAtivo && (
                  <div className="flex items-center gap-2 mt-3">
                    <button type="button" onClick={() => testar('relatorio-mensal', 'relatorio')} disabled={testando === 'relatorio'} className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                      {labelBtn('relatorio')}
                    </button>
                    <TestMsg id="relatorio" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Alerta saldo baixo */}
          <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none mt-0.5" style={{ background: alertaAtivo ? 'color-mix(in srgb, var(--warning) 12%, transparent)' : 'color-mix(in srgb, var(--muted) 10%, transparent)', color: alertaAtivo ? 'var(--warning)' : 'var(--muted)' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                    {lang === 'fr' ? 'Alerte solde bas' : lang === 'en' ? 'Low balance alert' : 'Alerta de saldo baixo'}
                  </p>
                  <Toggle checked={alertaAtivo} onChange={setAlertaAtivo} />
                </div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {lang === 'fr'
                    ? 'Envoie un e-mail quotidien quand le solde total descend sous le seuil configuré.'
                    : lang === 'en'
                    ? 'Sends a daily email when the total balance falls below the configured threshold.'
                    : 'Envia um e-mail diário quando o saldo total cai abaixo do limite configurado.'}
                </p>
                {alertaAtivo && (
                  <div className="mt-3 space-y-2">
                    <div>
                      <label className="block mb-1" style={labelStyle}>
                        {lang === 'fr' ? "Seuil d'alerte ($)" : lang === 'en' ? 'Alert threshold ($)' : 'Limite de alerta ($)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={alertaLimite}
                        onChange={e => setAlertaLimite(Number(e.target.value))}
                        className={input}
                        style={{ ...inputStyle, width: '160px' }}
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button type="button" onClick={() => testar('alerta-saldo', 'alerta')} disabled={testando === 'alerta'} className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                        {labelBtn('alerta')}
                      </button>
                      <TestMsg id="alerta" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Relatório manual */}
      <section className="rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-none" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.automations2.monthlyTitle)}
            </h3>
            <p className="text-xs mt-0.5 capitalize" style={{ color: 'var(--muted)' }}>
              P&L + GST/QST — {mesNome}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="votre@email.com"
            className="flex-1 px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <button
            type="button"
            onClick={async () => {
              setTestando('relatorio')
              setTestMsg(prev => ({ ...prev, relatorioManual: { tipo: 'ok', texto: '' } }))
              try {
                const res = await fetch('/api/relatorios/email', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ inicio: mesInicio, fim: mesFim, email, lang }),
                })
                const json = await res.json()
                if (res.ok) setTestMsg(prev => ({ ...prev, relatorioManual: { tipo: 'ok', texto: `${t(tx.automations2.sentTo)} ${email}` } }))
                else setTestMsg(prev => ({ ...prev, relatorioManual: { tipo: 'erro', texto: json.error ?? 'Erro' } }))
              } catch {
                setTestMsg(prev => ({ ...prev, relatorioManual: { tipo: 'erro', texto: t(tx.automations2.connError) } }))
              } finally {
                setTestando(null)
              }
            }}
            disabled={testando === 'relatorio' || !email.trim()}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
            style={{ background: 'var(--accent)' }}
          >
            {testando === 'relatorio' ? t(tx.automations2.sending) : t(tx.automations2.sendBtn)}
          </button>
        </div>
        <TestMsg id="relatorioManual" />
      </section>
    </div>
  )
}
