'use client'

export default function BotaoImprimir({ label }: { label: string }) {
  return (
    <button
      onClick={() => window.print()}
      style={{
        position: 'fixed', top: '24px', right: '24px',
        background: '#4f46e5', color: '#fff', border: 'none',
        padding: '10px 20px', borderRadius: '8px',
        fontSize: '14px', fontWeight: 600, cursor: 'pointer', zIndex: 10,
      }}
    >
      {label}
    </button>
  )
}
