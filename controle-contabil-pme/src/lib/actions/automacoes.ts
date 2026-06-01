'use server'

import { createClient } from '@/lib/supabase-server'
import { revalidatePath } from 'next/cache'

export type ConfigAutomacoesState = { error?: string } | null

export async function salvarConfigAutomacoes(
  prevState: ConfigAutomacoesState,
  formData: FormData,
): Promise<ConfigAutomacoesState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Não autenticado' }

  const email = (formData.get('email_notificacao') as string)?.trim() || user.email || ''

  const { error } = await supabase
    .from('configuracoes_automacoes')
    .upsert({
      user_id: user.id,
      email_notificacao: email,
      lembrete_fatura_ativo: formData.get('lembrete_fatura_ativo') === 'true',
      lembrete_fatura_dias: parseInt(formData.get('lembrete_fatura_dias') as string) || 7,
      relatorio_mensal_ativo: formData.get('relatorio_mensal_ativo') === 'true',
      alerta_saldo_ativo: formData.get('alerta_saldo_ativo') === 'true',
      alerta_saldo_limite: parseFloat(formData.get('alerta_saldo_limite') as string) || 500,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })

  if (error) return { error: error.message }
  revalidatePath('/dashboard/automacoes')
  return null
}
