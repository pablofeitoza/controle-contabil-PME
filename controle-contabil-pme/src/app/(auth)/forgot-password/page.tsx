'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { forgotPassword } from '@/lib/actions/auth'

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(forgotPassword, null)

  if (state?.success) {
    return (
      <div className="text-center space-y-4">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto"
          style={{ background: 'color-mix(in srgb, var(--success) 15%, transparent)' }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--success)' }}>
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--foreground)' }}>Courriel envoyé</h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Vérifiez votre boîte de réception. Le lien expire dans 24 heures.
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
      <div className="mb-6">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm mb-4"
          style={{ color: 'var(--muted)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Retour
        </Link>
        <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>
          Mot de passe oublié?
        </h1>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Entrez votre courriel pour recevoir un lien de réinitialisation.
        </p>
      </div>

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

        <button
          type="submit"
          disabled={isPending}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity disabled:opacity-60"
          style={{ background: 'var(--accent)' }}
        >
          {isPending ? 'Envoi...' : 'Envoyer le lien'}
        </button>
      </form>
    </>
  )
}
