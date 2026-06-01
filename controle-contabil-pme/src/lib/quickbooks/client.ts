import { createClient } from '@/lib/supabase-server'

const QB_BASE    = process.env.INTUIT_ENVIRONMENT === 'sandbox'
  ? 'https://sandbox-quickbooks.api.intuit.com'
  : 'https://quickbooks.api.intuit.com'

const TOKEN_URL  = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer'
const AUTH_URL   = 'https://appcenter.intuit.com/connect/oauth2'
const SCOPE      = 'com.intuit.quickbooks.accounting'

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id:     process.env.INTUIT_CLIENT_ID!,
    response_type: 'code',
    scope:         SCOPE,
    redirect_uri:  `${process.env.NEXT_PUBLIC_APP_URL}/api/quickbooks/callback`,
    state,
  })
  return `${AUTH_URL}?${params}`
}

export async function exchangeCode(code: string): Promise<{
  access_token: string
  refresh_token: string
  expires_in: number
  x_refresh_token_expires_in: number
}> {
  const creds = Buffer.from(
    `${process.env.INTUIT_CLIENT_ID}:${process.env.INTUIT_CLIENT_SECRET}`
  ).toString('base64')

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      grant_type:   'authorization_code',
      code,
      redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/quickbooks/callback`,
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`QB token exchange failed: ${err}`)
  }
  return res.json()
}

async function refreshAccessToken(refreshToken: string): Promise<{
  access_token: string
  refresh_token: string
  expires_in: number
  x_refresh_token_expires_in: number
}> {
  const creds = Buffer.from(
    `${process.env.INTUIT_CLIENT_ID}:${process.env.INTUIT_CLIENT_SECRET}`
  ).toString('base64')

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      grant_type:    'refresh_token',
      refresh_token: refreshToken,
    }),
  })

  if (!res.ok) throw new Error('QB token refresh failed')
  return res.json()
}

// Returns a valid access token, refreshing if expired
export async function getValidToken(userId: string): Promise<{ token: string; realmId: string } | null> {
  const supabase = await createClient()
  const { data: conn } = await supabase
    .from('quickbooks_connections')
    .select('*')
    .eq('user_id', userId)
    .single()

  if (!conn) return null

  // Refresh if expires within 5 minutes
  if (new Date(conn.token_expires_at) <= new Date(Date.now() + 5 * 60 * 1000)) {
    const tokens = await refreshAccessToken(conn.refresh_token)
    const now = new Date()
    await supabase
      .from('quickbooks_connections')
      .update({
        access_token:       tokens.access_token,
        refresh_token:      tokens.refresh_token,
        token_expires_at:   new Date(now.getTime() + tokens.expires_in * 1000).toISOString(),
        refresh_expires_at: new Date(now.getTime() + tokens.x_refresh_token_expires_in * 1000).toISOString(),
        updated_at:         now.toISOString(),
      })
      .eq('user_id', userId)
    return { token: tokens.access_token, realmId: conn.realm_id }
  }

  return { token: conn.access_token, realmId: conn.realm_id }
}

export async function qbGet(userId: string, path: string) {
  const auth = await getValidToken(userId)
  if (!auth) throw new Error('QuickBooks não conectado')

  const sep = path.includes('?') ? '&' : '?'
  const res = await fetch(`${QB_BASE}/v3/company/${auth.realmId}${path}${sep}minorversion=65`, {
    headers: {
      Authorization: `Bearer ${auth.token}`,
      Accept: 'application/json',
    },
  })
  if (!res.ok) throw new Error(`QB GET ${path} failed: ${res.status}`)
  return res.json()
}

export async function qbPost(userId: string, path: string, body: unknown) {
  const auth = await getValidToken(userId)
  if (!auth) throw new Error('QuickBooks não conectado')

  const res = await fetch(`${QB_BASE}/v3/company/${auth.realmId}${path}?minorversion=65`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  })

  const json = await res.json()
  if (!res.ok) throw new Error(json?.Fault?.Error?.[0]?.Message ?? `QB POST ${path} failed`)
  return json
}
