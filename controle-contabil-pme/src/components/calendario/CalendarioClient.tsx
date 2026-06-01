'use client'

import { useState } from 'react'
import { deletarEvento } from '@/lib/actions/eventos'
import EventoModal from './EventoModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Evento, EventoGerado } from '@/types'

interface CalendarioClientProps {
  eventos: Evento[]
  eventosGerados: EventoGerado[]
  emailUsuario: string
}

type TodoEvento = (Evento & { origem: 'manual' }) | (EventoGerado & { origem: 'automatico' })

function todosOsEventos(eventos: Evento[], gerados: EventoGerado[]): TodoEvento[] {
  return [
    ...eventos.map(e => ({ ...e, origem: 'manual' as const })),
    ...gerados.map(e => ({ ...e, origem: 'automatico' as const })),
  ].sort((a, b) => a.data.localeCompare(b.data))
}

function eventosDoDia(todos: TodoEvento[], data: string) {
  return todos.filter(e => e.data === data)
}

export default function CalendarioClient({ eventos, eventosGerados, emailUsuario }: CalendarioClientProps) {
  const { t, lang } = useLanguage()
  const hoje = new Date()
  const [mes, setMes] = useState(hoje.getMonth())
  const [ano, setAno] = useState(hoje.getFullYear())
  const [diaSelecionado, setDiaSelecionado] = useState<string | null>(null)
  const [modalEvento, setModalEvento] = useState(false)
  const [eventoEditando, setEventoEditando] = useState<Evento | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [enviandoLembrete, setEnviandoLembrete] = useState<string | null>(null)
  const [msgLembrete, setMsgLembrete] = useState<string | null>(null)

  const locale = lang === 'pt' ? 'pt-BR' : lang === 'en' ? 'en-CA' : 'fr-CA'

  const diasSemana = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2024, 0, 7 + i) // domingo = 7 jan 2024
    return d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 3)
  })

  function nomeMes(m: number, a: number) {
    return new Date(a, m, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  }

  const fmt = (v: number) => `$${v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  function eventoTitulo(e: { tipo: string; titulo: string; autoData?: import('@/types').EventoGeradoAutoData }): string {
    if (e.autoData === undefined) return e.titulo
    const d = e.autoData
    if (e.tipo === 'fatura') {
      return `${t(tx.calendar2.typeInvoice)} ${d.numero ?? ''}${d.clienteNome ? ` — ${d.clienteNome}` : ''}`
    }
    if (e.tipo === 'folha') {
      return `${t(tx.calendar2.payShort)} ${d.periodo ?? ''}${d.clienteNome ? ` — ${d.clienteNome}` : ''}`
    }
    if (e.tipo === 'gst_qst') {
      return `${t(tx.calendar2.gstRemittance)} — ${d.trimestre ?? ''}`
    }
    return e.titulo
  }

  function eventoDescricao(e: { tipo: string; descricao: string | null; autoData?: import('@/types').EventoGeradoAutoData }): string | null {
    if (e.autoData === undefined) return e.descricao
    const d = e.autoData
    if (e.tipo === 'fatura') {
      const status = d.vencida ? `⚠️ ${t(tx.status.overdue)}` : t(tx.status.sent)
      return `${d.total !== undefined ? fmt(d.total) : ''} · ${status}`
    }
    if (e.tipo === 'folha') {
      return `${d.total !== undefined ? fmt(d.total) : ''} · ${t(tx.status.pending)}`
    }
    if (e.tipo === 'gst_qst') {
      return t(tx.calendar2.remittanceDeadline)
    }
    return e.descricao
  }

  const todos = todosOsEventos(eventos, eventosGerados)

  const primeiroDia = new Date(ano, mes, 1).getDay()
  const diasNoMes = new Date(ano, mes + 1, 0).getDate()
  const hojeStr = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`

  function diaStr(d: number) {
    return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }

  function navMes(delta: number) {
    const d = new Date(ano, mes + delta, 1)
    setMes(d.getMonth())
    setAno(d.getFullYear())
    setDiaSelecionado(null)
  }

  async function handleDeletar(id: string) {
    if (!confirm(t(tx.calendar2.confirmDel))) return
    setExcluindo(id)
    await deletarEvento(id)
    setExcluindo(null)
  }

  async function handleEnviarLembrete(evento: TodoEvento) {
    setEnviandoLembrete(evento.id)
    setMsgLembrete(null)
    try {
      const res = await fetch('/api/calendario/lembrete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventoId: evento.id, titulo: evento.titulo, data: evento.data, hora: evento.hora, descricao: evento.descricao, email: emailUsuario }),
      })
      const json = await res.json()
      if (res.ok) setMsgLembrete(`${t(tx.calendar2.reminderSent)} ${emailUsuario}`)
      else setMsgLembrete(json.error ?? 'Erreur')
    } catch {
      setMsgLembrete(t(tx.automations2.connError))
    } finally {
      setEnviandoLembrete(null)
    }
  }

  const eventosDoDiaSelecionado = diaSelecionado ? eventosDoDia(todos, diaSelecionado) : []

  const proximos = todos
    .filter(e => e.data >= hojeStr)
    .slice(0, 8)

  const legendaItens = [
    { cor: '#6366f1', label: t(tx.calendar2.manual) },
    { cor: '#3b82f6', label: t(tx.calendar2.typeGst) },
    { cor: '#ef4444', label: t(tx.calendar2.typeInvoice) },
    { cor: '#f97316', label: t(tx.calendar2.typePayroll) },
    { cor: '#a855f7', label: 'GST/QST' },
    { cor: '#ec4899', label: t(tx.calendar2.typeTask) },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.calendar2.title)}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{t(tx.calendar2.subtitle)}</p>
        </div>
        <button
          onClick={() => { setEventoEditando(null); setDiaSelecionado(null); setModalEvento(true) }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t(tx.calendar2.newEvent)}
        </button>
      </div>

      {msgLembrete && (
        <div className="px-4 py-3 rounded-xl text-sm" style={{ background: 'color-mix(in srgb, var(--success) 10%, transparent)', color: 'var(--success)', border: '1px solid color-mix(in srgb, var(--success) 30%, transparent)' }}>
          {msgLembrete}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Calendário mensal */}
        <div className="xl:col-span-2 rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          {/* Navegação mês */}
          <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <button onClick={() => navMes(-1)} className="p-1.5 rounded-lg" style={{ color: 'var(--muted)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <h2 className="text-base font-semibold capitalize" style={{ color: 'var(--foreground)' }}>
              {nomeMes(mes, ano)}
            </h2>
            <button onClick={() => navMes(1)} className="p-1.5 rounded-lg" style={{ color: 'var(--muted)' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>

          {/* Grid dias da semana */}
          <div className="grid grid-cols-7 text-center">
            {diasSemana.map((d, i) => (
              <div key={i} className="py-2 text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{d}</div>
            ))}
          </div>

          {/* Grid dias */}
          <div className="grid grid-cols-7">
            {Array.from({ length: primeiroDia }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 p-1" style={{ borderTop: '1px solid var(--card-border)' }} />
            ))}

            {Array.from({ length: diasNoMes }).map((_, i) => {
              const d = i + 1
              const ds = diaStr(d)
              const evts = eventosDoDia(todos, ds)
              const isHoje = ds === hojeStr
              const isSelecionado = ds === diaSelecionado

              return (
                <div
                  key={d}
                  onClick={() => setDiaSelecionado(isSelecionado ? null : ds)}
                  className="h-20 p-1.5 cursor-pointer transition-colors"
                  style={{
                    borderTop: '1px solid var(--card-border)',
                    background: isSelecionado
                      ? 'color-mix(in srgb, var(--accent) 8%, transparent)'
                      : 'transparent',
                  }}
                >
                  <span
                    className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium mb-1"
                    style={{
                      background: isHoje ? 'var(--accent)' : 'transparent',
                      color: isHoje ? 'white' : 'var(--foreground)',
                      fontWeight: isHoje ? 700 : 500,
                    }}
                  >
                    {d}
                  </span>
                  <div className="space-y-0.5 overflow-hidden">
                    {evts.slice(0, 2).map((e, j) => (
                      <div
                        key={j}
                        className="text-xs px-1 rounded truncate"
                        style={{ background: e.cor + '25', color: e.cor, fontSize: 10 }}
                      >
                        {eventoTitulo(e)}
                      </div>
                    ))}
                    {evts.length > 2 && (
                      <div className="text-xs" style={{ color: 'var(--muted)', fontSize: 10 }}>
                        +{evts.length - 2}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Painel lateral */}
        <div className="space-y-4">
          {/* Eventos do dia selecionado */}
          {diaSelecionado && (
            <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--card-border)' }}>
                <h3 className="text-sm font-semibold capitalize" style={{ color: 'var(--foreground)' }}>
                  {new Date(diaSelecionado + 'T12:00:00').toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                </h3>
                <button
                  onClick={() => { setEventoEditando(null); setModalEvento(true) }}
                  className="p-1 rounded-lg"
                  style={{ color: 'var(--accent)' }}
                  title={t(tx.calendar2.newEvent)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </button>
              </div>

              {eventosDoDiaSelecionado.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.calendar2.noUpcoming)}</p>
                  <button onClick={() => { setEventoEditando(null); setModalEvento(true) }} className="text-xs mt-2" style={{ color: 'var(--accent)' }}>
                    + {t(tx.calendar2.newEvent)}
                  </button>
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: 'var(--card-border)' }}>
                  {eventosDoDiaSelecionado.map(e => (
                    <div key={e.id} className="px-4 py-3 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full flex-none mt-1" style={{ background: e.cor }} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>{eventoTitulo(e)}</p>
                            {e.hora && <p className="text-xs" style={{ color: 'var(--muted)' }}>{e.hora.slice(0, 5)}</p>}
                            {eventoDescricao(e) && <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{eventoDescricao(e)}</p>}
                          </div>
                        </div>
                        <div className="flex gap-1 flex-none">
                          <button
                            onClick={() => handleEnviarLembrete(e)}
                            disabled={enviandoLembrete === e.id}
                            className="p-1.5 rounded-lg"
                            style={{ color: 'var(--muted)' }}
                            title={t(tx.calendar2.sendReminder)}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                          </button>
                          {e.origem === 'manual' && (
                            <>
                              <button onClick={() => { setEventoEditando(e as Evento); setModalEvento(true) }} className="p-1.5 rounded-lg" style={{ color: 'var(--muted)' }}>
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                              </button>
                              <button onClick={() => handleDeletar(e.id)} disabled={excluindo === e.id} className="p-1.5 rounded-lg" style={{ color: 'var(--danger)' }}>
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Próximos eventos */}
          <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--card-border)' }}>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>{t(tx.calendar2.upcoming)}</h3>
            </div>
            {proximos.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm" style={{ color: 'var(--muted)' }}>{t(tx.calendar2.noUpcoming)}</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--card-border)' }}>
                {proximos.map(e => {
                  const dataEvt = new Date(e.data + 'T12:00:00')
                  const diffDias = Math.ceil((dataEvt.getTime() - new Date(hojeStr + 'T00:00:00').getTime()) / 86400000)
                  return (
                    <div
                      key={e.id}
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer"
                      onClick={() => {
                        const d = new Date(e.data + 'T12:00:00')
                        setMes(d.getMonth())
                        setAno(d.getFullYear())
                        setDiaSelecionado(e.data)
                      }}
                    >
                      <div className="w-1.5 h-10 rounded-full flex-none" style={{ background: e.cor }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--foreground)' }}>{eventoTitulo(e)}</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>
                          {dataEvt.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
                          {e.hora && ` · ${e.hora.slice(0, 5)}`}
                        </p>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full flex-none" style={{ background: 'color-mix(in srgb, var(--muted) 12%, transparent)', color: 'var(--muted)' }}>
                        {diffDias === 0 ? t(tx.calendar2.today) : `${diffDias}j`}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Legenda */}
          <div className="rounded-xl p-4 space-y-2" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <p className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>{lang === 'fr' ? 'Légende' : lang === 'en' ? 'Legend' : 'Legenda'}</p>
            {legendaItens.map(item => (
              <div key={item.cor} className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ background: item.cor }} />
                <span className="text-xs" style={{ color: 'var(--muted)' }}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal */}
      {modalEvento && (
        <EventoModal
          evento={eventoEditando}
          dataInicial={diaSelecionado ?? undefined}
          onClose={() => { setModalEvento(false); setEventoEditando(null) }}
        />
      )}
    </div>
  )
}
