import { Package } from 'lucide-react'
import type { StockCoverage } from '../../lib/pantry'

/** Kleine Anzeige „67 % aus Vorrat“. Ohne zählende Zutaten oder bei 0 % bleibt sie leer. */
export function StockPercent({ coverage, className = '' }: { coverage: StockCoverage | undefined; className?: string }) {
  if (!coverage || coverage.percent === 0) return null
  const strong = coverage.percent >= 50
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${strong ? 'bg-olive text-chalk' : 'bg-chalk-200 text-olive-700'} ${className}`}
      title={`${coverage.have} von ${coverage.total} Zutaten da (ohne Salz, Öl und Gewürze)`}
    >
      <Package className="size-3" aria-hidden /> {coverage.percent} % aus Vorrat
    </span>
  )
}
