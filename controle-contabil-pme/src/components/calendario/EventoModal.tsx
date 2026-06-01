'use client'

import { useTransition, useState } from 'react'
import { criarEvento, editarEvento } from '@/lib/actions/eventos'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Evento, EventoTipo } from '@/types'

interface EventoModalProps {
  evento?: Evento | null
  dataInicial?: string
  onClose: () => void
}

const CORES = ['#6366f1', '#3b82f6', '#22c55e', '#f97316', '#ef4444', '#ec4899', '#a855f7', '#eab308', '#64748b']

export default function EventoModal({ evento, dataInicial, onClose }: EventoModalProps) {
  const { t, lang } = useLanguage()
  const acao = evento ? editarEvento : criarEvento
  const [pending, startTransition] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [tipo, setTipo] = useState<EventoTipo>(evento?.tipo ?? 'manual')
  const [cor, setCor] = useState(evento?.cor ?? '#6366f1')

  const TIPOS = [
    { value: 'manual',   label: t(tx.calendar2.manual),      cor: '#6366f1' },
    { value: 'reuniao',  label: t(tx.calendar2.typeGst),      cor: '#3b82f6' },
    { value: 'fiscal',   label: t(tx.calendar2.typeTask),     cor: '#ec4899' },
    { value: 'fatura',   label: t(tx.calendar2.typeInvoice),  cor: '#ef4444' },
    { value: 'folha',    label: t(tx.calendar2.typePayroll),  cor: '#f97316' },
    { value: 'gst_qst',  label: 'GST/QST',                   cor: '#a855f7' },
  ]

  function handleAction(formData: FormData) {
    formData.set('cor', cor)
    startTransition(async () => {
      const result = await acao(null, formData)
      if (result?.error) setErro(result.error)
      else onClose()
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="w-full max-w-md rounded-xl p-6 space-y-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
            {evento ? t(tx.calendar2.editEvent) : t(tx.calendar2.newEvent)}
          </h2>
          <button type="button" onClick={onClose} style={{ color: 'var(--muted)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form action={handleAction} className="space-y-4">
          {evento && <input type="hidden" name="id" value={evento.id} />}

          {/* Título */}
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
              {t(tx.calendar2.formTitle)}
            </label>
            <input
              name="titulo"
              type="text"
              required
              defaultValue={evento?.titulo ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Tipo */}
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
              {t(tx.calendar2.formType)}
            </label>
            <select
              name="tipo"
              value={tipo}
              onChange={e => {
                setTipo(e.target.value as EventoTipo)
                const found = TIPOS.find(t => t.value === e.target.value)
                if (found) setCor(found.cor)
              }}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            >
              {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Data + Hora */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
                {t(tx.calendar2.formDate)}
              </label>
              <input
                name="data"
                type="date"
                required
                defaultValue={evento?.data ?? dataInicial ?? new Date().toISOString().split('T')[0]}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
                {t(tx.calendar2.formTime)}
              </label>
              <input
                name="hora"
                type="time"
                defaultValue={evento?.hora ?? ''}
                className="w-full px-3 py-2 rounded-lg text-sm"
                style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
              />
            </div>
          </div>

          {/* Descrição */}
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
              {t(tx.calendar2.formDesc)}
            </label>
            <textarea
              name="descricao"
              rows={2}
              defaultValue={evento?.descricao ?? ''}
              className="w-full px-3 py-2 rounded-lg text-sm resize-none"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            />
          </div>

          {/* Lembrete */}
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--muted)' }}>
              {t(tx.calendar2.sendReminder)}
            </label>
            <select
              name="lembrete_dias"
              defaultValue={evento?.lembrete_dias ?? 3}
              className="w-full px-3 py-2 rounded-lg text-sm"
              style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
            >
              {[
                [0,  lang === 'fr' ? 'Sans rappel'       : lang === 'en' ? 'No reminder'      : 'Sem lembrete'],
                [1,  lang === 'fr' ? '1 jour avant'      : lang === 'en' ? '1 day before'     : '1 dia antes'],
                [3,  lang === 'fr' ? '3 jours avant'     : lang === 'en' ? '3 days before'    : '3 dias antes'],
                [7,  lang === 'fr' ? '7 jours avant'     : lang === 'en' ? '7 days before'    : '7 dias antes'],
                [14, lang === 'fr' ? '14 jours avant'    : lang === 'en' ? '14 days before'   : '14 dias antes'],
                [30, lang === 'fr' ? '30 jours avant'    : lang === 'en' ? '30 days before'   : '30 dias antes'],
              ].map(([val, label]) => (
                <option key={val} value={val as number}>{label as string}</option>
              ))}
            </select>
          </div>

          {/* Cor */}
          <div>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--muted)' }}>
              {lang === 'fr' ? 'Couleur' : lang === 'en' ? 'Color' : 'Cor'}
            </label>
            <div className="flex gap-2 flex-wrap">
              {CORES.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCor(c)}
                  className="w-7 h-7 rounded-full transition-transform"
                  style={{
                    background: c,
                    transform: cor === c ? 'scale(1.25)' : 'scale(1)',
                    outline: cor === c ? `2px solid ${c}` : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>
          </div>

          {erro && (
            <p className="text-sm px-3 py-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
              {erro}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}>
              {t(tx.common.cancel)}
            </button>
            <button type="submit" disabled={pending} className="flex-1 py-2.5 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ background: 'var(--accent)' }}>
              {pending ? t(tx.calendar2.saving) : evento ? t(tx.common.save) : t(tx.common.create)}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
