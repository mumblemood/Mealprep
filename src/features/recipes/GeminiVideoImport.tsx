import { useState, type ReactNode } from 'react'
import { ArrowLeft, Check, ClipboardCopy, ClipboardPaste, Download, ExternalLink } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, TextArea, TextInput } from '../../components/ui/Field'
import { downloadText } from '../../lib/download'
import { GEMINI_SKILL_DESCRIPTION, GEMINI_SKILL_INSTRUCTIONS, GEMINI_SKILL_NAME, geminiOneTimePrompt, geminiSkillFile } from '../../lib/geminiSkill'
import { isVideoLink, normalizeRecipeLink } from '../../lib/recipeLinkImport'
import { navigate, navigateBack } from '../../lib/useHashRoute'

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-inset ring-chalk-300">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  )
}

/** Kopier-Knopf mit Rückmeldung; ohne Zugriff auf die Zwischenablage erscheint der Text zum Markieren. */
function CopyButton({ label, text, primary = false, disabled = false }: { label: string; text: string; primary?: boolean; disabled?: boolean }) {
  const [copied, setCopied] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const done = copied === text

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div className="space-y-2">
      <Button variant={primary ? 'primary' : 'secondary'} className="w-full" disabled={disabled} onClick={() => void copy()}>
        {done ? <Check className="size-4" aria-hidden /> : <ClipboardCopy className="size-4" aria-hidden />}
        <span aria-live="polite">{done ? `${label}: kopiert` : `${label} kopieren`}</span>
      </Button>
      {failed && (
        <Field label="Kein Zugriff auf die Zwischenablage. Markiere den Text und kopiere ihn:">
          <TextArea readOnly rows={6} value={text} onFocus={(e) => e.currentTarget.select()} />
        </Field>
      )}
    </div>
  )
}

/** Rezept aus einem YouTube-Video: Prompt für die Gemini-App kopieren, Ergebnis über „Text einfügen“ übernehmen. */
export function GeminiVideoImport() {
  const [link, setLink] = useState('')
  const url = normalizeRecipeLink(link)
  const validVideo = url !== undefined && isVideoLink(url)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('recipes')} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <h2 className="flex-1 text-xl font-semibold">Rezept aus YouTube-Video</h2>
      </div>
      <p className="text-sm text-stone-600">
        Gemini sieht sich das Video an und schreibt Zutaten, Schritte, Tipps und Tags so auf, dass die Bauküche sie lesen kann. Richte dafür einmal einen Skill ein oder kopiere den Prompt für ein einzelnes Video.
      </p>

      <Card title="Einmal einrichten: Gemini-Skill">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
          <li>In Gemini das Menü öffnen, dann „Anpassen“ → „Skills“.</li>
          <li>„Erstellen“ → „Manuell erstellen“ wählen.</li>
          <li>Die drei Felder nacheinander hier kopieren und dort einfügen, dann speichern.</li>
        </ol>
        <CopyButton label="1. Name" text={GEMINI_SKILL_NAME} />
        <CopyButton label="2. Beschreibung" text={GEMINI_SKILL_DESCRIPTION} />
        <CopyButton label="3. Anweisungen" text={GEMINI_SKILL_INSTRUCTIONS} primary />
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-olive">Anweisungen ansehen</summary>
          <pre className="max-h-80 overflow-auto rounded-xl bg-chalk-200 p-3 text-xs whitespace-pre-wrap">{GEMINI_SKILL_INSTRUCTIONS}</pre>
        </details>
        <Button variant="ghost" className="w-full" onClick={() => downloadText('SKILL.md', geminiSkillFile(), 'text/markdown')}>
          <Download className="size-4" aria-hidden /> Am Computer: SKILL.md zum Hochladen
        </Button>
      </Card>

      <Card title="Rezept holen">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-600">
          <li>
            In Gemini <code>/{GEMINI_SKILL_NAME}</code> auswählen und den YouTube-Link dazuschreiben.
          </li>
          <li>Das Ergebnis über das Kopier-Symbol am Codeblock kopieren.</li>
          <li>Hier einfügen, prüfen und speichern.</li>
        </ol>
        <a
          href="https://gemini.google.com/app"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-chalk-300 bg-white px-4 text-sm font-medium text-olive hover:bg-chalk-200"
        >
          <ExternalLink className="size-4" aria-hidden /> Gemini öffnen
        </a>
        <Button className="w-full" onClick={() => navigate('recipes', 'paste')}>
          <ClipboardPaste className="size-4" aria-hidden /> Ergebnis einfügen
        </Button>
      </Card>

      <Card title="Ohne Skill: Prompt für ein Video">
        <Field label="YouTube-Link">
          <TextInput type="url" inputMode="url" placeholder="https://youtu.be/…" value={link} onChange={(e) => setLink(e.target.value)} />
        </Field>
        {link.trim() && !validVideo && <p className="text-sm text-amber-900">Das sieht nicht nach einem Videolink aus.</p>}
        <CopyButton label="Prompt mit Link" text={geminiOneTimePrompt(url ?? '')} disabled={!validVideo} />
      </Card>
      <p className="text-xs text-stone-500">Gemini kann sich verhören. Prüfe vor allem Mengen und Zeiten, bevor du speicherst.</p>
    </div>
  )
}
