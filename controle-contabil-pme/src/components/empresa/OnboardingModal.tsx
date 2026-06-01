'use client'

import { useTransition, useState } from 'react'
import { criarEmpresa } from '@/lib/actions/empresas'
import { useRouter } from 'next/navigation'
import { useLanguage, tx } from '@/contexts/LanguageContext'

export default function OnboardingModal() {
  const { t } = useLanguage()
  const [step, setStep] = useState(1)
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const router = useRouter()

  const [nome, setNome] = useState('')
  const [setor, setSetor] = useState('')
  const [cidade, setCidade] = useState('')

  const SETORES = [
    t(tx.company2.sectorTech),
    t(tx.company2.sectorRetail),
    t(tx.company2.sectorConstr),
    t(tx.company2.sectorServs),
    t(tx.company2.sectorFood),
    t(tx.company2.sectorHealth),
    t(tx.company2.sectorEduc),
    t(tx.company2.sectorTransp),
    t(tx.company2.sectorOther),
  ]

  function avancarStep1() {
    if (!nome.trim()) { setErro(t(tx.onboarding.nameRequired)); return }
    setErro(null)
    setStep(2)
  }

  function handleSubmitStep2(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    fd.set('nome', nome)
    fd.set('setor', setor)
    fd.set('cidade', cidade)
    startTransition(async () => {
      const result = await criarEmpresa(null, fd)
      if (result?.error) setErro(result.error)
      else router.refresh()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        {/* Header */}
        <div className="px-8 pt-8 pb-6 text-center" style={{ borderBottom: '1px solid var(--card-border)' }}>
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold mx-auto mb-4" style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)' }}>
            FC
          </div>
          <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--foreground)' }}>
            {t(tx.onboarding.welcome)}
          </h2>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {t(tx.onboarding.subtitle)}
          </p>
        </div>

        {/* Barra de progresso */}
        <div className="flex px-8 pt-5 gap-2">
          {[1, 2].map(s => (
            <div key={s} className="flex-1 h-1 rounded-full" style={{ background: s <= step ? 'var(--accent)' : 'var(--card-border)' }} />
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="px-8 py-6 space-y-4">
            <h3 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.onboarding.step1)}
            </h3>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {t(tx.onboarding.step1Info)}
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.onboarding.companyName)}</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={e => setNome(e.target.value)}
                  placeholder="ex: Café du Plateau Inc."
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.onboarding.sector)}</label>
                <select
                  value={setor}
                  onChange={e => setSetor(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="">{t(tx.onboarding.selectSector)}</option>
                  {SETORES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.onboarding.city)}</label>
                <input
                  type="text"
                  value={cidade}
                  onChange={e => setCidade(e.target.value)}
                  placeholder="ex: Montréal"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
            </div>
            {erro && <p className="text-xs text-center" style={{ color: 'var(--danger)' }}>{erro}</p>}
            <button
              type="button"
              onClick={avancarStep1}
              className="w-full py-3 rounded-lg text-sm font-semibold text-white"
              style={{ background: 'var(--accent)' }}
            >
              {t(tx.common.next)} →
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="px-8 py-6 space-y-4">
            <h3 className="text-base font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.onboarding.step2)} <span style={{ color: 'var(--muted)', fontWeight: 400 }}>({t(tx.common.optional)})</span>
            </h3>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {t(tx.onboarding.step2Info)}
            </p>
            <form onSubmit={handleSubmitStep2} className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>{t(tx.onboarding.province)}</label>
                <select name="provincia" defaultValue="QC"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}>
                  {['QC','ON','BC','AB','MB','SK','NS','NB'].map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>No. GST (CRA)</label>
                <input name="gst_number" type="text" placeholder="ex: 123456789RT0001"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>No. QST (Revenu Québec)</label>
                <input name="qst_number" type="text" placeholder="ex: 1234567890TQ0001"
                  className="w-full px-3 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }} />
              </div>
              {erro && <p className="text-xs" style={{ color: 'var(--danger)' }}>{erro}</p>}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setStep(1)}
                  className="flex-1 py-2.5 rounded-lg text-sm font-medium"
                  style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
                  ← {t(tx.common.back)}
                </button>
                <button type="submit" disabled={pending}
                  className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                  style={{ background: 'var(--accent)' }}>
                  {pending ? t(tx.onboarding.creating) : `${t(tx.common.finish)} ✓`}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
