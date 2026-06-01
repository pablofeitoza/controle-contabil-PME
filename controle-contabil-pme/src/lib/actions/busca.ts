'use server'

import { createClient } from '@/lib/supabase-server'

export interface ResultadoBusca {
  tipo: 'cliente' | 'fatura' | 'transacao' | 'despesa'
  id: string
  titulo: string
  subtitulo: string
  href: string
}

const fmt = (v: number) =>
  `$${v.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export async function buscarGlobal(query: string): Promise<ResultadoBusca[]> {
  if (!query || query.trim().length < 2) return []

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const q = query.trim()

  const [
    { data: clientes },
    { data: faturasNumero },
    { data: transacoes },
    { data: despesas },
    { data: clientesMatch },
  ] = await Promise.all([
    supabase.from('clientes').select('id, nome, email').eq('user_id', user.id).ilike('nome', `%${q}%`).limit(4),
    supabase.from('faturas').select('id, numero, total, status, clientes(nome)').eq('user_id', user.id).ilike('numero', `%${q}%`).limit(3),
    supabase.from('transacoes').select('id, descricao, valor, tipo').eq('user_id', user.id).ilike('descricao', `%${q}%`).limit(4),
    supabase.from('despesas').select('id, descricao, valor').eq('user_id', user.id).ilike('descricao', `%${q}%`).limit(4),
    supabase.from('clientes').select('id').eq('user_id', user.id).ilike('nome', `%${q}%`).limit(10),
  ])

  // Faturas por nome de cliente
  const clienteIds = (clientesMatch ?? []).map(c => c.id)
  let faturasPorCliente: typeof faturasNumero = []
  if (clienteIds.length > 0) {
    const { data } = await supabase
      .from('faturas')
      .select('id, numero, total, status, clientes(nome)')
      .eq('user_id', user.id)
      .in('cliente_id', clienteIds)
      .limit(3)
    faturasPorCliente = data ?? []
  }

  const resultados: ResultadoBusca[] = []
  const faturaIds = new Set<string>()

  for (const c of clientes ?? []) {
    resultados.push({
      tipo: 'cliente',
      id: c.id,
      titulo: c.nome,
      subtitulo: c.email ?? 'Client',
      href: '/dashboard/clientes',
    })
  }

  for (const f of [...(faturasNumero ?? []), ...faturasPorCliente]) {
    if (faturaIds.has(f.id)) continue
    faturaIds.add(f.id)
    const nomeCli = (f.clientes as unknown as { nome: string } | null)?.nome ?? '—'
    resultados.push({
      tipo: 'fatura',
      id: f.id,
      titulo: f.numero,
      subtitulo: `${nomeCli} · ${fmt(f.total)} · ${f.status}`,
      href: `/dashboard/faturas/${f.id}`,
    })
  }

  for (const t of transacoes ?? []) {
    resultados.push({
      tipo: 'transacao',
      id: t.id,
      titulo: t.descricao,
      subtitulo: `${t.tipo === 'receita' ? '+' : '−'}${fmt(t.valor)}`,
      href: '/dashboard/transacoes',
    })
  }

  for (const d of despesas ?? []) {
    resultados.push({
      tipo: 'despesa',
      id: d.id,
      titulo: d.descricao,
      subtitulo: fmt(d.valor),
      href: '/dashboard/despesas',
    })
  }

  return resultados
}
