let ctx: AudioContext | null = null

/** Muss in einem Klick-Handler aufgerufen werden, damit iOS/Chrome Audio erlauben. */
export function unlockAudio(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx ??= new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

/** Kurzer Doppel-Piepton + Vibration. */
export function ringOnce(): void {
  if (navigator.vibrate) navigator.vibrate([200, 100, 200])
  if (!ctx) return
  const t0 = ctx.currentTime
  for (const offset of [0, 0.25]) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, t0 + offset)
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0 + offset)
    osc.stop(t0 + offset + 0.2)
  }
}
