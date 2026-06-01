import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import FuncionariosClient from '@/components/funcionarios/FuncionariosClient'

export default async function FuncionariosPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: funcionarios } = await supabase
    .from('funcionarios')
    .select('*')
    .eq('user_id', user.id)
    .order('nome')

  return <FuncionariosClient funcionarios={funcionarios ?? []} />
}
