import { roh } from '../core/assets'
import type { Sound } from './audio'
import { kennung, klang, lage, saetze, stumm, type Lage } from './satz'
import { K } from './konnektor'
export type StimmArt = 'studio' | 'claude' | 'geraet' | 'aus'
/** Spricht, was am Schirm steht: Studioaufnahmen Satz für Satz, für Texte mit Namen und Zahlen die Stimme des Geräts */
export class Stimme {
  art: StimmArt = 'studio'; private I: Record<string, [number, number]> | null = null; private B: ArrayBuffer | null = null; private lauf: Promise<void> | null = null; private nr = 0; private src: AudioBufferSourceNode[] = []
  constructor(private s: Sound) {}
  lade() { return this.lauf ??= roh('ton1/stimmen2.bin').then(b => { const n = new DataView(b).getUint32(0, true); this.I = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); this.B = b.slice(4 + n) }).catch(() => { this.I = {} }) }
  hat(t: string, g: Lage) { return !!this.I?.[g + kennung(t)] }
  /** Ein Satz als Klang */
  async satz(t: string, g: Lage): Promise<AudioBuffer | null> { await this.lade(); const q = this.I?.[g + kennung(t)]; if (!q || !this.B || !this.s.c) return null; try { return await this.s.c.decodeAudioData(this.B.slice(q[0], q[0] + q[1])) } catch { return null } }
  still() { this.nr++; for (const s of this.src) try { s.stop() } catch { /* schon aus */ } this.src = []; try { window.speechSynthesis?.cancel() } catch { /* keine */ } if (this.art === 'claude') void K.tts?.stop().catch(() => {}) }
  sprich(wer: string, text: string) {
    if (this.art === 'aus' || !this.s.c || stumm(wer) || !text) return; this.still(); const nr = this.nr, g = lage(wer), r = wer === 'Durchsage' ? 1 : klang(wer)
    if (this.art === 'claude' && K.tts) { K.tts.speak(text.slice(0, 1900), { voice: g === 'f' ? 'airy' : 'rounded', language: 'de', rate: 1.05 }).catch((e: { code?: string }) => { if (e?.code === 'not_granted' || e?.code === 'unavailable') { K.tts = null; this.art = 'studio' } }); return }
    if (this.art === 'geraet') { this.geraet(text, g, r); return }
    void (async () => { await this.lade(); if (nr !== this.nr) return; const L = saetze(text), N = L.reduce((n, q) => n + q.length, 0), da = L.filter(q => this.hat(q, g)); if (da.reduce((n, q) => n + q.length, 0) < N * .5) { this.geraet(text, g, r); return } const c = this.s.c!; let t = 0; for (const q of da) { const b = await this.satz(q, g); if (nr !== this.nr) return; if (!b) continue; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = r; s.connect(this.s.stm); t = Math.max(t, c.currentTime + .02); s.start(t); t += b.duration / r + .09; this.src.push(s) } })()
  }
  private geraet(t: string, g: Lage, r: number) { try { const y = window.speechSynthesis, V = y?.getVoices().filter(q => q.lang.startsWith('de')) ?? []; if (!V.length) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; const f = /female|anna|katja|hedda|petra|helena|amala|ingrid|seraphina|leni|louisa|elke|gisela|klarissa|maja|tanja|google deutsch/i, gut = /natural|neural|premium|enhanced|erweitert|siri/i, m = /\bmale|markus|stefan|conrad|killian|jonas|martin|yannick|viktor/i; const P = V.filter(q => (g === 'f' ? f : m).test(q.name)); u.voice = P.find(q => gut.test(q.name)) ?? P[0] ?? V.find(q => q.lang === 'de-AT') ?? V[0]; u.pitch = (g === 'f' ? 1.06 : P.length ? .97 : .82) * r; u.rate = 1; u.volume = Math.min(1, this.s.vol.master * this.s.vol.voice); y.speak(u) } catch { /* keine Sprachausgabe */ } }
}
