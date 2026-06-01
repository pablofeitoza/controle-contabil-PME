import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import ConciliacaoClient from '@/components/conciliacao/ConciliacaoClient'

export default async function ConciliacaoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: extratos }, { data: contas }, { data: categorias }] = await Promise.all([
    supabase
      .from('extratos')
      .select('*, contas(nome, tipo)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('contas')
      .select('id, nome, tipo')
      .eq('user_id', user.id)
      .order('nome'),
    supabase
      .from('categorias')
      .select('id, nome, tipo, cor')
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .order('nome'),
  ])

  return (
    <ConciliacaoClient
      extratos={extratos ?? []}
      contas={contas ?? []}
      categorias={categorias ?? []}
    />
  )
}
