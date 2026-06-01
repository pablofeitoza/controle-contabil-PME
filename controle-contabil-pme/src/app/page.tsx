import { createClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'FinControl PME — Contrôle financier pour PME québécoises',
  description: 'Factures, dépenses, paie, conciliation bancaire et rapports fiscaux GST/QST — tout en un.',
}

export default async function LandingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/dashboard')

  return (
    <div style={{ background: '#0a0a0f', color: '#f8fafc', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', minHeight: '100vh' }}>

      {/* Nav */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(10,10,15,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: 'linear-gradient(135deg,#6366f1,#4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, color: '#fff' }}>FC</div>
            <span style={{ fontWeight: 700, fontSize: 16 }}>FinControl <span style={{ color: '#6366f1' }}>PME</span></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Link href="/login" style={{ color: '#94a3b8', fontSize: 14, textDecoration: 'none', padding: '8px 16px' }}>Se connecter</Link>
            <Link href="/register" style={{ background: '#6366f1', color: '#fff', fontSize: 14, textDecoration: 'none', padding: '8px 18px', borderRadius: 8, fontWeight: 600 }}>Commencer gratuitement</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '96px 24px 80px', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: 100, padding: '6px 14px', fontSize: 13, color: '#a5b4fc', marginBottom: 28 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', display: 'inline-block' }} />
          Conçu pour les PME du Québec · Conteúdo bilíngue FR/EN
        </div>
        <h1 style={{ fontSize: 'clamp(36px, 6vw, 64px)', fontWeight: 800, lineHeight: 1.1, marginBottom: 24, letterSpacing: '-0.02em' }}>
          Contrôle financier<br />
          <span style={{ background: 'linear-gradient(135deg,#6366f1,#a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>simple et complet</span><br />
          pour votre PME
        </h1>
        <p style={{ fontSize: 18, color: '#94a3b8', maxWidth: 560, margin: '0 auto 40px', lineHeight: 1.7 }}>
          Factures avec GST/QST, dépenses, paie, conciliation bancaire et rapports Revenu Québec — tout centralisé, avec un assistant IA FR/EN.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/register" style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)', color: '#fff', textDecoration: 'none', padding: '14px 28px', borderRadius: 10, fontWeight: 700, fontSize: 16, display: 'inline-block' }}>
            Commencer gratuitement →
          </Link>
          <Link href="/login" style={{ border: '1px solid rgba(255,255,255,0.12)', color: '#e2e8f0', textDecoration: 'none', padding: '14px 28px', borderRadius: 10, fontWeight: 600, fontSize: 16, display: 'inline-block' }}>
            Voir la démo
          </Link>
        </div>
        <p style={{ marginTop: 20, fontSize: 13, color: '#475569' }}>Aucune carte de crédit requise · Données hébergées au Canada</p>
      </section>

      {/* Features */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px 96px' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <h2 style={{ fontSize: 36, fontWeight: 800, marginBottom: 12, letterSpacing: '-0.02em' }}>Tout ce dont votre PME a besoin</h2>
          <p style={{ color: '#64748b', fontSize: 16 }}>Du premier lancement jusqu'aux déclarations de fin d'année</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          {[
            { icon: '🧾', titre: 'Facturation GST/QST', desc: 'Créez des factures professionnelles avec calcul automatique des taxes. Envoi par e-mail, suivi des paiements et rappels de retard.' },
            { icon: '💳', titre: 'Dépenses & Remboursements', desc: 'Enregistrez les dépenses fixes, le kilométrage (taux CRA) et les remboursements d\'employés avec photo de reçu.' },
            { icon: '👥', titre: 'Paie Québec 2025', desc: 'Calculez le coût réel par employé avec QPP 6,4%, AE 1,834%, RQAP 0,692% et FSS 4,26%.' },
            { icon: '🏦', titre: 'Conciliation bancaire', desc: 'Importez vos relevés CSV (RBC, TD, BMO, Desjardins) et réconciliez automatiquement en quelques secondes.' },
            { icon: '📊', titre: 'Rapports Revenu Québec', desc: 'Rapport GST/QST prêt à soumettre, P&L par catégorie et résumé de paie. Export CSV et envoi par e-mail.' },
            { icon: '🤖', titre: 'Assistant IA FR/EN', desc: 'Posez des questions sur vos finances en français ou en anglais. Capturez des reçus avec la caméra — l\'IA remplit le formulaire.' },
          ].map(f => (
            <div key={f.titre} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, padding: '28px 24px' }}>
              <div style={{ fontSize: 32, marginBottom: 14 }}>{f.icon}</div>
              <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{f.titre}</h3>
              <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px 96px' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <h2 style={{ fontSize: 36, fontWeight: 800, marginBottom: 12, letterSpacing: '-0.02em' }}>Tarifs simples et transparents</h2>
          <p style={{ color: '#64748b', fontSize: 16 }}>Commencez gratuitement, évoluez selon vos besoins</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, maxWidth: 720, margin: '0 auto' }}>
          {/* Gratuit */}
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 32 }}>
            <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 4 }}>Gratuit</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 24 }}>
              <span style={{ fontSize: 42, fontWeight: 800 }}>$0</span>
              <span style={{ color: '#64748b' }}>/mois</span>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px', gap: 10 }}>
              {['Factures illimitées', 'Dépenses & reembolsos', 'Dashboard & rapports', 'Conciliation bancaire CSV', '1 utilisateur'].map(item => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, fontSize: 14, color: '#94a3b8' }}>
                  <span style={{ color: '#22c55e' }}>✓</span> {item}
                </li>
              ))}
            </ul>
            <Link href="/register" style={{ display: 'block', textAlign: 'center', border: '1px solid rgba(99,102,241,0.4)', color: '#a5b4fc', textDecoration: 'none', padding: '12px', borderRadius: 10, fontWeight: 600, fontSize: 15 }}>
              Commencer
            </Link>
          </div>
          {/* Pro */}
          <div style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(79,70,229,0.1))', border: '1px solid rgba(99,102,241,0.4)', borderRadius: 20, padding: 32, position: 'relative' }}>
            <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg,#6366f1,#4f46e5)', color: '#fff', fontSize: 12, fontWeight: 700, padding: '4px 14px', borderRadius: 100 }}>POPULAIRE</div>
            <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 4 }}>Pro</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 24 }}>
              <span style={{ fontSize: 42, fontWeight: 800 }}>$29</span>
              <span style={{ color: '#64748b' }}>/mois</span>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 28px' }}>
              {['Tudo do Gratuito', 'Assistant IA FR/EN', 'OCR de reçus (caméra)', 'Calendrier fiscal + alertes', 'Automations & e-mails', 'Multi-entreprise', 'Support prioritaire'].map(item => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, fontSize: 14, color: '#e2e8f0' }}>
                  <span style={{ color: '#6366f1' }}>✓</span> {item}
                </li>
              ))}
            </ul>
            <Link href="/register" style={{ display: 'block', textAlign: 'center', background: 'linear-gradient(135deg,#6366f1,#4f46e5)', color: '#fff', textDecoration: 'none', padding: '12px', borderRadius: 10, fontWeight: 700, fontSize: 15 }}>
              Commencer gratuitement
            </Link>
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px 96px' }}>
        <div style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.1))', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 24, padding: '64px 32px', textAlign: 'center' }}>
          <h2 style={{ fontSize: 36, fontWeight: 800, marginBottom: 16, letterSpacing: '-0.02em' }}>Prêt à simplifier votre comptabilité?</h2>
          <p style={{ fontSize: 16, color: '#94a3b8', marginBottom: 32, maxWidth: 500, margin: '0 auto 32px' }}>Rejoignez des PME québécoises qui gagnent des heures chaque semaine.</p>
          <Link href="/register" style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)', color: '#fff', textDecoration: 'none', padding: '16px 36px', borderRadius: 12, fontWeight: 700, fontSize: 17, display: 'inline-block' }}>
            Créer un compte gratuit →
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '32px 24px', textAlign: 'center' }}>
        <p style={{ color: '#334155', fontSize: 13 }}>© 2025 FinControl PME · Québec, Canada · Tous droits réservés</p>
      </footer>
    </div>
  )
}
