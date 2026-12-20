import { ExternalLink } from 'lucide-react'
import { linkify, linkLabel } from '../../lib/linkify'

/** Zeigt Text an und macht enthaltene http(s)-Links anklickbar (öffnen in neuem Tab). */
export function LinkifiedText({ text }: { text: string }) {
  return (
    <>
      {linkify(text).map((seg, i) =>
        seg.type === 'text' ? (
          <span key={i}>{seg.text}</span>
        ) : (
          <a
            key={i}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            title={seg.href}
            className="-my-3 inline-flex items-center gap-1 py-3 font-medium text-terra-600 underline underline-offset-2 hover:decoration-2"
          >
            {linkLabel(seg.href)}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ),
      )}
    </>
  )
}
