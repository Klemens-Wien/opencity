import { roh } from '../core/assets'
import type { Sound } from './audio'
import { GRUSS, NACH, NACHRICHT, SENDER, VERKEHR, WERBUNG, WETTER } from './radiotexte'
import { saetze, type Lage } from './satz'
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export interface FunkLage { h: number; wetter: string; temp: number; tags: string[] }
type Teil = { musik: string; titel: string } | { wort: [Lage, string][] }
/** Radiosender mit Musikstücken, Moderation, Nachrichten, Wetter und Werbung. Jeder Sender läuft weiter, während man einen anderen hört. */
export class Funk {
  titel = ''; aus = false; private sender = ''; private Q: Teil[] = []; private n = 0; private src: AudioBufferSourceNode | null = null; private g: GainNode | null = null; private buf: AudioBuffer | null = null; private t0 = 0; private off = 0; private rate = 1; private laedt = false; private nr = 0; private mix: Record<string, string[]> = {}; private solo: { b: AudioBuffer; src: AudioBufferSourceNode; g: GainNode; art: number; t: number } | null = null; private soloLaedt = false; stand: Record<string, { Q: Teil[]; n: number }> = {}
  constructor(private s: Sound, private lage: () => FunkLage) {}
  /** Was gleich kommt: abwechselnd Wort und Musik */
  private plan(): Teil[] {
    const S = SENDER[this.sender], L = this.lage(), a = this.mix[this.sender] ??= []; if (!a.length) a.push(...S.T.map(q => q[0]).sort(() => Math.random() - .5)); const T = S.T.find(q => q[0] === a[0])!; a.shift(); const W: [Lage, string][] = [], m = (t: string) => W.push([S.g, t]), n = this.n++
    if (!n) return [{ musik: T[0], titel: T[1] }]
    if (n % 3 === 0) { W.push(['f', NACH[0]]); const N = NACHRICHT.filter(q => !q[0] || L.tags.includes(q[0])), wichtig = N.filter(q => q[0]); const A = [wichtig.length && Math.random() < .75 ? pick(wichtig) : pick(N), pick(N)]; for (const q of new Set(A)) W.push(['f', q[1]]); W.push(['f', pick(VERKEHR)], ['f', pick(WETTER[L.wetter] ?? WETTER.wolkig)]); if (L.temp > 28) W.push(['f', WETTER.heiss[0]]); if (L.temp < 1) W.push(['f', WETTER.kalt[0]]); W.push(['f', NACH[2]]) }
    else if (n % 3 === 1) { m(S.plausch[0]); if (Math.random() < .5) m([...GRUSS].reverse().find(q => L.h >= q[0])?.[1] ?? GRUSS[3][1]); m(pick(S.plausch.slice(1))); m(T[2]) } else { W.push(['m', pick(WERBUNG)]); m(S.motto + '.'); m(T[2]) }
    return [{ wort: W }, { musik: T[0], titel: T[1] }]
  }
  private async lade(t: Teil): Promise<AudioBuffer | null> {
    const c = this.s.c!; if ('musik' in t) return c.decodeAudioData(await roh(`ton1/${t.musik}.bin`)); const B: AudioBuffer[] = []; for (const [g, q] of t.wort) for (const z of saetze(q)) { const b = await this.s.stimme.satz(z, g); if (b) B.push(b) } if (!B.length) return null
    const r = B[0].sampleRate, P = Math.round(r * .22), o = c.createBuffer(1, B.reduce((n, b) => n + b.length + P, P), r); let i = P >> 1; for (const b of B) { o.copyToChannel(b.getChannelData(0) as Float32Array<ArrayBuffer>, 0, i); i += b.length + P } return o
  }
  private halt() { if (this.src) { const s = this.src, g = this.g!, t = this.s.c!.currentTime; this.off += (t - this.t0) * this.rate; s.onended = null; g.gain.setTargetAtTime(0, t, .06); try { s.stop(t + .4) } catch { /* schon aus */ } this.src = null } }
  /** true, solange das Studio sendet; false: der einfache Klangerzeuger übernimmt */
  tick(hoerbar: boolean, sender: string): boolean {
    const c = this.s.c; if (!c || this.aus) return false; if (sender !== this.sender) { this.halt(); if (this.sender) this.stand[this.sender] = { Q: this.Q, n: this.n }; this.sender = sender; const a = this.stand[sender]; this.Q = a?.Q ?? []; this.n = a?.n ?? 0; this.buf = null; this.off = 0; this.nr++; this.laedt = false; this.titel = '' } if (!SENDER[sender]) return sender === 'Spotify' || sender === 'aus'
    if (!hoerbar) { this.halt(); return true } if (this.src || this.laedt) return true
    if (this.buf && this.off < this.buf.duration - .05) { this.los(); return true } if (this.buf) this.Q.shift(); this.buf = null; this.off = 0; if (!this.Q.length) this.Q = this.plan(); const t = this.Q[0], nr = this.nr; this.laedt = true
    this.lade(t).then(b => { if (nr !== this.nr) return; this.laedt = false; this.titel = 'musik' in t ? t.titel : 'Moderation'; if (b) this.buf = b; else this.Q.shift() }, () => { if (nr === this.nr) { this.laedt = false; this.aus = true } }); return true
  }
  private los() { const c = this.s.c!, s = c.createBufferSource(), g = c.createGain(), T = this.Q[0]; this.rate = 'wort' in T ? SENDER[this.sender].rate : 1; s.buffer = this.buf; s.playbackRate.value = this.rate; g.gain.value = 0; g.gain.setTargetAtTime('wort' in T ? 1.25 : 1, c.currentTime, .08); s.connect(g).connect(this.s.mus); s.onended = () => { if (this.src === s) { this.src = null; this.off = 1e9 } }; s.start(0, this.off); this.t0 = c.currentTime; this.src = s; this.g = g }
  /** Straßenmusik: läuft als Schleife, Lautstärke folgt der Entfernung */
  musiker(art: number, v: number): boolean {
    const c = this.s.c; if (!c || this.aus) return false; const X = this.solo; if (X && X.art === art) { X.g.gain.setTargetAtTime(v * .75, c.currentTime, .25); X.t = c.currentTime; return true } if (X) this.soloAus(); if (!this.soloLaedt) { this.soloLaedt = true; roh(`ton1/${['akkordeon', 'geige', 'gitarre'][art]}.bin`).then(b => c.decodeAudioData(b)).then(b => { const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g).connect(this.s.fx); src.start(0, Math.random() * b.duration * .5); this.solo = { b, src, g, art, t: c.currentTime } }, () => { this.aus = true }).finally(() => { this.soloLaedt = false }) } return true
  }
  private soloAus() { const X = this.solo; if (!X) return; this.solo = null; const t = this.s.c!.currentTime; X.g.gain.setTargetAtTime(0, t, .2); X.src.stop(t + 1) }
  pflege() { if (this.solo && this.s.c!.currentTime - this.solo.t > .8) this.soloAus() }
}
