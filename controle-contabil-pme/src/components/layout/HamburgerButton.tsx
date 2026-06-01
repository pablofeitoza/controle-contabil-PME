'use client'

import { useMobileSidebar } from './MobileSidebarContext'

export default function HamburgerButton() {
  const { toggle } = useMobileSidebar()

  return (
    <button
      onClick={toggle}
      className="hamburger-btn p-2 rounded-lg"
      style={{ color: 'var(--muted)' }}
      aria-label="Menu"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="3" y1="6"  x2="21" y2="6"  />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    </button>
  )
}
