import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import OnboardingModal from '@/components/empresa/OnboardingModal'
import OnboardingChecklist from '@/components/empresa/OnboardingChecklist'
import { MobileSidebarProvider } from '@/components/layout/MobileSidebarContext'
import { getEmpresaAtiva, getTodasEmpresas } from '@/lib/empresa-ativa'
import { LanguageProvider } from '@/contexts/LanguageContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { createClient } from '@/lib/supabase-server'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [empresas, empresaAtiva] = await Promise.all([
    getTodasEmpresas(),
    getEmpresaAtiva(),
  ])

  // Dados para checklist de onboarding
  let temConta = false
  let temCliente = false
  let temFatura = false

  if (empresas.length > 0) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const [{ count: cContas }, { count: cClientes }, { count: cFaturas }] = await Promise.all([
        supabase.from('contas').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('clientes').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('faturas').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
      ])
      temConta   = (cContas   ?? 0) > 0
      temCliente = (cClientes ?? 0) > 0
      temFatura  = (cFaturas  ?? 0) > 0
    }
  }

  const mostrarChecklist = empresas.length > 0 && (!temConta || !temCliente || !temFatura)

  return (
    <ThemeProvider>
    <LanguageProvider>
    <MobileSidebarProvider>
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      <Sidebar empresas={empresas} empresaAtiva={empresaAtiva} />
      <Header />

      <main
        className="min-h-screen"
        style={{
          marginLeft: 'var(--sidebar-width)',
          paddingTop: 'var(--header-height)',
        }}
      >
        <div className="p-4 md:p-6 lg:p-8">
          {mostrarChecklist && (
            <OnboardingChecklist
              temConta={temConta}
              temCliente={temCliente}
              temFatura={temFatura}
            />
          )}
          {children}
        </div>
      </main>

      {/* Onboarding: exibido somente para novos usuários sem empresa */}
      {empresas.length === 0 && <OnboardingModal />}
    </div>
    </MobileSidebarProvider>
    </LanguageProvider>
    </ThemeProvider>
  )
}
