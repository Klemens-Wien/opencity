import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
/** Holt alle Spieldateien. Ein kurzer Aussetzer darf das Laden nie abbrechen: wenige Anfragen zugleich, mehrere Versuche mit wachsender Pause, und wer dauerhaft keine Verbindung hat, wird gefragt statt hinausgeworfen. */
export const netz = { bytes: 0, gleichzeitig: 4, versuche: 7, pause: 500, stille: 25000, neu: undefined as (() => void) | undefined, warten: undefined as ((grund: string) => Promise<void>) | undefined }
export class NetzFehler extends Error { constructor(public pfad: string, public code: number, grund: string, public nach = 0) { super(`${pfad}: ${grund}`) } }
let belegt = 0; const schlange: (() => void)[] = [], schlaf = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const rein = async () => { if (belegt >= netz.gleichzeitig) await new Promise<void>(r => schlange.push(r)); else belegt++ }, raus = () => { const n = schlange.shift(); if (n) n(); else belegt-- }
async function einmal(url: string, pfad: string, frisch: boolean): Promise<ArrayBuffer> {
  const ab = new AbortController(); let uhr = 0 as any; const wach = () => { clearTimeout(uhr); uhr = setTimeout(() => ab.abort(), netz.stille) }; wach()
  try {
    const r = await fetch(url, { signal: ab.signal, ...(frisch ? { cache: 'reload' as const } : {}) }); if (!r.ok) throw new NetzFehler(pfad, r.status, 'Fehler ' + r.status, Math.min(30, Number(r.headers.get('retry-after')) || 0))
    if (/text\/html/.test(r.headers.get('content-type') ?? '')) throw new NetzFehler(pfad, 0, 'falsche Antwort')
    if (!r.body?.getReader) { const b = await r.arrayBuffer(); netz.bytes += b.byteLength; netz.neu?.(); return b }
    const rd = r.body.getReader(), T: Uint8Array[] = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; wach(); T.push(value); n += value.length; netz.bytes += value.length; netz.neu?.() }
    const d = new Uint8Array(n); let o = 0; for (const t of T) { d.set(t, o); o += t.length } return d.buffer
  } catch (e) { if (e instanceof NetzFehler) throw e; throw new NetzFehler(pfad, 0, ab.signal.aborted ? 'Zeitüberschreitung' : 'keine Verbindung') } finally { clearTimeout(uhr) }
}
/** lies prüft und wandelt den Inhalt; schlägt das fehl, gilt die Datei als beschädigt und wird neu geholt */
export async function hole<T>(url: string, lies: (b: ArrayBuffer) => T | Promise<T>, pfad = url): Promise<T> {
  for (let v = 0, frisch = false; ; frisch = true) {
    let f: NetzFehler; await rein(); let b: ArrayBuffer | undefined
    try { b = await einmal(url, pfad, frisch) } catch (e) { f = e as NetzFehler } finally { raus() }
    if (b) try { return await lies(b) } catch (e) { f = new NetzFehler(pfad, 0, 'beschädigt (' + ((e as Error)?.message ?? e) + ')') }
    v++; const fest = f!.code >= 400 && f!.code < 500 && ![408, 425, 429].includes(f!.code)
    if (v < (fest ? 3 : netz.versuche)) { await schlaf(Math.max(f!.nach * 1000, Math.min(8000, netz.pause * 2 ** (v - 1))) * (1 + Math.random() * .4)); continue }
    if (fest || !netz.warten) throw f!
    await netz.warten(f!.message); v = 0
  }
}
/** Gepackte Dateien auspacken, auch in Browsern ohne DecompressionStream */
export async function packe(b: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(b, 0, Math.min(2, b.byteLength)); if (h[0] !== 0x1f || h[1] !== 0x8b) return b
  if (typeof DecompressionStream !== 'undefined') return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const d = gunzipSync(new Uint8Array(b)); return d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer
}
export const alsJson = (b: ArrayBuffer) => JSON.parse(new TextDecoder().decode(b))
/** Ältere Browser kennen die Zusatzangaben nicht und lehnen sie ab */
export const alsBild = (b: ArrayBuffer): Promise<ImageBitmap> => { const q = new Blob([b], { type: 'image/webp' }); return createImageBitmap(q, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(q)) }
