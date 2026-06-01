import { createClient } from '@/lib/supabase-server'
import FaturaForm from '@/components/faturas/FaturaForm'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import type { Cliente, Fatura } from '@/types'

export const metadata: Metadata = { title: 'Modifier la facture' }

export default async function EditarFaturaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: fatura }, { data: clientes }] = await Promise.all([
    supabase
      .from('faturas')
      .select('*, itens_fatura(*)')
      .eq('id', id)
      .eq('user_id', user.id)
      .single(),
    supabase.from('clientes').select('*').eq('user_id', user.id).order('nome'),
  ])

  if (!fatura || fatura.status !== 'rascunho') notFound()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>Modifier {fatura.numero}</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Uniquement les brouillons peuvent être modifiés.</p>
      </div>
      <FaturaForm clientes={(clientes ?? []) as Cliente[]} fatura={fatura as Fatura} />
    </div>
  )
}
