import { createClient } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import type { Fatura } from '@/types'
import BotaoImprimir from '@/components/BotaoImprimir'

export default async function ImprimirFaturaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: fatura } = await supabase
    .from('faturas')
    .select('*, clientes(*), itens_fatura(*)')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!fatura) notFound()

  const f = fatura as Fatura & { clientes: { nome: string; email: string | null; endereco: string | null; cidade: string | null; provincia: string; cep: string | null } }

  const fmt = (v: number) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(v)
  const fmtData = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('fr-CA')

  return (
    <div style={{ padding: '48px', fontSize: '14px', maxWidth: '800px', margin: '0 auto', color: '#111' }}>
      <style>{`
        table { width: 100%; border-collapse: collapse; margin-bottom: 32px; }
        thead tr { border-bottom: 2px solid #e5e7eb; }
        th { padding: 10px 12px; text-align: left; font-size: 12px; color: #6b7280; font-weight: 600; }
        th:not(:first-child) { text-align: right; }
        td { padding: 10px 12px; border-bottom: 1px solid #f3f4f6; }
        td:not(:first-child) { text-align: right; }
        @media print {
          div[style] { padding: 32px !important; }
          button { display: none !important; }
        }
      `}</style>

      <BotaoImprimir label="Imprimer / PDF" />

      {/* Cabeçalho */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '48px' }}>
        <div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: '#4f46e5' }}>FinControl</div>
          <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>PME Québec</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '20px', fontWeight: 700 }}>{f.numero}</div>
          <div style={{ display: 'inline-block', marginTop: '6px', padding: '4px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600, background: '#f3f4f6', color: '#374151' }}>
            {f.status.charAt(0).toUpperCase() + f.status.slice(1)}
          </div>
        </div>
      </div>

      {/* Seções cliente/datas */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginBottom: '36px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '8px' }}>Facturé à</div>
          <div style={{ fontWeight: 500 }}>{f.clientes?.nome}</div>
          {f.clientes?.email && <div style={{ color: '#6b7280', fontSize: '13px', marginTop: '2px' }}>{f.clientes.email}</div>}
          {f.clientes?.endereco && <div style={{ color: '#6b7280', fontSize: '13px', marginTop: '2px' }}>{f.clientes.endereco}</div>}
          {f.clientes?.cidade && <div style={{ color: '#6b7280', fontSize: '13px', marginTop: '2px' }}>{f.clientes.cidade}, {f.clientes.provincia} {f.clientes.cep}</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '4px' }}>{"Date d'émission"}</div>
            <div style={{ fontWeight: 500 }}>{fmtData(f.data_emissao)}</div>
          </div>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '4px' }}>{"Date d'échéance"}</div>
            <div style={{ fontWeight: 500 }}>{fmtData(f.data_vencimento)}</div>
          </div>
        </div>
      </div>

      {/* Itens */}
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Qté</th>
            <th>Prix unitaire</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {(f.itens_fatura ?? []).map((it) => (
            <tr key={it.id}>
              <td>{it.descricao}</td>
              <td style={{ textAlign: 'right' }}>{it.quantidade}</td>
              <td style={{ textAlign: 'right' }}>{fmt(it.preco_unitario)}</td>
              <td style={{ textAlign: 'right', fontWeight: 500 }}>{fmt(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totais */}
      <div style={{ marginLeft: 'auto', width: '280px' }}>
        {[
          { label: 'Sous-total', value: fmt(f.subtotal), color: '#6b7280', bold: false },
          ...(f.desconto > 0 ? [{ label: 'Remise', value: `-${fmt(f.desconto)}`, color: '#ef4444', bold: false }] : []),
          { label: 'TPS (5%)', value: fmt(f.gst), color: '#6b7280', bold: false },
          { label: 'TVQ (9,975%)', value: fmt(f.qst), color: '#6b7280', bold: false },
        ].map(r => (
          <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '13px' }}>
            <span style={{ color: r.color }}>{r.label}</span>
            <span style={{ color: r.color }}>{r.value}</span>
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 4px', fontSize: '16px', fontWeight: 700, borderTop: '2px solid #e5e7eb', marginTop: '8px' }}>
          <span>Total</span>
          <span style={{ color: '#4f46e5' }}>{fmt(f.total)}</span>
        </div>
      </div>

      {f.notas && (
        <div style={{ marginTop: '48px', padding: '16px', background: '#f9fafb', borderRadius: '8px', color: '#6b7280', fontSize: '13px' }}>
          <strong>Notes:</strong> {f.notas}
        </div>
      )}

      <div style={{ marginTop: '64px', textAlign: 'center', fontSize: '12px', color: '#9ca3af', borderTop: '1px solid #e5e7eb', paddingTop: '24px' }}>
        Généré par FinControl PME · {new Date().getFullYear()}
      </div>
    </div>
  )
}
