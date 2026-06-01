'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { login } from '@/lib/actions/auth'

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(login, null)

  return (
    <>
      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>
        Connexion
      </h1>
      <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
        Bienvenue — Sign in to your account
      </p>

      <form action={formAction} className="space-y-4">
        {state?.error && (
          <div
            className="px-4 py-3 rounded-lg text-sm"
            style={{ background: 'color-mix(in srgb, var(--danger) 12%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 25%, transparent)' }}
          >
            {state.error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-sm font-medium" style={{ color: 'var(--foreground)' }} htmlFor="email">
            Courriel / Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="vous@exemple.com"
            className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
            style={{
              background: 'var(--background)',
              border: '1px solid var(--card-border)',
              color: 'var(--foreground)',
            }}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-medium" style={{ color: 'var(--foreground)' }} htmlFor="password">
              Mot de passe / Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium"
              style={{ color: 'var(--accent)' }}
            >
              Mot de passe oublié?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
            style={{
              background: 'var(--background)',
              border: '1px solid var(--card-border)',
              color: 'var(--foreground)',
            }}
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity disabled:opacity-60"
          style={{ background: 'var(--accent)' }}
        >
          {isPending ? 'Connexion...' : 'Se connecter'}
        </button>
      </form>

      <p className="text-center text-sm mt-6" style={{ color: 'var(--muted)' }}>
        Pas encore de compte?{' '}
        <Link href="/register" className="font-medium" style={{ color: 'var(--accent)' }}>
          Créer un compte
        </Link>
      </p>
    </>
  )
}
