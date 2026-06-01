'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { register } from '@/lib/actions/auth'

export default function RegisterPage() {
  const [state, formAction, isPending] = useActionState(register, null)

  if (state?.success) {
    return (
      <div className="text-center space-y-4">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
          style={{ background: 'color-mix(in srgb, var(--success) 15%, transparent)' }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--success)' }}>
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>Vérifiez votre courriel</h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Un lien de confirmation a été envoyé à votre adresse. Cliquez sur le lien pour activer votre compte.
        </p>
        <Link
          href="/login"
          className="inline-block text-sm font-medium"
          style={{ color: 'var(--accent)' }}
        >
          Retour à la connexion
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>
        Créer un compte
      </h1>
      <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
        Commencez votre essai gratuit — Start your free trial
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
          <label className="block text-sm font-medium" style={{ color: 'var(--foreground)' }} htmlFor="password">
            Mot de passe / Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Minimum 8 caractères"
            minLength={8}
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
          {isPending ? 'Création...' : 'Créer mon compte'}
        </button>
      </form>

      <p className="text-center text-sm mt-6" style={{ color: 'var(--muted)' }}>
        Déjà un compte?{' '}
        <Link href="/login" className="font-medium" style={{ color: 'var(--accent)' }}>
          Se connecter
        </Link>
      </p>
    </>
  )
}
