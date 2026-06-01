import { createClient } from '@/lib/supabase-server'
import FaturaForm from '@/components/faturas/FaturaForm'
import type { Metadata } from 'next'
import type { Cliente } from '@/types'

export const metadata: Metadata = { title: 'Nouvelle facture' }

export default async function NovaFaturaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: clientes } = await supabase
    .from('clientes')
    .select('*')
    .eq('user_id', user.id)
    .order('nome')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>Nouvelle facture</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>TPS 5% · TVQ 9,975% calculées automatiquement</p>
      </div>
      <FaturaForm clientes={(clientes ?? []) as Cliente[]} />
    </div>
  )
}
