import { createClient } from '@/lib/supabase-server'
import FaturasClient from '@/components/faturas/FaturasClient'
import type { Metadata } from 'next'
import type { Fatura } from '@/types'

export const metadata: Metadata = { title: 'Factures' }

export default async function FaturasPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: faturas } = await supabase
    .from('faturas')
    .select('*, clientes(nome, email)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  return <FaturasClient faturas={(faturas ?? []) as Fatura[]} />
}
