import { createClient } from '@/lib/supabase-server'
import { getEmpresaAtiva, getTodasEmpresas } from '@/lib/empresa-ativa'
import EmpresaClient from '@/components/empresa/EmpresaClient'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Entreprises / Empresas' }

export default async function EmpresaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [empresas, empresaAtiva] = await Promise.all([
    getTodasEmpresas(),
    getEmpresaAtiva(),
  ])

  return <EmpresaClient empresas={empresas} empresaAtiva={empresaAtiva} />
}
