import { useEffect, useRef, useState } from 'react'
import type { FlavorMatch } from '../../lib/combo'
import { themesFor } from './cuisineTheme'

const PIECES = 22

/** Kleiner Konfetti-Regen, sobald eine Kombi richtig gut passt (ab 90 %). */
export function Confetti({ match }: { match: FlavorMatch }) {
  const [burst, setBurst] = useState(0)
  const prev = useRef<{ score: number; label: string } | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = { score: match.score, label: match.label }
    if (!before) return
    const great = match.score >= 90
    if (great && (before.score < 90 || before.label !== match.label)) {
      setBurst((n) => n + 1)
      navigator.vibrate?.([10, 40, 10])
    }
  }, [match.score, match.label])

  if (burst === 0) return null
  const [a, b] = themesFor(match)
  const colors = [a.ink, b.ink, '#E9C46A', '#E06D53']
  return (
    <div key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-[38%] sm:left-[22%]">
      {Array.from({ length: PIECES }, (_, k) => {
        const angle = (k / PIECES) * Math.PI * 2
        const dist = 90 + (k % 4) * 22
        return (
          <span
            key={k}
            className="absolute block rounded-[2px]"
            style={{
              width: k % 3 ? 6 : 9,
              height: k % 3 ? 10 : 6,
              background: colors[k % colors.length],
              animation: `confetti ${700 + (k % 5) * 90}ms cubic-bezier(.2,.7,.3,1) forwards`,
              ['--dx' as string]: `${Math.cos(angle) * dist}px`,
              ['--dy' as string]: `${Math.sin(angle) * dist + 30}px`,
              ['--rot' as string]: `${(k * 97) % 360}deg`,
            }}
          />
        )
      })}
    </div>
  )
}
