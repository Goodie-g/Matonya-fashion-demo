import CatalogGrid from '../components/CatalogGrid'
import { useProducts } from '../hooks/useProducts'

export default function Sale() {
  const { data: products, isLoading } = useProducts()
  const items = (products || []).filter(p => p.tags.includes('sale'))

  return (
    <div className="mx-auto max-w-7xl px-6 pt-12 pb-20">
      <div className="bg-accent text-white p-12 mb-12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-white/70 mb-3 animate-fade-up" style={{ animationDelay: '80ms' }}>
          Limited Time
        </p>
        <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] text-white mb-3 animate-fade-up" style={{ animationDelay: '180ms' }}>
          The Matonya Sale
        </h1>
        <p className="text-white/80 max-w-lg leading-relaxed animate-fade-up" style={{ animationDelay: '280ms' }}>
          A limited markdown on select styles while stock lasts. No promo
          code needed — the discount is already in the price. Delivered
          anywhere in Tanzania.
        </p>
      </div>
      <CatalogGrid products={items} isLoading={isLoading} />
    </div>
  )
}
