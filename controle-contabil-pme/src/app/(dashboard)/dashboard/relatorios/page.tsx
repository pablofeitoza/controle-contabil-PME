import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import { buscarRelatorioPL, buscarRelatorioGST, buscarRelatorioFolha, buscarComparativoAnual } from '@/lib/actions/relatorios'
import RelatoriosClient from '@/components/relatorios/RelatoriosClient'

function primeiroDiaMes() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function hoje() {
  return new Date().toISOString().slice(0, 10)
}

interface Props {
  searchParams: Promise<{ inicio?: string; fim?: string }>
}

export default async function RelatoriosPage({ searchParams }: Props) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const params = await searchParams
  const inicio = params.inicio ?? primeiroDiaMes()
  const fim = params.fim ?? hoje()

  const [pl, gst, folha, comparativo] = await Promise.all([
    buscarRelatorioPL(inicio, fim),
    buscarRelatorioGST(inicio, fim),
    buscarRelatorioFolha(inicio, fim),
    buscarComparativoAnual(),
  ])

  return (
    <RelatoriosClient
      pl={'error' in pl ? null : pl}
      gst={'error' in gst ? null : gst}
      folha={'error' in folha ? null : folha}
      comparativo={'error' in comparativo ? [] : comparativo}
      inicio={inicio}
      fim={fim}
      emailUsuario={user.email ?? ''}
    />
  )
}
