/**
 * Liest ein Foto vom Gerät ein und verkleinert es auf höchstens `maxSize`
 * Pixel Kantenlänge (JPEG). So bleibt das Rezept – das Bild steckt als
 * Data-URL darin – klein genug für IndexedDB und den Sync.
 */
export async function imageFileToDataUrl(file: File, maxSize = 1024, quality = 0.82): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Bitte eine Bilddatei wählen.')
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Bild konnte nicht verarbeitet werden.')
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    bitmap.close()
  }
}
