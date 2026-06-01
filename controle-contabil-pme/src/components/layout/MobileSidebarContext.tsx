'use client'

import { createContext, useContext, useState, ReactNode } from 'react'

interface MobileSidebarContextValue {
  aberta: boolean
  toggle: () => void
  fechar: () => void
}

const MobileSidebarContext = createContext<MobileSidebarContextValue>({
  aberta: false,
  toggle: () => {},
  fechar: () => {},
})

export function MobileSidebarProvider({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState(false)
  const toggle = () => setAberta(v => !v)
  const fechar = () => setAberta(false)

  return (
    <MobileSidebarContext.Provider value={{ aberta, toggle, fechar }}>
      {children}
      {/* Overlay escuro para fechar a sidebar no mobile */}
      {aberta && (
        <div
          className="fixed inset-0 z-30 md:hidden"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={fechar}
        />
      )}
    </MobileSidebarContext.Provider>
  )
}

export function useMobileSidebar() {
  return useContext(MobileSidebarContext)
}
