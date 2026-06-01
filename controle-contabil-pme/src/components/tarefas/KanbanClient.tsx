'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { moverTarefa, deletarTarefa } from '@/lib/actions/tarefas'
import TarefaModal from './TarefaModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'
import type { Tarefa, TarefaStatus } from '@/types'

interface KanbanClientProps {
  tarefas: Tarefa[]
}

const COLUNAS: { status: TarefaStatus; labelKey: { fr: string; en: string; pt: string }; cor: string; bg: string }[] = [
  { status: 'pendente',     labelKey: tx.status.todo,       cor: '#f97316', bg: 'rgba(249,115,22,0.08)' },
  { status: 'em_andamento', labelKey: tx.status.inProgress, cor: '#6366f1', bg: 'rgba(99,102,241,0.08)' },
  { status: 'concluido',    labelKey: tx.status.done,       cor: '#22c55e', bg: 'rgba(34,197,94,0.08)' },
]

const PRIORIDADE_COR: Record<string, string> = { baixa: '#22c55e', media: '#eab308', alta: '#ef4444' }

function TarefaCard({ tarefa, onEdit, onMover, onDeletar, movendo, excluindo }: {
  tarefa: Tarefa
  onEdit: (t: Tarefa) => void
  onMover: (id: string, status: TarefaStatus) => void
  onDeletar: (id: string) => void
  movendo: string | null
  excluindo: string | null
}) {
  const { t } = useLanguage()
  const hoje = new Date().toISOString().split('T')[0]
  const vencida = tarefa.data_vencimento && tarefa.data_vencimento < hoje && tarefa.status !== 'concluido'
  const priorLabel = { baixa: t(tx.priority.low), media: t(tx.priority.medium), alta: t(tx.priority.high) }

  const colIndex = COLUNAS.findIndex(c => c.status === tarefa.status)
  const podeMoverEsq = colIndex > 0
  const podeMoverDir = colIndex < COLUNAS.length - 1

  return (
    <div className="rounded-xl p-3 space-y-2" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug" style={{ color: 'var(--foreground)' }}>{tarefa.titulo}</p>
        <div className="flex gap-1 flex-none">
          <button onClick={() => onEdit(tarefa)} className="p-1 rounded" style={{ color: 'var(--muted)' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button onClick={() => onDeletar(tarefa.id)} disabled={excluindo === tarefa.id} className="p-1 rounded" style={{ color: 'var(--danger)' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </div>

      {tarefa.descricao && (
        <p className="text-xs line-clamp-2" style={{ color: 'var(--muted)' }}>{tarefa.descricao}</p>
      )}

      <div className="flex items-center justify-between pt-1">
        <span className="text-xs font-medium" style={{ color: PRIORIDADE_COR[tarefa.prioridade] }}>● {priorLabel[tarefa.prioridade]}</span>
        {tarefa.data_vencimento && (
          <span className="text-xs" style={{ color: vencida ? 'var(--danger)' : 'var(--muted)' }}>
            {vencida ? '⚠ ' : ''}
            {new Date(tarefa.data_vencimento + 'T12:00:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })}
          </span>
        )}
      </div>

      <div className="flex gap-1 pt-1">
        {podeMoverEsq && (
          <button onClick={() => onMover(tarefa.id, COLUNAS[colIndex - 1].status)} disabled={movendo === tarefa.id}
            className="flex-1 py-1 rounded text-xs" style={{ border: '1px solid var(--border)', color: 'var(--muted)' }}>
            ← {t(COLUNAS[colIndex - 1].labelKey)}
          </button>
        )}
        {podeMoverDir && (
          <button onClick={() => onMover(tarefa.id, COLUNAS[colIndex + 1].status)} disabled={movendo === tarefa.id}
            className="flex-1 py-1 rounded text-xs font-medium"
            style={{ background: COLUNAS[colIndex + 1].bg, color: COLUNAS[colIndex + 1].cor, border: `1px solid ${COLUNAS[colIndex + 1].cor}40` }}>
            {t(COLUNAS[colIndex + 1].labelKey)} →
          </button>
        )}
      </div>
    </div>
  )
}

export default function KanbanClient({ tarefas }: KanbanClientProps) {
  const { t } = useLanguage()
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState<Tarefa | null>(null)
  const [statusModal, setStatusModal] = useState<TarefaStatus>('pendente')
  const [movendo, setMovendo] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const router = useRouter()

  async function handleMover(id: string, novoStatus: TarefaStatus) {
    setMovendo(id)
    await moverTarefa(id, novoStatus)
    setMovendo(null)
    router.refresh()
  }

  async function handleDeletar(id: string) {
    if (!confirm(t(tx.common.delete) + '?')) return
    setExcluindo(id)
    await deletarTarefa(id)
    setExcluindo(null)
    router.refresh()
  }

  const totalPendentes = tarefas.filter(t => t.status === 'pendente').length
  const totalAndamento = tarefas.filter(t => t.status === 'em_andamento').length
  const totalConcluidos = tarefas.filter(t => t.status === 'concluido').length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.tasks.title)}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {totalPendentes} {t(tx.status.todo).toLowerCase()} · {totalAndamento} {t(tx.status.inProgress).toLowerCase()} · {totalConcluidos} {t(tx.status.done).toLowerCase()}
          </p>
        </div>
        <button
          onClick={() => { setEditando(null); setStatusModal('pendente'); setModal(true) }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          {t(tx.tasks.new)}
        </button>
      </div>

      {/* Kanban grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {COLUNAS.map(col => {
          const cards = tarefas.filter(t => t.status === col.status)
          return (
            <div key={col.status} className="rounded-xl overflow-hidden" style={{ background: 'var(--background)', border: '1px solid var(--border)' }}>
              {/* Header coluna */}
              <div className="flex items-center justify-between px-4 py-3" style={{ background: col.bg, borderBottom: `2px solid ${col.cor}40` }}>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: col.cor }} />
                  <span className="text-sm font-semibold" style={{ color: col.cor }}>{t(col.labelKey)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: col.cor + '20', color: col.cor }}>
                    {cards.length}
                  </span>
                  <button
                    onClick={() => { setEditando(null); setStatusModal(col.status); setModal(true) }}
                    className="p-1 rounded"
                    style={{ color: col.cor }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </button>
                </div>
              </div>

              {/* Cards */}
              <div className="p-3 space-y-2 min-h-32">
                {cards.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>{t(tx.tasks.noTasks)}</p>
                  </div>
                ) : (
                  cards.map(t => (
                    <TarefaCard
                      key={t.id}
                      tarefa={t}
                      onEdit={t => { setEditando(t); setModal(true) }}
                      onMover={handleMover}
                      onDeletar={handleDeletar}
                      movendo={movendo}
                      excluindo={excluindo}
                    />
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>

      {modal && (
        <TarefaModal
          tarefa={editando}
          statusInicial={statusModal}
          onClose={() => { setModal(false); setEditando(null) }}
        />
      )}
    </div>
  )
}
