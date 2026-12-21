/**
 * Bildmarke der Bauküche: Gabel (Handwerk), zwei Blätter (Saison) und ein
 * Raster aus Bausteinen (Baukasten-Prinzip) auf Waldgrün.
 * Dieselbe Geometrie liegt als `public/favicon.svg` und in den PWA-Icons.
 */
export function BrandMark({ className = 'size-9', title = 'Bauküche' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={title}>
      <rect width="100" height="100" rx="24" fill="#22372B" />
      {/* Blätter */}
      <g transform="translate(24 32) rotate(-38)">
        <path d="M0-14C9-7 9 7 0 14C-9 7-9-7 0-14Z" fill="#E2ECE5" />
        <path d="M0-9V11M0 0L-4-4M0 5L4 1" stroke="#22372B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </g>
      <g transform="translate(76 27) rotate(38)">
        <path d="M0-17C11-8 11 8 0 17C-11 8-11-8 0-17Z" fill="#D05E44" />
        <path d="M0-11V14M0-2L-5-7M0 5L5 0" stroke="#22372B" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
      {/* Baustein-Raster */}
      <g>
        <rect x="14" y="58" width="14" height="12" rx="3.5" fill="#D05E44" />
        <rect x="16" y="56" width="14" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="32" y="56" width="11" height="12" rx="3.5" fill="#E2ECE5" />
        <rect x="14" y="74" width="14" height="12" rx="3.5" fill="#D05E44" />
        <rect x="16" y="72" width="14" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="32" y="72" width="11" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="57" y="56" width="11" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="72" y="58" width="14" height="12" rx="3.5" fill="#D05E44" />
        <rect x="70" y="56" width="14" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="57" y="72" width="11" height="12" rx="3.5" fill="#FAF7F2" />
        <rect x="72" y="74" width="14" height="12" rx="3.5" fill="#D05E44" />
        <rect x="70" y="72" width="14" height="12" rx="3.5" fill="#E2ECE5" />
      </g>
      {/* Gabel */}
      <path
        fill="#FAF7F2"
        d="M37 12a2.25 2.25 0 0 1 4.5 0V31h2.67V12a2.25 2.25 0 0 1 4.5 0V31h2.66V12a2.25 2.25 0 0 1 4.5 0V31h2.67V12a2.25 2.25 0 0 1 4.5 0V35c0 6.5-4.2 10.5-8.5 12V85a4 4 0 0 1-8 0V47c-4.3-1.5-8.5-5.5-8.5-12Z"
      />
    </svg>
  )
}
