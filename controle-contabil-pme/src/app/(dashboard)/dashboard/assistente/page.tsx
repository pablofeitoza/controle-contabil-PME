import type { Metadata } from 'next'
import AssistenteClient from '@/components/assistente/AssistenteClient'

export const metadata: Metadata = { title: 'Assistant IA' }

export default function AssistentePage() {
  return <AssistenteClient />
}
