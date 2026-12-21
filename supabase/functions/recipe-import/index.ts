// Supabase Edge Function „recipe-import“: lädt eine Rezeptseite und liefert deren
// strukturierte Daten (schema.org-JSON-LD) und Open-Graph-Angaben an die App zurück.
// Der Browser kann fremde Seiten wegen CORS nicht selbst lesen; die Umwandlung ins
// App-Format passiert in der App (src/lib/recipeLinkImport.ts).
//
// Zugang: nur mit einer Sync-Raum-ID (Header x-mealmatrix-space), zu der es in der
// Datenbank schon Daten gibt – so ist die Funktion kein offener Abruf-Dienst.
// Einspielen: supabase functions deploy recipe-import --no-verify-jwt

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-mealmatrix-space',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MAX_BYTES = 4 * 1024 * 1024
const TIMEOUT_MS = 12_000
const MAX_REDIRECTS = 5

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } })
}

function isPrivateIp(ip: string): boolean {
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip)
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])]
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  }
  const v6 = ip.toLowerCase().replace(/^\[|\]$/g, '')
  return v6 === '::1' || v6 === '::' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80') || v6.startsWith('::ffff:')
}

/** Nur öffentliche http(s)-Adressen: keine internen Hosts oder privaten IPs. */
async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Nur http- und https-Links.')
  const host = url.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || !host.includes('.') && !host.includes(':'))
    throw new Error('Diese Adresse ist nicht erlaubt.')
  if (isPrivateIp(host)) throw new Error('Diese Adresse ist nicht erlaubt.')
  try {
    const ips = [...(await Deno.resolveDns(host, 'A').catch(() => [])), ...(await Deno.resolveDns(host, 'AAAA').catch(() => []))]
    if (ips.some(isPrivateIp)) throw new Error('Diese Adresse ist nicht erlaubt.')
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Diese Adresse')) throw e
  }
}

async function spaceExists(space: string): Promise<boolean> {
  const base = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!base || !key) return false
  const res = await fetch(`${base}/rest/v1/app_settings?space_id=eq.${encodeURIComponent(space)}&select=id&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!res.ok) return false
  const rows = (await res.json()) as unknown[]
  if (rows.length) return true
  const res2 = await fetch(`${base}/rest/v1/recipes?space_id=eq.${encodeURIComponent(space)}&select=id&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  return res2.ok && ((await res2.json()) as unknown[]).length > 0
}

async function fetchPage(start: URL): Promise<{ url: string; html: string }> {
  let url = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url)
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        // viele Seiten sperren unbekannte Abrufer, daher eine übliche Browser-Kennung
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'de,en;q=0.8',
      },
    })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      await res.body?.cancel()
      if (!loc) throw new Error('Weiterleitung ohne Ziel.')
      url = new URL(loc, url)
      continue
    }
    if (!res.ok) throw new Error(`Die Seite antwortet mit Fehler ${res.status}.`)
    const reader = res.body?.getReader()
    if (!reader) return { url: url.href, html: '' }
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) {
        await reader.cancel()
        break
      }
      chunks.push(value)
    }
    const all = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0))
    let off = 0
    for (const c of chunks) {
      all.set(c, off)
      off += c.byteLength
    }
    return { url: url.href, html: new TextDecoder().decode(all) }
  }
  throw new Error('Zu viele Weiterleitungen.')
}

/** Alle <script type="application/ld+json">-Blöcke, die sich als JSON lesen lassen. */
function extractJsonLd(html: string): unknown[] {
  const out: unknown[] = []
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi
  for (const m of html.matchAll(re)) {
    const text = (m[1] ?? '').trim().replace(/^<!--|-->$/g, '')
    try {
      out.push(JSON.parse(text))
    } catch {
      // manche Seiten haben Steuerzeichen in Strings
      try {
        out.push(JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')))
      } catch {
        /* unlesbarer Block */
      }
    }
  }
  return out
}

function extractMeta(html: string): Record<string, string> {
  const meta: Record<string, string> = {}
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0]
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase()
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]
    if (key && content !== undefined && ['og:title', 'og:image', 'og:description', 'og:site_name', 'description'].includes(key) && !(key in meta)) meta[key] = content
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim()
  if (title) meta.title = title
  return meta
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'Nur POST.' })

  const space = req.headers.get('x-mealmatrix-space') ?? ''
  if (space.length < 16 || !(await spaceExists(space))) return json(403, { error: 'Unbekannter Sync-Raum. Richte den Sync unter Optionen ein.' })

  let target: URL
  try {
    const body = (await req.json()) as { url?: unknown }
    target = new URL(String(body.url ?? '').trim())
  } catch {
    return json(400, { error: 'Bitte einen gültigen Link angeben.' })
  }

  try {
    const page = await fetchPage(target)
    return json(200, { url: page.url, jsonld: extractJsonLd(page.html), meta: extractMeta(page.html) })
  } catch (e) {
    const msg = e instanceof Error ? (e.name === 'TimeoutError' ? 'Die Seite hat nicht rechtzeitig geantwortet.' : e.message) : 'Abruf fehlgeschlagen.'
    return json(502, { error: msg })
  }
})
