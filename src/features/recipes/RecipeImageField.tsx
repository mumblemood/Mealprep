import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { imageFileToDataUrl } from '../../lib/imageFile'
import { RecipeImage } from './RecipeImage'

/** Bild im Rezept-Editor: eigenes Foto wählen, Bild-URL eintragen oder entfernen. */
export function RecipeImageField({
  name,
  value,
  onChange,
}: {
  name: string
  value: string | undefined
  onChange: (imageUrl: string | undefined) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const isEmbedded = value?.startsWith('data:') ?? false

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      onChange(await imageFileToDataUrl(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bild konnte nicht gelesen werden.')
    }
  }

  return (
    <div className="space-y-2">
      <RecipeImage recipe={{ name: name || 'Neues Rezept', imageUrl: value }} className="aspect-video w-full rounded-2xl" />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => fileInput.current?.click()}>
          <ImagePlus className="size-4" /> Foto wählen
        </Button>
        {value && (
          <Button variant="ghost" className="text-red-700" onClick={() => onChange(undefined)}>
            <Trash2 className="size-4" /> Bild entfernen
          </Button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="Foto für das Rezept wählen"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Field label="… oder Bild-URL">
        <TextInput
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={isEmbedded ? '' : (value ?? '')}
          onChange={(e) => onChange(e.target.value.trim() || undefined)}
        />
      </Field>
      {isEmbedded && <p className="text-xs text-stone-500">Eigenes Foto ist gespeichert.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  )
}
