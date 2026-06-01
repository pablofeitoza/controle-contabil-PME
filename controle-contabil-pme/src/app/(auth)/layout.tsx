export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'var(--background)' }}
    >
      <div className="w-full max-w-[420px]">
        {/* Logo */}
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div
            className="flex items-center justify-center w-10 h-10 rounded-xl text-white text-base font-bold"
            style={{ background: 'var(--accent)' }}
          >
            FC
          </div>
          <div>
            <p className="text-lg font-bold" style={{ color: 'var(--foreground)' }}>FinControl</p>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>PME Québec</p>
          </div>
        </div>

        {/* Card de autenticação */}
        <div
          className="rounded-2xl p-8 shadow-sm"
          style={{
            background: 'var(--card-bg)',
            border: '1px solid var(--card-border)',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
