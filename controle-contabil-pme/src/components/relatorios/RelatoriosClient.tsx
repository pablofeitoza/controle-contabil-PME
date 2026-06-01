'use client'

import { useState, useTransition } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { useLanguage, tx, translateCategoria } from '@/contexts/LanguageContext'
import type { RelatorioPL, RelatorioGST, RelatorioFolha, MesComparativo } from '@/lib/actions/relatorios'

interface Props {
  pl: RelatorioPL | null
  gst: RelatorioGST | null
  folha: RelatorioFolha | null
  comparativo: MesComparativo[]
  inicio: string
  fim: string
  emailUsuario: string
}

type Aba = 'pl' | 'gst' | 'folha' | 'comparativo'

function corResultado(v: number) {
  return v >= 0 ? '#22c55e' : '#ef4444'
}

export default function RelatoriosClient({ pl, gst, folha, comparativo, inicio: inicioDefault, fim: fimDefault, emailUsuario }: Props) {
  const { t, lang } = useLanguage()
  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const fmt = (v: number) => '$' + v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const router = useRouter()
  const pathname = usePathname()
  const [aba, setAba] = useState<Aba>('pl')
  const [inicio, setInicio] = useState(inicioDefault)
  const [fim, setFim] = useState(fimDefault)
  const [enviando, setEnviando] = useState(false)
  const [msgEmail, setMsgEmail] = useState<{ ok: boolean; texto: string } | null>(null)
  const [emailDestino, setEmailDestino] = useState(emailUsuario)
  const [isPending, startTransition] = useTransition()

  const anoAtual = new Date().getFullYear()

  function aplicarFiltro() {
    const params = new URLSearchParams({ inicio, fim })
    startTransition(() => router.push(`${pathname}?${params}`))
  }

  function baixarCSV(tipo: string) {
    const params = new URLSearchParams({ tipo, inicio, fim })
    window.open(`/api/relatorios/csv?${params}`, '_blank')
  }

  function abrirPDF(tipo: string) {
    const params = new URLSearchParams({ tipo, inicio, fim, lang })
    window.open(`/dashboard/relatorios/imprimir?${params}`, '_blank')
  }

  async function enviarEmail() {
    setEnviando(true)
    setMsgEmail(null)
    try {
      const res = await fetch('/api/relatorios/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inicio, fim, email: emailDestino, lang }),
      })
      const json = await res.json()
      setMsgEmail(res.ok
        ? { ok: true, texto: `${t(tx.automations2.sentTo)} ${emailDestino}` }
        : { ok: false, texto: json.error ?? 'Erro ao enviar' })
    } catch {
      setMsgEmail({ ok: false, texto: t(tx.automations2.connError) })
    }
    setEnviando(false)
  }

  const abas: { id: Aba; label: string }[] = [
    { id: 'pl',          label: t(tx.reports2.tabPl) },
    { id: 'gst',         label: t(tx.reports2.tabGst) },
    { id: 'folha',       label: t(tx.reports2.tabPayroll) },
    { id: 'comparativo', label: lang === 'en' ? 'Annual Comparison' : lang === 'pt' ? 'Comparativo Anual' : 'Comparatif annuel' },
  ]

  const inputStyle = { background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }

  const BtnPDF = ({ tipo }: { tipo: string }) => (
    <button onClick={() => abrirPDF(tipo)} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
      PDF
    </button>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>
            {t(tx.reports2.title)}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {t(tx.reports2.subtitle)}
          </p>
        </div>
      </div>

      {/* Filtro de período */}
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.reports2.start)}</label>
          <input
            type="date"
            value={inicio}
            onChange={e => setInicio(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm outline-none"
            style={inputStyle}
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.reports2.end)}</label>
          <input
            type="date"
            value={fim}
            onChange={e => setFim(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm outline-none"
            style={inputStyle}
          />
        </div>
        <button
          onClick={aplicarFiltro}
          disabled={isPending}
          className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-60"
          style={{ background: 'var(--accent)' }}
        >
          {isPending ? t(tx.reports2.loading) : t(tx.reports2.apply)}
        </button>

        {[
          { label: t(tx.reports2.thisMonth), dias: () => { const d = new Date(); return { i: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`, f: d.toISOString().slice(0,10) } } },
          { label: 'T1', dias: () => ({ i: `${new Date().getFullYear()}-01-01`, f: `${new Date().getFullYear()}-03-31` }) },
          { label: 'T2', dias: () => ({ i: `${new Date().getFullYear()}-04-01`, f: `${new Date().getFullYear()}-06-30` }) },
          { label: t(tx.reports2.year), dias: () => ({ i: `${new Date().getFullYear()}-01-01`, f: `${new Date().getFullYear()}-12-31` }) },
        ].map(({ label, dias }) => (
          <button
            key={label}
            onClick={() => { const { i, f } = dias(); setInicio(i); setFim(f) }}
            className="px-3 py-2 rounded-lg text-xs font-medium"
            style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        {abas.map(a => (
          <button
            key={a.id}
            onClick={() => setAba(a.id)}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
            style={aba === a.id
              ? { background: 'var(--accent)', color: '#fff' }
              : { color: 'var(--muted)' }
            }
          >
            {a.label}
          </button>
        ))}
      </div>

      {/* Conteúdo P&L */}
      {aba === 'pl' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: t(tx.reports2.revenue),   valor: pl?.totalReceitas ?? 0,  cor: '#22c55e' },
              { label: t(tx.reports2.expenses),  valor: pl?.totalDespesas ?? 0,  cor: '#ef4444' },
              { label: t(tx.reports2.netResult), valor: pl?.resultado ?? 0,      cor: corResultado(pl?.resultado ?? 0) },
              { label: t(tx.reports2.margin),    valor: null, texto: `${(pl?.margem ?? 0).toFixed(1)}%`, cor: 'var(--accent)' },
            ].map(c => (
              <div key={c.label} className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{c.label}</p>
                <p className="text-2xl font-bold mt-1" style={{ color: c.cor }}>
                  {c.texto ?? fmt(c.valor!)}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { titulo: t(tx.reports2.revenue),  linhas: pl?.receitas ?? [],  total: pl?.totalReceitas ?? 0, cor: '#22c55e', corBg: 'color-mix(in srgb, #22c55e 8%, transparent)' },
              { titulo: t(tx.reports2.expenses), linhas: pl?.despesas ?? [],  total: pl?.totalDespesas ?? 0, cor: '#ef4444', corBg: 'color-mix(in srgb, #ef4444 8%, transparent)' },
            ].map(t => (
              <div key={t.titulo} className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
                <div className="px-4 py-3 flex items-center justify-between" style={{ background: t.corBg, borderBottom: '1px solid var(--card-border)' }}>
                  <span className="text-sm font-semibold" style={{ color: t.cor }}>{t.titulo}</span>
                  <span className="text-sm font-bold" style={{ color: t.cor }}>{fmt(t.total)}</span>
                </div>
                {t.linhas.length > 0 && (
                  <table className="w-full">
                    <tbody>
                      {t.linhas.map((l, i) => (
                        <tr key={l.categoria} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))', borderBottom: '1px solid var(--card-border)' }}>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: l.cor }} />
                              <span className="text-sm" style={{ color: 'var(--foreground)' }}>{translateCategoria(l.categoria, lang)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-sm font-medium text-right" style={{ color: t.cor }}>{fmt(l.valor)}</td>
                          <td className="px-4 py-2.5 text-xs text-right w-16" style={{ color: 'var(--muted)' }}>{l.percentual.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <BtnPDF tipo="pl" />
            <button onClick={() => baixarCSV('pl')} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {t(tx.reports2.exportCsvPl)}
            </button>
            <button onClick={() => baixarCSV('quickbooks')} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {t(tx.reports2.exportQb)}
            </button>
          </div>
        </div>
      )}

      {/* Conteúdo GST/QST */}
      {aba === 'gst' && (
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
            <div className="px-4 py-3" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>GST/QST — {t(tx.reports2.tabGst)}</h2>
            </div>
            <div className="p-4 space-y-3" style={{ background: 'var(--card-bg)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t(tx.reports2.taxCollected)}</p>
              {[
                { label: t(tx.reports2.revBase),       valor: gst?.baseReceitas ?? 0,           destaque: false },
                { label: t(tx.reports2.gstCollected),  valor: gst?.gstColetado ?? 0,            destaque: false },
                { label: t(tx.reports2.qstCollected),  valor: gst?.qstColetado ?? 0,            destaque: false },
                { label: t(tx.reports2.totalCollected),valor: gst?.totalImpostosColetados ?? 0, destaque: true },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between py-2 px-3 rounded-lg" style={{ background: row.destaque ? 'color-mix(in srgb, var(--accent) 8%, transparent)' : 'transparent', border: row.destaque ? '1px solid color-mix(in srgb, var(--accent) 20%, transparent)' : 'none' }}>
                  <span className="text-sm" style={{ color: row.destaque ? 'var(--foreground)' : 'var(--muted)', fontWeight: row.destaque ? 600 : 400 }}>{row.label}</span>
                  <span className="text-sm font-semibold" style={{ color: row.destaque ? 'var(--accent)' : 'var(--foreground)' }}>{fmt(row.valor)}</span>
                </div>
              ))}

              <div className="my-2" style={{ borderTop: '1px solid var(--card-border)' }} />

              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t(tx.reports2.credits)}</p>
              {[
                { label: t(tx.reports2.expBase), valor: gst?.baseDespesas ?? 0, credito: false },
                { label: t(tx.reports2.itcGst),  valor: gst?.itcGST ?? 0,       credito: true },
                { label: t(tx.reports2.itrQst),  valor: gst?.itrQST ?? 0,       credito: true },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between py-2 px-3 rounded-lg">
                  <span className="text-sm" style={{ color: 'var(--muted)' }}>{row.label}</span>
                  <span className="text-sm font-semibold" style={{ color: row.credito ? '#22c55e' : 'var(--foreground)' }}>
                    {row.credito ? '-' : ''}{fmt(row.valor)}
                  </span>
                </div>
              ))}

              <div className="my-2" style={{ borderTop: '1px solid var(--card-border)' }} />

              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t(tx.reports2.netPayable)}</p>
              {[
                { label: t(tx.reports2.gstNet), valor: gst?.gstLiquido ?? 0 },
                { label: t(tx.reports2.qstNet), valor: gst?.qstLiquido ?? 0 },
              ].map(row => (
                <div key={row.label} className="flex items-center justify-between py-2 px-3 rounded-lg">
                  <span className="text-sm" style={{ color: 'var(--muted)' }}>{row.label}</span>
                  <span className="text-sm font-semibold" style={{ color: corResultado(-(row.valor)) }}>{fmt(row.valor)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-3 px-3 rounded-xl" style={{ background: (gst?.totalAPagar ?? 0) > 0 ? 'color-mix(in srgb, #ef4444 10%, transparent)' : 'color-mix(in srgb, #22c55e 10%, transparent)', border: `1px solid ${(gst?.totalAPagar ?? 0) > 0 ? 'color-mix(in srgb, #ef4444 30%, transparent)' : 'color-mix(in srgb, #22c55e 30%, transparent)'}` }}>
                <span className="text-sm font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.reports2.totalDue)}</span>
                <span className="text-xl font-bold" style={{ color: corResultado(-(gst?.totalAPagar ?? 0)) }}>{fmt(gst?.totalAPagar ?? 0)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <BtnPDF tipo="gst" />
            <button onClick={() => baixarCSV('gst')} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {t(tx.reports2.exportGst)}
            </button>
          </div>
        </div>
      )}

      {/* Conteúdo Folha */}
      {aba === 'folha' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: t(tx.reports2.grossSalary), valor: folha?.totalBruto ?? 0,    cor: 'var(--foreground)' },
              { label: t(tx.reports2.charges),     valor: folha?.totalEncargos ?? 0, cor: '#f97316' },
              { label: t(tx.reports2.totalCost),   valor: folha?.totalCusto ?? 0,    cor: 'var(--accent)' },
            ].map(c => (
              <div key={c.label} className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
                <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--muted)' }}>{c.label}</p>
                <p className="text-xl font-bold mt-1" style={{ color: c.cor }}>{fmt(c.valor)}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
            <div className="px-4 py-3" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.reports2.detailByEmp)}</h2>
            </div>
            {(folha?.funcionarios ?? []).length === 0 ? (
              <div className="py-12 text-center text-sm" style={{ color: 'var(--muted)', background: 'var(--card-bg)' }}>
                {t(tx.reports2.noPayments)}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                      {[t(tx.reports2.colEmployee), t(tx.reports2.colGross), 'QPP', 'EI', 'QPIP', 'FSS', t(tx.reports2.colOther),
                        lang === 'en' ? 'Fed. Tax' : 'Imp. Féd.',
                        lang === 'en' ? 'Prov. Tax' : 'Imp. Prov.',
                        lang === 'en' ? 'Net Pay' : lang === 'pt' ? 'Líquido' : 'Net',
                        t(tx.reports2.colTotal)].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(folha?.funcionarios ?? []).map((f, i) => (
                      <tr key={f.nome} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))', borderBottom: '1px solid var(--card-border)' }}>
                        <td className="px-3 py-3">
                          <div>
                            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>{f.nome}</p>
                            {f.cargo && <p className="text-xs" style={{ color: 'var(--muted)' }}>{f.cargo}</p>}
                          </div>
                        </td>
                        {[f.salarioBruto, f.qpp, f.ei, f.qpip, f.fss, f.outrosBeneficios].map((v, j) => (
                          <td key={j} className="px-3 py-3 text-sm" style={{ color: 'var(--muted)' }}>{fmt(v)}</td>
                        ))}
                        <td className="px-3 py-3 text-sm" style={{ color: '#ef4444' }}>{f.impostoFederal > 0 ? fmt(f.impostoFederal) : '—'}</td>
                        <td className="px-3 py-3 text-sm" style={{ color: '#ef4444' }}>{f.impostoProvincial > 0 ? fmt(f.impostoProvincial) : '—'}</td>
                        <td className="px-3 py-3 text-sm font-medium" style={{ color: '#22c55e' }}>{fmt(f.salarioLiquido)}</td>
                        <td className="px-3 py-3 text-sm font-semibold" style={{ color: 'var(--accent)' }}>{fmt(f.custoTotal)}</td>
                      </tr>
                    ))}
                    <tr style={{ background: 'color-mix(in srgb, var(--accent) 5%, transparent)', borderTop: '2px solid var(--card-border)' }}>
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: 'var(--foreground)' }}>TOTAL</td>
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: 'var(--foreground)' }}>{fmt(folha?.totalBruto ?? 0)}</td>
                      <td colSpan={4} className="px-3 py-3 text-xs" style={{ color: 'var(--muted)' }}>{t(tx.reports2.charges)}: {fmt(folha?.totalEncargos ?? 0)}</td>
                      <td className="px-3 py-3" />
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: '#ef4444' }}>{fmt((folha?.funcionarios ?? []).reduce((s, f) => s + f.impostoFederal, 0))}</td>
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: '#ef4444' }}>{fmt((folha?.funcionarios ?? []).reduce((s, f) => s + f.impostoProvincial, 0))}</td>
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: '#22c55e' }}>{fmt((folha?.funcionarios ?? []).reduce((s, f) => s + f.salarioLiquido, 0))}</td>
                      <td className="px-3 py-3 text-sm font-bold" style={{ color: 'var(--accent)' }}>{fmt(folha?.totalCusto ?? 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <BtnPDF tipo="folha" />
            <button onClick={() => baixarCSV('folha')} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              {t(tx.reports2.exportPayroll)}
            </button>
          </div>
        </div>
      )}

      {/* Comparativo Anual */}
      {aba === 'comparativo' && (
        <div className="space-y-6">
          <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                  {lang === 'en' ? 'Annual Revenue Comparison' : lang === 'pt' ? 'Comparativo de Receitas' : 'Comparatif des revenus'}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {anoAtual - 1} vs {anoAtual}
                </p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparativo} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(v) => fmt(Number(v))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="receitasAnt" name={String(anoAtual - 1)} fill="color-mix(in srgb, #22c55e 40%, transparent)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="receitas"    name={String(anoAtual)}     fill="#22c55e"                                        radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl p-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                  {lang === 'en' ? 'Annual Expenses Comparison' : lang === 'pt' ? 'Comparativo de Despesas' : 'Comparatif des dépenses'}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {anoAtual - 1} vs {anoAtual}
                </p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparativo} margin={{ top: 4, right: 4, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--muted)' }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '8px', fontSize: '12px' }}
                  formatter={(v) => fmt(Number(v))}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="despesasAnt" name={String(anoAtual - 1)} fill="color-mix(in srgb, #ef4444 40%, transparent)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="despesas"    name={String(anoAtual)}     fill="#ef4444"                                        radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Tabela de resumo mensal */}
          <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--card-border)' }}>
            <div className="px-4 py-3" style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                {lang === 'en' ? 'Month-by-Month' : lang === 'pt' ? 'Detalhamento Mensal' : 'Détail mensuel'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
                    <th className="px-4 py-3 text-left font-medium" style={{ color: 'var(--muted)' }}>
                      {lang === 'en' ? 'Month' : 'Mois'}
                    </th>
                    <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>
                      {lang === 'en' ? `Revenue ${anoAtual - 1}` : `Receitas ${anoAtual - 1}`}
                    </th>
                    <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>
                      {lang === 'en' ? `Revenue ${anoAtual}` : `Receitas ${anoAtual}`}
                    </th>
                    <th className="px-4 py-3 text-right font-medium" style={{ color: 'var(--muted)' }}>
                      {lang === 'en' ? 'Change' : 'Variação'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparativo.map((m, i) => {
                    const var_ = m.receitasAnt > 0 ? ((m.receitas - m.receitasAnt) / m.receitasAnt) * 100 : null
                    return (
                      <tr key={m.mes} style={{ background: i % 2 === 0 ? 'var(--card-bg)' : 'color-mix(in srgb, var(--card-bg) 95%, var(--card-border))', borderBottom: '1px solid var(--card-border)' }}>
                        <td className="px-4 py-2.5 font-medium" style={{ color: 'var(--foreground)' }}>{m.label}</td>
                        <td className="px-4 py-2.5 text-right" style={{ color: 'var(--muted)' }}>{fmt(m.receitasAnt)}</td>
                        <td className="px-4 py-2.5 text-right font-medium" style={{ color: '#22c55e' }}>{fmt(m.receitas)}</td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium" style={{ color: var_ === null ? 'var(--muted)' : var_ >= 0 ? '#22c55e' : '#ef4444' }}>
                          {var_ === null ? '—' : `${var_ >= 0 ? '+' : ''}${var_.toFixed(1)}%`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Envio por e-mail */}
      <div className="rounded-xl p-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--foreground)' }}>
          {t(tx.reports2.emailSection)}
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-48">
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.reports2.recipient)}</label>
            <input
              type="email"
              value={emailDestino}
              onChange={e => setEmailDestino(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm outline-none"
              style={inputStyle}
            />
          </div>
          <button
            onClick={enviarEmail}
            disabled={enviando || !emailDestino}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-60"
            style={{ background: 'var(--accent)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            {enviando ? t(tx.reports2.sending) : t(tx.reports2.sendBtn)}
          </button>
        </div>
        {msgEmail && (
          <p className="mt-2 text-sm" style={{ color: msgEmail.ok ? '#22c55e' : '#ef4444' }}>
            {msgEmail.texto}
          </p>
        )}
      </div>
    </div>
  )
}
