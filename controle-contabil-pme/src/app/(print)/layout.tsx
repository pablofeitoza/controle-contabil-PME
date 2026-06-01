export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`
        body { all: unset; display: block !important; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #fff !important; color: #111; }
        * { box-sizing: border-box; }
      `}</style>
      {children}
    </>
  )
}
