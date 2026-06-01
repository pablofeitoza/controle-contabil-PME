import { createClient } from '@/lib/supabase-server'
import FaturaDetalheClient from '@/components/faturas/FaturaDetalheClient'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import type { Fatura } from '@/types'

export const metadata: Metadata = { title: 'Détail de la facture' }

export default async function FaturaDetalhePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: fatura } = await supabase
    .from('faturas')
    .select('*, clientes(nome, email), itens_fatura(*)')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!fatura) notFound()

  return <FaturaDetalheClient fatura={fatura as Fatura} />
}
