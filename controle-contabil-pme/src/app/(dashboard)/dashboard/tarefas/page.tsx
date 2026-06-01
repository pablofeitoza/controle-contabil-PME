import { createClient } from '@/lib/supabase-server'
import KanbanClient from '@/components/tarefas/KanbanClient'
import type { Metadata } from 'next'
import type { Tarefa } from '@/types'

export const metadata: Metadata = { title: 'Tâches / Tarefas' }

export default async function TarefasPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data } = await supabase
    .from('tarefas')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at')

  return <KanbanClient tarefas={(data ?? []) as Tarefa[]} />
}
