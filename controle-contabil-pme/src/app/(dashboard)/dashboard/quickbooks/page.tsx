import { createClient } from '@/lib/supabase-server'
import QuickBooksClient from '@/components/quickbooks/QuickBooksClient'

export default async function QuickBooksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: conn } = await supabase
    .from('quickbooks_connections')
    .select('realm_id, company_name, token_expires_at, updated_at')
    .eq('user_id', user.id)
    .single()

  return <QuickBooksClient connection={conn} />
}
