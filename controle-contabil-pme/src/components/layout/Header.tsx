import { createClient } from '@/lib/supabase-server'
import LogoutButton from './LogoutButton'
import BuscaGlobal from './BuscaGlobal'
import HamburgerButton from './HamburgerButton'
import NotificacoesDropdown, { type Notificacao } from './NotificacoesDropdown'

function proximoPrazoGST(): { label: string; diasRestantes: number } | null {
  const hoje = new Date()
  const ano = hoje.getFullYear()
  // Prazos de remessa QST/GST trimestral Quebec: Jan31, Apr30, Jul31, Oct31
  const prazos = [
    new Date(ano, 0, 31),
    new Date(ano, 3, 30),
    new Date(ano, 6, 31),
    new Date(ano, 9, 31),
    new Date(ano + 1, 0, 31),
  ]
  const proximo = prazos.find(d => d >= hoje)
  if (!proximo) return null
  const dias = Math.ceil((proximo.getTime() - hoje.getTime()) / 86400000)
  if (dias > 21) return null
  const label = proximo.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' })
  return { label, diasRestantes: dias }
}

export default async function Header() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const notificacoes: Notificacao[] = []

  if (user) {
    const hoje = new Date().toISOString().split('T')[0]

    const [
      { data: faturasVencidas },
      { data: contas },
    ] = await Promise.all([
      supabase
        .from('faturas')
        .select('id, numero, clientes(nome), data_vencimento')
        .eq('user_id', user.id)
        .eq('status', 'enviada')
        .lt('data_vencimento', hoje)
        .order('data_vencimento', { ascending: true })
        .limit(5),
      supabase
        .from('contas')
        .select('saldo_inicial')
        .eq('user_id', user.id),
    ])

    // Faturas vencidas
    for (const f of faturasVencidas ?? []) {
      const nomeCli = (f.clientes as unknown as { nome: string } | null)?.nome ?? '—'
      const diasAtraso = Math.floor((new Date().getTime() - new Date(f.data_vencimento + 'T12:00:00').getTime()) / 86400000)
      notificacoes.push({
        id: `fatura-${f.id}`,
        tipo: 'fatura_vencida',
        titulo: `Facture ${f.numero} en retard`,
        subtitulo: `${nomeCli} · ${diasAtraso}j de retard`,
        href: `/dashboard/faturas/${f.id}`,
        urgente: true,
      })
    }

    // Prazo GST/QST próximo
    const prazo = proximoPrazoGST()
    if (prazo) {
      notificacoes.push({
        id: 'gst-prazo',
        tipo: 'gst_prazo',
        titulo: `Remise GST/QST — ${prazo.label}`,
        subtitulo: `Dans ${prazo.diasRestantes} jour${prazo.diasRestantes > 1 ? 's' : ''}`,
        href: '/dashboard/relatorios',
        urgente: prazo.diasRestantes <= 7,
      })
    }

    // Saldo baixo (< $500 no total das contas)
    const totalSaldo = (contas ?? []).reduce((s, c) => s + (c.saldo_inicial ?? 0), 0)
    if (totalSaldo < 500 && (contas ?? []).length > 0) {
      notificacoes.push({
        id: 'saldo-baixo',
        tipo: 'saldo_baixo',
        titulo: 'Solde bas',
        subtitulo: `Solde total: $${totalSaldo.toLocaleString('fr-CA', { minimumFractionDigits: 2 })}`,
        href: '/dashboard/contas',
        urgente: true,
      })
    }
  }

  return (
    <header
      className="fixed top-0 right-0 flex items-center justify-between px-4 md:px-6 z-30"
      style={{
        left: 'var(--sidebar-width)',
        height: 'var(--header-height)',
        background: 'var(--background)',
        borderBottom: '1px solid var(--sidebar-border)',
      }}
    >
      {/* Hambúrguer (mobile) + Busca */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <HamburgerButton />
        <div className="hidden sm:block">
          <BuscaGlobal />
        </div>
      </div>

      {/* Ações do usuário */}
      <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
        {/* Notificações */}
        <NotificacoesDropdown notificacoes={notificacoes} />

        {/* Perfil + logout */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden md:block">
            <p className="text-sm font-medium" style={{ color: 'var(--foreground)' }}>
              {user?.email?.split('@')[0] ?? 'Utilisateur'}
            </p>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {user?.email ?? ''}
            </p>
          </div>
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0"
            style={{ background: 'var(--accent)' }}
          >
            {user?.email?.[0]?.toUpperCase() ?? 'U'}
          </div>
        </div>

        <LogoutButton />
      </div>
    </header>
  )
}
