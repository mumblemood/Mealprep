import type { ReactNode } from 'react'
import { ClipboardPaste, FileUp, Link2, PencilLine, Video } from 'lucide-react'
import { Sheet } from '../../components/ui/Sheet'
import { navigate } from '../../lib/useHashRoute'

function Option({ icon, title, hint, onClick }: { icon: ReactNode; title: string; hint: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-chalk-200">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-chalk-200 text-olive">{icon}</span>
        <span>
          <span className="block font-medium">{title}</span>
          <span className="block text-sm text-stone-500">{hint}</span>
        </span>
      </button>
    </li>
  )
}

/** Alle Wege, ein Rezept hinzuzufügen – hinter dem einen „+“ der Rezeptbibliothek. */
export function AddRecipeSheet({ onClose, onImportFile }: { onClose: () => void; onImportFile: () => void }) {
  const go = (...params: string[]) => {
    onClose()
    navigate('recipes', ...params)
  }
  return (
    <Sheet title="Rezept hinzufügen" onClose={onClose}>
      <ul className="space-y-1">
        <Option icon={<PencilLine className="size-5" aria-hidden />} title="Neu anlegen" hint="Leeres Rezept selbst ausfüllen" onClick={() => go('new')} />
        <Option icon={<Link2 className="size-5" aria-hidden />} title="Per Link" hint="Rezeptseite aus dem Internet übernehmen" onClick={() => go('import')} />
        <Option icon={<Video className="size-5" aria-hidden />} title="Aus YouTube-Video" hint="Gemini liest das Rezept aus dem Video, du fügst es hier ein" onClick={() => go('video')} />
        <Option icon={<ClipboardPaste className="size-5" aria-hidden />} title="Text einfügen" hint="Rezepttext aus der Zwischenablage erkennen" onClick={() => go('paste')} />
        <Option
          icon={<FileUp className="size-5" aria-hidden />}
          title="Datei importieren"
          hint="Rezept als Markdown oder Text (.md, .txt) oder Rezeptsammlung (.json)"
          onClick={() => {
            onClose()
            onImportFile()
          }}
        />
      </ul>
    </Sheet>
  )
}
