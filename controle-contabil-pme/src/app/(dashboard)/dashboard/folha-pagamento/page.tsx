import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import FolhaPagamentoClient from '@/components/folha-pagamento/FolhaPagamentoClient'

export default async function FolhaPagamentoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const mesAtual = new Date().toISOString().slice(0, 7) // YYYY-MM

  const [{ data: funcionarios }, { data: pagamentos }] = await Promise.all([
    supabase
      .from('funcionarios')
      .select('*')
      .eq('user_id', user.id)
      .order('nome'),
    supabase
      .from('pagamentos')
      .select('*, funcionarios(nome, cargo, salario)')
      .eq('user_id', user.id)
      .order('periodo', { ascending: false })
      .order('created_at', { ascending: false }),
  ])

  return (
    <FolhaPagamentoClient
      funcionarios={funcionarios ?? []}
      pagamentos={pagamentos ?? []}
      mesAtual={mesAtual}
    />
  )
}
