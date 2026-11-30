import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

// Floating "back to top" control for long admin lists (products, inventory,
// customers, expenses). Appears once the page is scrolled and glides back.
export default function BackToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 300)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-5 right-5 z-40 w-11 h-11 bg-ink text-white flex items-center justify-center hover:bg-accent transition-colors"
      aria-label="Back to top"
    >
      <ArrowUp size={18} />
    </button>
  )
}
