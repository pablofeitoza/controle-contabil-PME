import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { exchangeCode } from '@/lib/quickbooks/client'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const code     = searchParams.get('code')
  const realmId  = searchParams.get('realmId')
  const state    = searchParams.get('state')
  const errorQB  = searchParams.get('error')

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  if (errorQB) {
    return NextResponse.redirect(`${appUrl}/dashboard/quickbooks?error=cancelled`)
  }

  if (!code || !realmId || !state) {
    return NextResponse.redirect(`${appUrl}/dashboard/quickbooks?error=invalid`)
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(`${appUrl}/login`)

  let tokens
  try {
    tokens = await exchangeCode(code)
  } catch {
    return NextResponse.redirect(`${appUrl}/dashboard/quickbooks?error=token`)
  }

  // Fetch company name from QB
  let companyName: string | null = null
  try {
    const baseUrl = process.env.INTUIT_ENVIRONMENT === 'sandbox'
      ? 'https://sandbox-quickbooks.api.intuit.com'
      : 'https://quickbooks.api.intuit.com'
    const res = await fetch(
      `${baseUrl}/v3/company/${realmId}/companyinfo/${realmId}?minorversion=65`,
      { headers: { Authorization: `Bearer ${tokens.access_token}`, Accept: 'application/json' } }
    )
    if (res.ok) {
      const data = await res.json()
      companyName = data?.CompanyInfo?.CompanyName ?? null
    }
  } catch { /* non-critical */ }

  const now = new Date()
  await supabase
    .from('quickbooks_connections')
    .upsert({
      user_id:            user.id,
      realm_id:           realmId,
      access_token:       tokens.access_token,
      refresh_token:      tokens.refresh_token,
      token_expires_at:   new Date(now.getTime() + tokens.expires_in * 1000).toISOString(),
      refresh_expires_at: new Date(now.getTime() + tokens.x_refresh_token_expires_in * 1000).toISOString(),
      company_name:       companyName,
      updated_at:         now.toISOString(),
    }, { onConflict: 'user_id' })

  return NextResponse.redirect(`${appUrl}/dashboard/quickbooks?connected=1`)
}
