export function updateAt<T>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((item, i) => (i === index ? { ...item, ...patch } : item))
}

export function removeAt<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index)
}

export function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item as T)
  return next
}

/** Menge mit Einheit; ohne Menge (0) „nach Bedarf“. */
export function formatQuantity(amount: number, unit: string): string {
  return amount === 0 ? 'nach Bedarf' : `${formatAmount(amount)} ${unit}`.trim()
}

/** Formatiert Mengen deutsch, ohne überflüssige Nachkommastellen. */
export function formatAmount(n: number): string {
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n)
}
