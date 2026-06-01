import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import DespesasClient from '@/components/despesas/DespesasClient'

export default async function DespesasPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: despesas },
    { data: reembolsos },
    { data: categorias },
    { data: contas },
    { data: funcionarios },
  ] = await Promise.all([
    supabase
      .from('despesas')
      .select('*, categorias(nome, cor), contas(nome, tipo), funcionarios(nome)')
      .eq('user_id', user.id)
      .order('data', { ascending: false }),
    supabase
      .from('reembolsos')
      .select('*, funcionarios(nome)')
      .eq('user_id', user.id)
      .order('data', { ascending: false }),
    supabase
      .from('categorias')
      .select('*')
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .order('nome'),
    supabase
      .from('contas')
      .select('*')
      .eq('user_id', user.id)
      .order('nome'),
    supabase
      .from('funcionarios')
      .select('*')
      .eq('user_id', user.id)
      .order('nome'),
  ])

  return (
    <DespesasClient
      despesas={despesas ?? []}
      reembolsos={reembolsos ?? []}
      categorias={categorias ?? []}
      contas={contas ?? []}
      funcionarios={funcionarios ?? []}
    />
  )
}
