import { createClient } from '@/lib/supabase-server'
import ClientesClient from '@/components/clientes/ClientesClient'
import type { Metadata } from 'next'
import type { Cliente } from '@/types'

export const metadata: Metadata = { title: 'Clients' }

export default async function ClientesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: clientes } = await supabase
    .from('clientes')
    .select('*')
    .eq('user_id', user.id)
    .order('nome')

  return <ClientesClient clientes={(clientes ?? []) as Cliente[]} />
}
