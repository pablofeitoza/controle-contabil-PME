'use client'

import { useState, useRef, useEffect } from 'react'
import { useLanguage, tx } from '@/contexts/LanguageContext'

interface Mensagem {
  role: 'user' | 'assistant'
  content: string
}

function IconeSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

function IconeBot() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}

function parseMarkdownSimples(texto: string): React.ReactNode {
  const linhas = texto.split('\n')
  return linhas.map((linha, i) => {
    if (linha.startsWith('### ')) return <h3 key={i} className="text-sm font-semibold mt-3 mb-1" style={{ color: 'var(--foreground)' }}>{linha.slice(4)}</h3>
    if (linha.startsWith('## ')) return <h2 key={i} className="text-sm font-bold mt-3 mb-1" style={{ color: 'var(--foreground)' }}>{linha.slice(3)}</h2>
    if (linha.startsWith('- ') || linha.startsWith('* ')) {
      return <li key={i} className="text-sm ml-4 list-disc" style={{ color: 'var(--foreground)' }}>{linha.slice(2)}</li>
    }
    if (linha.trim() === '') return <div key={i} className="h-2" />
    const partes = linha.split(/(\*\*[^*]+\*\*)/)
    return (
      <p key={i} className="text-sm leading-relaxed" style={{ color: 'var(--foreground)' }}>
        {partes.map((p, j) =>
          p.startsWith('**') && p.endsWith('**')
            ? <strong key={j}>{p.slice(2, -2)}</strong>
            : p
        )}
      </p>
    )
  })
}

export default function AssistenteClient() {
  const { t, lang } = useLanguage()
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [input, setInput] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  function limparConversa() {
    setMensagens([])
    setErro(null)
    setInput('')
  }

  const SUGESTOES: Record<string, string[]> = {
    fr: [
      'Quels sont mes trois plus gros postes de dépenses ce mois-ci?',
      'Combien dois-je à Revenu Québec en GST/QST?',
      'Quelles factures sont en retard de paiement?',
      "Quel est le coût total de ma masse salariale ce mois?",
      'Quel est mon résultat net ce mois-ci?',
      'Quelles sont mes recettes ce trimestre?',
    ],
    en: [
      'What are my top 3 expense categories this month?',
      'How much do I owe Revenu Québec in GST/QST?',
      'Which invoices are overdue?',
      'What is my total payroll cost this month?',
      'Am I on track to hit my revenue goal?',
      'Show me a summary of my cash flow.',
    ],
    pt: [
      'Quais são meus 3 maiores gastos este mês?',
      'Quanto devo ao Revenu Québec em GST/QST?',
      'Quais faturas estão vencidas?',
      'Qual é o custo total da folha de pagamento?',
      'Qual é meu resultado líquido este mês?',
      'Me mostre um resumo do fluxo de caixa.',
    ],
  }

  const sugestoes = SUGESTOES[lang] ?? SUGESTOES['fr']

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens, carregando])

  async function enviar(texto?: string) {
    const pergunta = (texto ?? input).trim()
    if (!pergunta || carregando) return

    const novasMensagens: Mensagem[] = [...mensagens, { role: 'user', content: pergunta }]
    setMensagens(novasMensagens)
    setInput('')
    setErro(null)
    setCarregando(true)

    try {
      const res = await fetch('/api/assistente/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: novasMensagens.map(m => ({ role: m.role, content: m.content })),
        }),
      })

      if (!res.ok) {
        setErro(t(tx.assistant2.errorApi))
        setCarregando(false)
        return
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let resposta = ''

      setMensagens(prev => [...prev, { role: 'assistant', content: '' }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        resposta += decoder.decode(value, { stream: true })
        setMensagens(prev => {
          const copia = [...prev]
          copia[copia.length - 1] = { role: 'assistant', content: resposta }
          return copia
        })
      }
    } catch {
      setErro(t(tx.assistant2.errorNet))
    } finally {
      setCarregando(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      enviar()
    }
  }

  return (
    <div className="flex flex-col h-full" style={{ maxHeight: 'calc(100vh - 80px)' }}>
      {/* Header */}
      <div className="flex-none mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>{t(tx.assistant2.title)}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            {t(tx.assistant2.subtitle)}
          </p>
        </div>
        {mensagens.length > 0 && (
          <button
            onClick={limparConversa}
            className="flex-none px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            style={{ border: '1px solid var(--card-border)', color: 'var(--muted)' }}
          >
            {lang === 'fr' ? 'Effacer' : lang === 'en' ? 'Clear' : 'Limpar'}
          </button>
        )}
      </div>

      {/* Área de mensagens */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 min-h-0">
        {mensagens.length === 0 && (
          <div className="space-y-6">
            {/* Boas-vindas */}
            <div className="rounded-2xl p-6 text-center" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h2 className="text-base font-semibold mb-1" style={{ color: 'var(--foreground)' }}>
                {t(tx.assistant2.welcome)}
              </h2>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                {t(tx.assistant2.welcomeMsg)}
              </p>
            </div>

            {/* Sugestões */}
            <div>
              <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--muted)' }}>
                {t(tx.assistant2.suggestions)}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sugestoes.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => enviar(s)}
                    className="text-left px-4 py-3 rounded-xl text-sm transition-colors"
                    style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {mensagens.map((m, i) => (
          <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div
              className="flex-none w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={m.role === 'assistant'
                ? { background: 'color-mix(in srgb, var(--accent) 15%, transparent)', color: 'var(--accent)' }
                : { background: 'color-mix(in srgb, var(--success) 15%, transparent)', color: 'var(--success)' }
              }
            >
              {m.role === 'assistant' ? <IconeBot /> : 'U'}
            </div>

            <div
              className="max-w-[75%] rounded-2xl px-4 py-3 space-y-1"
              style={m.role === 'user'
                ? { background: 'var(--accent)', color: 'white' }
                : { background: 'var(--card-bg)', border: '1px solid var(--card-border)' }
              }
            >
              {m.role === 'user'
                ? <p className="text-sm">{m.content}</p>
                : <div>{parseMarkdownSimples(m.content)}</div>
              }
            </div>
          </div>
        ))}

        {carregando && mensagens[mensagens.length - 1]?.role !== 'assistant' && (
          <div className="flex gap-3">
            <div className="flex-none w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 15%, transparent)', color: 'var(--accent)' }}>
              <IconeBot />
            </div>
            <div className="rounded-2xl px-4 py-3" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <div className="flex gap-1 items-center h-5">
                {[0, 1, 2].map(j => (
                  <span key={j} className="w-2 h-2 rounded-full animate-bounce" style={{ background: 'var(--muted)', animationDelay: `${j * 0.15}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}

        {erro && (
          <div className="px-4 py-3 rounded-xl text-sm" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)' }}>
            {erro}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex-none mt-4">
        <div
          className="flex items-end gap-3 rounded-2xl px-4 py-3"
          style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => {
              setInput(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
            }}
            onKeyDown={handleKeyDown}
            placeholder={t(tx.assistant2.placeholder)}
            rows={1}
            className="flex-1 resize-none bg-transparent text-sm outline-none"
            style={{ color: 'var(--foreground)', maxHeight: 120, minHeight: 24, overflowY: 'auto' }}
          />
          <button
            onClick={() => enviar()}
            disabled={!input.trim() || carregando}
            className="flex-none w-9 h-9 rounded-xl flex items-center justify-center text-white disabled:opacity-40 transition-opacity"
            style={{ background: 'var(--accent)' }}
          >
            <IconeSend />
          </button>
        </div>
        <p className="text-xs mt-1.5 text-center" style={{ color: 'var(--muted)' }}>
          {t(tx.assistant2.enterHint)}
        </p>
      </div>
    </div>
  )
}
