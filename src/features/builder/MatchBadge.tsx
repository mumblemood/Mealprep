import { Sparkles } from 'lucide-react'
import type { FlavorMatch } from '../../lib/combo'

export function MatchBadge({ match, size = 'md' }: { match: FlavorMatch; size?: 'md' | 'sm' }) {
  if (match.score === 0) return <span className="text-sm text-olive-500">Wähle Bausteine</span>
  const tone = match.score >= 80 ? 'bg-citrus text-olive' : match.score >= 60 ? 'bg-citrus-50 text-olive ring-1 ring-inset ring-citrus' : 'bg-terra-50 text-terra-600 ring-1 ring-inset ring-terra/40'
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full text-left font-semibold ${tone} ${size === 'md' ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs'}`}>
      {size === 'md' && <Sparkles className="size-4 shrink-0" aria-hidden />}
      <span key={match.score} className="animate-snap whitespace-nowrap tabular-nums">{match.score} %</span>
      <span className="font-medium [text-wrap:balance]">Match{size === 'md' ? ` – ${match.label}` : ''}</span>
    </span>
  )
}
