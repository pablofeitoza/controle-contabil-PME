import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const TIPOS_SUPORTADOS = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const
type TipoImagem = (typeof TIPOS_SUPORTADOS)[number]

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const formData = await req.formData()
  const file = formData.get('imagem') as File | null
  if (!file) return NextResponse.json({ error: 'Imagem obrigatória' }, { status: 400 })

  if (!TIPOS_SUPORTADOS.includes(file.type as TipoImagem)) {
    return NextResponse.json({ error: 'Formato não suportado. Use JPG, PNG, GIF ou WebP.' }, { status: 415 })
  }

  // Base64 adiciona ~33% — limite real da Anthropic é 5 MB base64 ≈ 3.75 MB raw
  if (file.size > 3.75 * 1024 * 1024) {
    return NextResponse.json({ error: 'Imagem muito grande. Tente com uma foto de menor resolução.' }, { status: 413 })
  }

  const buffer = await file.arrayBuffer()
  const base64 = Buffer.from(buffer).toString('base64')

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY não configurada no servidor.' }, { status: 503 })
  }

  let response
  try {
    response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: file.type as TipoImagem, data: base64 },
          },
          {
            type: 'text',
            text: `Analyse ce reçu/facture et extrait les informations en JSON strict:
{
  "fornecedor": "nom du fournisseur (string ou null)",
  "descricao": "courte description de l'achat (string)",
  "valor": 12.34,
  "data": "YYYY-MM-DD ou null",
  "gst": 0.62,
  "qst": 1.23,
  "categoria_sugerida": "une parmi: Loyer/Aluguel | Salaires/Salários | Fournisseurs/Fornecedores | Impôts/Impostos | Autres dépenses/Outras Despesas"
}
Réponds UNIQUEMENT avec le JSON valide, sans markdown ni texte. Utilise null pour les champs non visibles. Le valor doit être le montant AVANT taxes. gst et qst sont 0 si non visibles.`,
          },
        ],
      }],
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro na API Anthropic'
    return NextResponse.json({ error: `Falha ao processar recibo: ${msg}` }, { status: 502 })
  }

  const text = response.content[0].type === 'text' ? response.content[0].text.trim() : ''

  // Extrai JSON mesmo quando Claude envolve em markdown code blocks
  const jsonStr = (() => {
    // Tenta extrair bloco ```json ... ``` ou ``` ... ```
    const blocoMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/)
    if (blocoMatch) return blocoMatch[1].trim()
    // Tenta encontrar o objeto JSON diretamente { ... }
    const objetoMatch = text.match(/\{[\s\S]*\}/)
    if (objetoMatch) return objetoMatch[0]
    return text
  })()

  try {
    const json = JSON.parse(jsonStr)
    return NextResponse.json(json)
  } catch {
    return NextResponse.json({ error: 'Não foi possível extrair dados do recibo. Tente com uma imagem mais nítida.' }, { status: 422 })
  }
}
