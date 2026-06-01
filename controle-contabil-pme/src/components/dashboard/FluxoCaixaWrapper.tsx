'use client'

import dynamic from 'next/dynamic'
import type { PontoFluxo } from '@/types'

// Dynamic import com ssr:false só pode ser usado em Client Components
const FluxoCaixaChart = dynamic(() => import('./FluxoCaixaChart'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-60" style={{ color: 'var(--muted)' }}>
      <p className="text-sm">Chargement du graphique...</p>
    </div>
  ),
})

export default function FluxoCaixaWrapper({ dados }: { dados: PontoFluxo[] }) {
  return <FluxoCaixaChart dados={dados} />
}
