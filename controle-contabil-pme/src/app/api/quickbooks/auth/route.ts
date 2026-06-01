import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { buildAuthUrl } from '@/lib/quickbooks/client'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  // Random state to prevent CSRF
  const state = Buffer.from(JSON.stringify({ userId: user.id, ts: Date.now() }))
    .toString('base64url')

  return NextResponse.redirect(buildAuthUrl(state))
}
