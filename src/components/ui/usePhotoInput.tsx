import { useRef, type ReactNode } from 'react'

/**
 * Zwei versteckte Datei-Eingaben für Fotos: eine öffnet direkt die Kamera
 * (`capture="environment"`, Rückkamera), die andere die Fotobibliothek.
 * Auf Geräten ohne Kamera (Desktop) öffnen beide den Dateidialog.
 */
export function usePhotoInput(onFile: (file: File) => void, label = 'Foto'): { openCamera: () => void; openLibrary: () => void; inputs: ReactNode } {
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onFile(file)
  }
  return {
    openCamera: () => camera.current?.click(),
    openLibrary: () => library.current?.click(),
    inputs: (
      <>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label={`${label} mit der Kamera aufnehmen`} onChange={handle} />
        <input ref={library} type="file" accept="image/*" hidden aria-label={`${label} aus der Bibliothek wählen`} onChange={handle} />
      </>
    ),
  }
}
