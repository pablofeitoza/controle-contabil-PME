'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { criarPagamento, editarPagamento } from '@/lib/actions/pagamentos'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Pagamento, Funcionario } from '@/types'

const QPP_TAXA  = 0.064
const EI_TAXA   = 0.01834
const QPIP_TAXA = 0.00692
const FSS_TAXA  = 0.0426

type PeriodoTipo = 'mensal' | 'semanal' | 'quinzenal' | 'personalizado'

interface PagamentoModalProps {
  pagamento: Pagamento | null
  funcionarios: Funcionario[]
  mesAtual: string
  onClose: () => void
}

function periodoTipoFromPagamento(p: Pagamento | null): PeriodoTipo {
  if (!p || !p.periodo_inicio || !p.periodo_fim) return 'mensal'
  const start = new Date(p.periodo_inicio + 'T12:00:00')
  const end   = new Date(p.periodo_fim   + 'T12:00:00')
  const dias  = Math.round((end.getTime() - start.getTime()) / 86400000) + 1
  if (dias === 7)  return 'semanal'
  if (dias === 14 || dias === 15) return 'quinzenal'
  return 'personalizado'
}

function primeiroDoMes(mes: string): string {
  return mes + '-01'
}

function ultimoDoMes(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(ano, m, 0) // day 0 of next month = last day of this month
  return `${ano}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDias(date: string, n: number): string {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export default function PagamentoModal({ pagamento, funcionarios, mesAtual, onClose }: PagamentoModalProps) {
  const { t } = useLanguage()
  const acao = pagamento ? editarPagamento : criarPagamento
  const [state, formAction, pending] = useActionState(acao, null)

  const [periodoTipo, setPeriodoTipo] = useState<PeriodoTipo>(periodoTipoFromPagamento(pagamento))
  const [mes, setMes] = useState(pagamento?.periodo ?? mesAtual)
  const [periodoInicio, setPeriodoInicio] = useState(
    pagamento?.periodo_inicio ?? primeiroDoMes(mesAtual)
  )
  const [periodoFim, setPeriodoFim] = useState(
    pagamento?.periodo_fim ?? ultimoDoMes(mesAtual)
  )

  const [salarioBruto, setSalarioBruto] = useState(pagamento?.salario_bruto ?? 0)
  const [qpp, setQpp]   = useState(pagamento?.qpp   ?? 0)
  const [ei, setEi]     = useState(pagamento?.ei    ?? 0)
  const [qpip, setQpip] = useState(pagamento?.qpip  ?? 0)
  const [fss, setFss]   = useState(pagamento?.fss   ?? 0)
  const [outros, setOutros] = useState(pagamento?.outros_beneficios ?? 0)
  const initTaxa = (valor: number, bruto: number) =>
    bruto > 0 ? parseFloat(((valor / bruto) * 100).toFixed(2)) : 0

  const [impostoFederal, setImpostoFederal]       = useState(pagamento?.imposto_federal   ?? 0)
  const [impostoProvincial, setImpostoProvincial] = useState(pagamento?.imposto_provincial ?? 0)
  const [taxaFederal, setTaxaFederal]       = useState(() => initTaxa(pagamento?.imposto_federal ?? 0, pagamento?.salario_bruto ?? 0))
  const [taxaProvincial, setTaxaProvincial] = useState(() => initTaxa(pagamento?.imposto_provincial ?? 0, pagamento?.salario_bruto ?? 0))
  const [autoCalc, setAutoCalc] = useState(!pagamento)
  const formSubmitted = useRef(false)

  const custoTotal = salarioBruto + qpp + ei + qpip + fss + outros
  // Salário líquido = bruto menos as retenções do funcionário
  const salarioLiquido = salarioBruto - impostoFederal - impostoProvincial

  // Derived hidden fields sent to the server
  const hiddenInicio = periodoTipo === 'mensal' ? primeiroDoMes(mes) : periodoInicio
  const hiddenFim    = periodoTipo === 'mensal' ? ultimoDoMes(mes)   : periodoFim

  function aplicarAutoCalc(bruto: number) {
    setQpp(parseFloat((bruto * QPP_TAXA).toFixed(2)))
    setEi(parseFloat((bruto * EI_TAXA).toFixed(2)))
    setQpip(parseFloat((bruto * QPIP_TAXA).toFixed(2)))
    setFss(parseFloat((bruto * FSS_TAXA).toFixed(2)))
  }

  function handleBrutoChange(v: string) {
    const n = parseFloat(v) || 0
    setSalarioBruto(n)
    if (autoCalc) aplicarAutoCalc(n)
    if (taxaFederal > 0)    setImpostoFederal(parseFloat((n * taxaFederal / 100).toFixed(2)))
    if (taxaProvincial > 0) setImpostoProvincial(parseFloat((n * taxaProvincial / 100).toFixed(2)))
  }

  function handleTaxaFed(v: string) {
    const taxa = parseFloat(v) || 0
    setTaxaFederal(taxa)
    setImpostoFederal(parseFloat((salarioBruto * taxa / 100).toFixed(2)))
  }

  function handleImpostoFed(v: string) {
    const valor = parseFloat(v) || 0
    setImpostoFederal(valor)
    setTaxaFederal(salarioBruto > 0 ? parseFloat(((valor / salarioBruto) * 100).toFixed(2)) : 0)
  }

  function handleTaxaProv(v: string) {
    const taxa = parseFloat(v) || 0
    setTaxaProvincial(taxa)
    setImpostoProvincial(parseFloat((salarioBruto * taxa / 100).toFixed(2)))
  }

  function handleImpostoProv(v: string) {
    const valor = parseFloat(v) || 0
    setImpostoProvincial(valor)
    setTaxaProvincial(salarioBruto > 0 ? parseFloat(((valor / salarioBruto) * 100).toFixed(2)) : 0)
  }

  function handleFuncionarioChange(funcionarioId: string) {
    if (!autoCalc) return
    const func = funcionarios.find(f => f.id === funcionarioId)
    if (func?.salario) {
      setSalarioBruto(func.salario)
      aplicarAutoCalc(func.salario)
    } else {
      setSalarioBruto(0)
      setQpp(0); setEi(0); setQpip(0); setFss(0)
    }
  }

  function handleTipoChange(tipo: PeriodoTipo) {
    setPeriodoTipo(tipo)
    const today = new Date().toISOString().slice(0, 10)
    if (tipo === 'semanal') {
      setPeriodoInicio(today)
      setPeriodoFim(addDias(today, 6))
    } else if (tipo === 'quinzenal') {
      setPeriodoInicio(today)
      setPeriodoFim(addDias(today, 13))
    } else if (tipo === 'personalizado') {
      setPeriodoInicio(today)
      setPeriodoFim(addDias(today, 6))
    }
  }

  function handleInicioChange(v: string) {
    setPeriodoInicio(v)
    if (periodoTipo === 'semanal')    setPeriodoFim(addDias(v, 6))
    if (periodoTipo === 'quinzenal')  setPeriodoFim(addDias(v, 13))
  }

  useEffect(() => {
    if (!formSubmitted.current) return
    if (state === null && !pending) onClose()
  }, [state, pending])

  const input = 'w-full px-3.5 py-2.5 rounded-lg text-sm outline-none'
  const inputStyle = { background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }
  const labelStyle = { color: 'var(--foreground)' }

  const tipoOptions: { key: PeriodoTipo; label: string }[] = [
    { key: 'mensal',       label: t(tx.payroll2.periodMonthly)  },
    { key: 'semanal',      label: t(tx.payroll2.periodWeekly)   },
    { key: 'quinzenal',    label: t(tx.payroll2.periodBiweekly) },
    { key: 'personalizado',label: t(tx.payroll2.periodCustom)   },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-lg rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>
            {pagamento ? t(tx.payroll.edit) : t(tx.payroll.new)}
          </h2>
          <button onClick={onClose} className="p-1 rounded-lg" style={{ color: 'var(--muted)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        <form action={(fd) => { formSubmitted.current = true; return formAction(fd) }} className="space-y-4">
          {pagamento && <input type="hidden" name="id" value={pagamento.id} />}
          <input type="hidden" name="periodo_inicio" value={hiddenInicio} />
          <input type="hidden" name="periodo_fim"    value={hiddenFim} />

          {state?.error && (
            <div className="px-4 py-3 rounded-lg text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}>
              {state.error}
            </div>
          )}

          {/* Funcionário */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll.employee)} *</label>
            <select name="funcionario_id" required defaultValue={pagamento?.funcionario_id ?? ''} onChange={e => handleFuncionarioChange(e.target.value)} className={input} style={inputStyle}>
              <option value="">{t(tx.payroll.select)}</option>
              {funcionarios.filter(f => f.status === 'ativo').map(f => (
                <option key={f.id} value={f.id}>{f.nome}{f.cargo ? ` — ${f.cargo}` : ''}</option>
              ))}
            </select>
          </div>

          {/* Tipo de período */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll2.periodType)}</label>
            <div className="grid grid-cols-2 gap-2">
              {tipoOptions.map(o => (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => handleTipoChange(o.key)}
                  className="py-2 px-3 rounded-lg text-sm font-medium transition-colors"
                  style={{
                    background: periodoTipo === o.key ? 'var(--accent)' : 'var(--background)',
                    color: periodoTipo === o.key ? '#fff' : 'var(--muted)',
                    border: `1px solid ${periodoTipo === o.key ? 'var(--accent)' : 'var(--card-border)'}`,
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Seleção de período */}
          {periodoTipo === 'mensal' ? (
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll.period)} *</label>
              <input
                type="month"
                value={mes}
                onChange={e => setMes(e.target.value)}
                className={input}
                style={inputStyle}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll2.periodFrom)} *</label>
                <input
                  type="date"
                  value={periodoInicio}
                  onChange={e => handleInicioChange(e.target.value)}
                  className={input}
                  style={inputStyle}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll2.periodTo)} *</label>
                <input
                  type="date"
                  value={periodoFim}
                  min={periodoInicio}
                  onChange={e => setPeriodoFim(e.target.value)}
                  readOnly={periodoTipo === 'semanal' || periodoTipo === 'quinzenal'}
                  className={input}
                  style={{ ...inputStyle, opacity: (periodoTipo === 'semanal' || periodoTipo === 'quinzenal') ? 0.6 : 1 }}
                />
              </div>
            </div>
          )}

          {/* Salário Bruto */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll.grossSalary)} *</label>
            <input type="number" name="salario_bruto" required min="0.01" step="0.01" value={salarioBruto || ''} onChange={e => handleBrutoChange(e.target.value)} className={input} style={inputStyle} />
          </div>

          {/* Toggle cálculo automático */}
          <div className="flex items-center gap-2">
            <input type="checkbox" id="autoCalc" checked={autoCalc} onChange={e => { setAutoCalc(e.target.checked); if (e.target.checked) aplicarAutoCalc(salarioBruto) }} />
            <label htmlFor="autoCalc" className="text-xs" style={{ color: 'var(--muted)' }}>
              {t(tx.payroll.autoCalc)} (QPP 6.4%, EI 1.834%, QPIP 0.692%, FSS 4.26%)
            </label>
          </div>

          {/* Encargos */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'QPP ($)', name: 'qpp',  value: qpp,  set: setQpp  },
              { label: 'EI ($)',  name: 'ei',   value: ei,   set: setEi   },
              { label: 'QPIP ($)',name: 'qpip', value: qpip, set: setQpip },
              { label: 'FSS ($)', name: 'fss',  value: fss,  set: setFss  },
            ].map(({ label, name, value, set }) => (
              <div key={name} className="space-y-1.5">
                <label className="text-sm font-medium" style={labelStyle}>{label}</label>
                <input type="number" name={name} min="0" step="0.01" value={value || ''} onChange={e => set(parseFloat(e.target.value) || 0)} readOnly={autoCalc} className={input} style={{ ...inputStyle, opacity: autoCalc ? 0.6 : 1 }} />
              </div>
            ))}
          </div>

          {/* Outros benefícios */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll.otherBenefits)}</label>
            <input type="number" name="outros_beneficios" min="0" step="0.01" value={outros || ''} onChange={e => setOutros(parseFloat(e.target.value) || 0)} className={input} style={inputStyle} />
          </div>

          {/* Impostos de renda retidos na fonte */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1" style={{ background: 'var(--card-border)' }} />
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                {t({ fr: 'Retenues d\'impôt', en: 'Income tax withheld', pt: 'Imposto retido na fonte' })}
              </span>
              <div className="h-px flex-1" style={{ background: 'var(--card-border)' }} />
            </div>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {t({ fr: 'Saisir le taux ou le montant — les deux champs sont synchronisés.', en: 'Enter the rate or the amount — both fields stay in sync.', pt: 'Informe a taxa ou o valor — ambos os campos ficam sincronizados.' })}
            </p>

            {/* Impôt fédéral */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>
                {t({ fr: 'Impôt fédéral', en: 'Federal income tax', pt: 'Imposto federal' })}
              </label>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <div className="relative">
                  <input
                    type="number" min="0" max="100" step="0.01"
                    placeholder="0"
                    value={taxaFederal || ''}
                    onChange={e => handleTaxaFed(e.target.value)}
                    className={input}
                    style={{ ...inputStyle, paddingRight: '28px' }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium pointer-events-none" style={{ color: 'var(--muted)' }}>%</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium pointer-events-none" style={{ color: 'var(--muted)' }}>$</span>
                  <input
                    type="number" name="imposto_federal" min="0" step="0.01"
                    placeholder="0.00"
                    value={impostoFederal || ''}
                    onChange={e => handleImpostoFed(e.target.value)}
                    className={input}
                    style={{ ...inputStyle, paddingLeft: '24px' }}
                  />
                </div>
              </div>
            </div>

            {/* Impôt provincial */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>
                {t({ fr: 'Impôt provincial', en: 'Provincial income tax', pt: 'Imposto provincial' })}
              </label>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <div className="relative">
                  <input
                    type="number" min="0" max="100" step="0.01"
                    placeholder="0"
                    value={taxaProvincial || ''}
                    onChange={e => handleTaxaProv(e.target.value)}
                    className={input}
                    style={{ ...inputStyle, paddingRight: '28px' }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium pointer-events-none" style={{ color: 'var(--muted)' }}>%</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium pointer-events-none" style={{ color: 'var(--muted)' }}>$</span>
                  <input
                    type="number" name="imposto_provincial" min="0" step="0.01"
                    placeholder="0.00"
                    value={impostoProvincial || ''}
                    onChange={e => handleImpostoProv(e.target.value)}
                    className={input}
                    style={{ ...inputStyle, paddingLeft: '24px' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Custo total + Salário líquido */}
          <div className="space-y-2">
            <div className="px-4 py-3 rounded-lg" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 30%, transparent)' }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium" style={{ color: 'var(--accent)' }}>{t(tx.payroll.totalCost)}</span>
                <span className="text-lg font-bold" style={{ color: 'var(--accent)' }}>
                  ${custoTotal.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                {t(tx.payroll.charges)}: ${(custoTotal - salarioBruto).toLocaleString('fr-CA', { minimumFractionDigits: 2 })} ({salarioBruto > 0 ? (((custoTotal - salarioBruto) / salarioBruto) * 100).toFixed(1) : '0'}% {t({ fr: 'du brut', en: 'of gross', pt: 'do bruto' })})
              </p>
            </div>

            {(impostoFederal > 0 || impostoProvincial > 0) && (
              <div className="px-4 py-3 rounded-lg" style={{ background: 'color-mix(in srgb, #22c55e 8%, transparent)', border: '1px solid color-mix(in srgb, #22c55e 25%, transparent)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium" style={{ color: '#16a34a' }}>
                    {t({ fr: 'Salaire net employé', en: 'Employee net pay', pt: 'Salário líquido funcionário' })}
                  </span>
                  <span className="text-lg font-bold" style={{ color: '#16a34a' }}>
                    ${salarioLiquido.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  {t({ fr: 'Brut', en: 'Gross', pt: 'Bruto' })} ${salarioBruto.toFixed(2)} − {t({ fr: 'imp. fédéral', en: 'fed. tax', pt: 'imp. federal' })} ${impostoFederal.toFixed(2)} − {t({ fr: 'imp. prov.', en: 'prov. tax', pt: 'imp. prov.' })} ${impostoProvincial.toFixed(2)}
                </p>
              </div>
            )}
          </div>

          {/* Data pagamento e Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.payroll.payDate)}</label>
              <input type="date" name="data_pagamento" defaultValue={pagamento?.data_pagamento ?? ''} className={input} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium" style={labelStyle}>{t(tx.transactions.status)}</label>
              <select name="status" defaultValue={pagamento?.status ?? 'pendente'} className={input} style={inputStyle}>
                <option value="pendente">{t(tx.status.pending)}</option>
                <option value="pago">{t(tx.status.paid)}</option>
              </select>
            </div>
          </div>

          {/* Observação */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" style={labelStyle}>{t(tx.expenses.notes)}</label>
            <textarea name="observacao" rows={2} defaultValue={pagamento?.observacao ?? ''} className={`${input} resize-none`} style={inputStyle} />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.common.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.payroll.saving) : pagamento ? t(tx.common.save) : t(tx.payroll.add)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
