import { createClient } from '@/lib/supabase-server'
import ConfiguracoesClient from '@/components/configuracoes/ConfiguracoesClient'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Paramètres / Settings / Configurações' }

export default async function ConfiguracoesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <ConfiguracoesClient
      email={user?.email}
      userId={user?.id}
      criadoEm={user?.created_at}
    />
  )
}
