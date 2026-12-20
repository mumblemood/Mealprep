import { encodeCombo, type ComboState } from '../../lib/comboShare'

export function comboLink(state: ComboState): string {
  return `${window.location.origin}${window.location.pathname}#/build/c/${encodeCombo(state)}`
}

/** Teilt per System-Dialog oder kopiert den Link; liefert eine Statusmeldung. */
export async function shareCombo(state: ComboState, title: string): Promise<string> {
  const url = comboLink(state)
  try {
    if (navigator.share) {
      await navigator.share({ title: `Bauküche: ${title}`, url })
      return 'Geteilt.'
    }
    await navigator.clipboard.writeText(url)
    return 'Link kopiert.'
  } catch {
    return `Link: ${url}`
  }
}
