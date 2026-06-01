'use client'

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { PontoFluxo } from '@/types'

export default function FluxoCaixaChart({ dados }: { dados: PontoFluxo[] }) {
  const { t, lang } = useLanguage()

  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'
  const fmt = (v: number) => `$${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v)}`

  if (dados.length === 0) {
    return (
      <div className="flex items-center justify-center h-48" style={{ color: 'var(--muted)' }}>
        <p className="text-sm">{t(tx.common.noData)}</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={dados} barSize={20} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" vertical={false} />
        <XAxis dataKey="semana" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} width={70} />
        <Tooltip
          formatter={(value, name) => [fmt(Number(value ?? 0)), name === 'receitas' ? t(tx.transactions.revenue) : t(tx.transactions.expenses)]}
          contentStyle={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '8px', fontSize: '13px' }}
          labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }}
        />
        <Legend formatter={(v) => v === 'receitas' ? t(tx.transactions.revenue) : t(tx.transactions.expenses)} wrapperStyle={{ fontSize: '13px', paddingTop: '8px' }} />
        <Bar dataKey="receitas" fill="#22c55e" radius={[4, 4, 0, 0]} />
        <Bar dataKey="despesas" fill="#ef4444" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
