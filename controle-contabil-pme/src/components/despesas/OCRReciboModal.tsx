'use client'

import { useState, useRef } from 'react'
import type { Categoria, Conta, Funcionario } from '@/types'
import DespesaModal from './DespesaModal'
import { useLanguage, tx } from '@/contexts/LanguageContext'

interface DadosOCR {
  fornecedor: string | null
  descricao: string
  valor: number | null
  data: string | null
  gst: number
  qst: number
  categoria_sugerida: string | null
}

interface DespesaPreenchida {
  id: string
  user_id: string
  descricao: string
  valor: number
  data: string
  categoria_id: string | null
  conta_id: string | null
  tipo: 'fixa' | 'variavel' | 'quilometragem'
  status: 'pendente' | 'pago'
  km: number | null
  taxa_km: number | null
  funcionario_id: string | null
  observacao: string | null
  created_at: string
}

interface OCRReciboModalProps {
  categorias: Categoria[]
  contas: Conta[]
  funcionarios: Funcionario[]
  onClose: () => void
}

function hoje(): string {
  return new Date().toISOString().split('T')[0]
}

// Comprime imagem para < 3.5 MB (base64 ocupa +33%, limite Anthropic é 5 MB base64)
async function comprimirImagem(file: File, maxBytes = 3.5 * 1024 * 1024): Promise<File> {
  if (file.size <= maxBytes) return file

  return new Promise(resolve => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement('canvas')

      // Reduz dimensões se > 2400px (fotos de celular)
      let { width, height } = img
      const maxDim = 2400
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round(height * maxDim / width)
          width = maxDim
        } else {
          width = Math.round(width * maxDim / height)
          height = maxDim
        }
      }
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)

      // Tenta qualidade 0.85 → 0.65 → 0.45 até ficar < maxBytes
      let quality = 0.85
      const tentar = () => {
        canvas.toBlob(blob => {
          if (!blob) { resolve(file); return }
          if (blob.size <= maxBytes || quality <= 0.35) {
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }))
          } else {
            quality -= 0.2
            tentar()
          }
        }, 'image/jpeg', quality)
      }
      tentar()
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
    img.src = url
  })
}

function encontrarCategoria(categorias: Categoria[], sugerida: string | null): string | null {
  if (!sugerida) return null
  const lower = sugerida.toLowerCase()
  return categorias.find(c =>
    c.tipo === 'despesa' && c.nome.toLowerCase().includes(lower)
  )?.id ?? null
}

export default function OCRReciboModal({ categorias, contas, funcionarios, onClose }: OCRReciboModalProps) {
  const { t } = useLanguage()
  const [etapa, setEtapa] = useState<'upload' | 'processando' | 'confirmar'>('upload')
  const [preview, setPreview] = useState<string | null>(null)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [dadosOCR, setDadosOCR] = useState<DadosOCR | null>(null)
  const [despesaPreenchida, setDespesaPreenchida] = useState<DespesaPreenchida | null>(null)
  const [comprimindo, setComprimindo] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleArquivo(file: File) {
    if (!file.type.startsWith('image/')) {
      setErro('Apenas imagens JPG, PNG, GIF ou WebP são aceitas.')
      return
    }
    setErro(null)

    // Comprime se > 3.5 MB (base64 +33% → limite Anthropic 5 MB)
    let fileProcessado = file
    if (file.size > 3.5 * 1024 * 1024) {
      setComprimindo(true)
      fileProcessado = await comprimirImagem(file)
      setComprimindo(false)
    }

    setArquivo(fileProcessado)
    const reader = new FileReader()
    reader.onload = e => setPreview(e.target?.result as string)
    reader.readAsDataURL(fileProcessado)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleArquivo(file)
  }

  async function handleProcessar() {
    if (!arquivo) return
    setEtapa('processando')
    setErro(null)

    const form = new FormData()
    form.append('imagem', arquivo)

    try {
      const res = await fetch('/api/despesas/ocr', { method: 'POST', body: form })
      const json = await res.json()

      if (!res.ok) {
        setErro(json.error ?? 'Erro ao processar recibo.')
        setEtapa('upload')
        return
      }

      const dados: DadosOCR = json
      setDadosOCR(dados)

      const categoria_id = encontrarCategoria(categorias, dados.categoria_sugerida)
      const obs = [
        dados.fornecedor ? `Fornecedor: ${dados.fornecedor}` : null,
        dados.gst > 0 ? `GST: $${dados.gst.toFixed(2)}` : null,
        dados.qst > 0 ? `QST: $${dados.qst.toFixed(2)}` : null,
      ].filter(Boolean).join(' | ')

      setDespesaPreenchida({
        id: '',
        user_id: '',
        descricao: dados.descricao || (dados.fornecedor ?? 'Despesa via recibo'),
        valor: dados.valor ?? 0,
        data: dados.data ?? hoje(),
        categoria_id,
        conta_id: null,
        tipo: 'variavel',
        status: 'pago',
        km: null,
        taxa_km: null,
        funcionario_id: null,
        observacao: obs || null,
        created_at: new Date().toISOString(),
      })

      setEtapa('confirmar')
    } catch {
      setErro('Erro de conexão. Verifique sua API key e tente novamente.')
      setEtapa('upload')
    }
  }

  if (etapa === 'confirmar' && despesaPreenchida) {
    return (
      <DespesaModal
        despesa={despesaPreenchida}
        categorias={categorias}
        contas={contas}
        funcionarios={funcionarios}
        onClose={onClose}
        tituloExtra={`(${t(tx.ocr.prefilled)})`}
      />
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)' }}>
      <div className="w-full max-w-md rounded-2xl p-6 space-y-5" style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--foreground)' }}>
              {t(tx.ocr.title)}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              {t(tx.ocr.subtitle)}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg" style={{ color: 'var(--muted)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {etapa === 'upload' && (
          <>
            {/* Drop zone */}
            <div
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
              onClick={() => inputRef.current?.click()}
              className="rounded-xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors"
              style={{
                border: '2px dashed var(--border)',
                minHeight: 200,
                background: preview ? 'transparent' : 'color-mix(in srgb, var(--accent) 4%, transparent)',
              }}
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Recibo" className="max-h-48 rounded-lg object-contain" />
              ) : (
                <>
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                      {t(tx.ocr.dragOrClick)}
                    </p>
                    <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{t(tx.ocr.formats)}</p>
                  </div>
                </>
              )}
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={e => { if (e.target.files?.[0]) handleArquivo(e.target.files[0]) }}
            />

            {comprimindo && (
              <p className="text-xs px-3 py-2 rounded-lg text-center" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)' }}>
                ⏳ {t(tx.ocr.compressing)}
              </p>
            )}

            {arquivo && !comprimindo && (
              <p className="text-xs text-center" style={{ color: 'var(--muted)' }}>
                {(arquivo.size / 1024 / 1024).toFixed(2)} MB {t(tx.ocr.ready)}
              </p>
            )}

            {erro && (
              <p className="text-sm px-3 py-2 rounded-lg" style={{ background: 'color-mix(in srgb, var(--danger) 10%, transparent)', color: 'var(--danger)' }}>
                {erro}
              </p>
            )}

            <div className="flex gap-3">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg text-sm font-medium" style={{ border: '1px solid var(--border)', color: 'var(--muted)' }}>
                {t(tx.common.cancel)}
              </button>
              <button
                type="button"
                onClick={handleProcessar}
                disabled={!arquivo || comprimindo}
                className="flex-1 py-2.5 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                style={{ background: 'var(--accent)' }}
              >
                {t(tx.ocr.analyzeBtn)}
              </button>
            </div>
          </>
        )}

        {etapa === 'processando' && (
          <div className="flex flex-col items-center gap-4 py-10">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--accent)' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="animate-spin">
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
                {t(tx.ocr.analyzing)}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                {t(tx.ocr.aiReading)}
              </p>
            </div>
            {dadosOCR === null && preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Recibo" className="max-h-32 rounded-lg object-contain opacity-50" />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
