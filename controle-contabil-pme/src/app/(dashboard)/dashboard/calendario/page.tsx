import { createClient } from '@/lib/supabase-server'
import CalendarioClient from '@/components/calendario/CalendarioClient'
import type { Metadata } from 'next'
import type { EventoGerado } from '@/types'

export const metadata: Metadata = { title: 'Fiscal Calendar' }

// GST/QST remittance dates (quarterly) — raw trimestre labels only
function datasGSTQST(ano: number): { data: string; trimestre: string }[] {
  return [
    { data: `${ano}-04-30`,     trimestre: 'T1' },
    { data: `${ano}-07-31`,     trimestre: 'T2' },
    { data: `${ano}-10-31`,     trimestre: 'T3' },
    { data: `${ano + 1}-01-31`, trimestre: 'T4' },
  ]
}

export default async function CalendarioPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const hoje = new Date()
  const anoAtual = hoje.getFullYear()
  const hojeStr = hoje.toISOString().split('T')[0]

  const inicio = new Date(hoje)
  inicio.setMonth(inicio.getMonth() - 3)
  const fim = new Date(hoje)
  fim.setMonth(fim.getMonth() + 6)
  const inicioStr = inicio.toISOString().split('T')[0]
  const fimStr = fim.toISOString().split('T')[0]

  const [
    { data: eventosDB },
    { data: faturas },
    { data: pagamentos },
  ] = await Promise.all([
    supabase.from('eventos').select('*').eq('user_id', user.id).order('data'),
    supabase.from('faturas')
      .select('id, numero, data_vencimento, total, status, clientes(nome)')
      .eq('user_id', user.id)
      .in('status', ['enviada', 'rascunho'])
      .gte('data_vencimento', inicioStr)
      .lte('data_vencimento', fimStr),
    supabase.from('pagamentos')
      .select('id, periodo, data_pagamento, custo_total, status, funcionarios(nome)')
      .eq('user_id', user.id)
      .eq('status', 'pendente')
      .not('data_pagamento', 'is', null),
  ])

  const eventosGerados: EventoGerado[] = []

  // Faturas — raw data only, client generates localized title/description
  for (const f of faturas ?? []) {
    const cl = f.clientes as unknown as { nome: string } | null
    const vencida = f.data_vencimento < hojeStr
    eventosGerados.push({
      id: `fatura-${f.id}`,
      titulo: '',
      descricao: null,
      data: f.data_vencimento,
      hora: null,
      tipo: 'fatura',
      cor: vencida ? '#ef4444' : '#f97316',
      origem: 'automatico',
      link: `/dashboard/faturas/${f.id}`,
      autoData: { numero: f.numero as string, clienteNome: cl?.nome ?? '', total: f.total as number, vencida },
    })
  }

  // Pagamentos de folha pendentes
  for (const p of pagamentos ?? []) {
    if (!p.data_pagamento) continue
    const fn = p.funcionarios as unknown as { nome: string } | null
    eventosGerados.push({
      id: `folha-${p.id}`,
      titulo: '',
      descricao: null,
      data: p.data_pagamento,
      hora: null,
      tipo: 'folha',
      cor: '#f97316',
      origem: 'automatico',
      link: '/dashboard/folha-pagamento',
      autoData: { periodo: p.periodo as string, clienteNome: fn?.nome ?? '', total: p.custo_total as number },
    })
  }

  // Remessas GST/QST
  for (const d of [...datasGSTQST(anoAtual - 1).slice(3), ...datasGSTQST(anoAtual), ...datasGSTQST(anoAtual + 1).slice(0, 1)]) {
    if (d.data >= inicioStr && d.data <= fimStr) {
      eventosGerados.push({
        id: `gst-${d.data}`,
        titulo: '',
        descricao: null,
        data: d.data,
        hora: null,
        tipo: 'gst_qst',
        cor: '#a855f7',
        origem: 'automatico',
        link: '/dashboard/relatorios',
        autoData: { trimestre: d.trimestre },
      })
    }
  }

  return (
    <CalendarioClient
      eventos={eventosDB ?? []}
      eventosGerados={eventosGerados}
      emailUsuario={user.email ?? ''}
    />
  )
}
