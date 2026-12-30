/** Abstand halten, ausweichen und überholen. Gemeinsam für Verkehr, Taxi und Chauffeur.
 *  Ein Fahrzeug kennt seinen Weg als Punktreihe und darf sich davon seitlich entfernen (rechts positiv).
 *  Durch ein anderes Fahrzeug kommt niemand: `darf` ist die letzte Sperre vor jeder Bewegung. */
export interface Hind { x: number; z: number; yaw: number; hl: number; hw: number; v: number; /** 0 Auto, 1 Zweirad, 2 Mensch, 3 parkt oder steht dauerhaft */ art: 0 | 1 | 2 | 3; /** Wartet nur an der Ampel oder in der Kolonne: nicht überholen */ wartet?: boolean }
const ST = 1, MAX = 96, klemm = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v
/** Wegpunkte ab `von` (negativ = hinter dem Fahrzeug), je Meter einer */
export class Sicht {
  x = new Float64Array(MAX); z = new Float64Array(MAX); tx = new Float64Array(MAX); tz = new Float64Array(MAX); n = 0; von = 0
  lies(von: number, bis: number, lage: (d: number, o: number[]) => number[]) { this.von = von; this.n = Math.min(MAX, Math.max(2, Math.ceil((bis - von) / ST) + 1)); const o = [0, 0, 0], n = this.n; for (let i = 0; i < n; i++) { lage(von + i * ST, o); this.x[i] = o[0]; this.z[i] = o[1] } for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz); if (l < 1e-6) { const k = Math.max(0, i - 1); this.tx[i] = i ? this.tx[k] : 0; this.tz[i] = i ? this.tz[k] : 1 } else { this.tx[i] = dx / l; this.tz[i] = dz / l } } return this }
}
/** Abstand eines Punkts vom Rechteck, wahlweise um `vor` Meter in Fahrtrichtung verlängert */
export function abstand(h: Hind, x: number, z: number, vor = 0) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), dx = x - h.x, dz = z - h.z, l = dx * s + dz * c, q = Math.abs(dx * c - dz * s) - h.hw, k = l > 0 ? l - h.hl - vor : -l - h.hl; return k > 0 || q > 0 ? Math.hypot(Math.max(0, k), Math.max(0, q)) : Math.max(k, q) }
/** Wie tief ein Fahrzeug an dieser Stelle in anderen steckt (0 = frei) */
export function tiefe(H: readonly Hind[], x: number, z: number, yaw: number, hl: number, hw: number) { const s = Math.sin(yaw), c = Math.cos(yaw), n = Math.max(2, Math.ceil(hl / hw)), r = hw * .96; let t = 0; for (const h of H) { if (Math.abs(h.x - x) + Math.abs(h.z - z) > (hl + h.hl + 2) * 1.5) continue; /* Wer seitlich am Wagen steht, hält ihn nicht auf */ if (h.art === 2 && (h.x - x) * s + (h.z - z) * c < hl - .3) continue; for (let i = 0; i < n; i++) { const f = (i / (n - 1) * 2 - 1) * (hl - hw); t = Math.max(t, r - abstand(h, x + s * f, z + c * f)) } } return t }
/** Womit sich das Fahrzeug am stärksten berührt */
export function engster(H: readonly Hind[], x: number, z: number, yaw: number, hl: number, hw: number): Hind | null { let b: Hind | null = null, m = .001; for (const h of H) { const t = tiefe([h], x, z, yaw, hl, hw); if (t > m) { m = t; b = h } } return b }
export interface Lage { v: number; lim: number; /** halbe Länge und halbe Breite */ hl: number; hw: number; /** Platz links und rechts von der Fahrlinie bis zum Fahrbahnrand */ li: number; re: number; /** bis zur nächsten Kreuzung oder Ampel */ knoten?: number; /** Einsatzwagen warten nicht */ eilig?: boolean; /** Rote Ampel voraus */ rot?: boolean; /** gewünschter Grundversatz, etwa neben parkenden Autos */ grund?: number; schmal?: boolean; starr?: boolean; /** Auch ordentlich Geparktes beachten, dafür knapp daran vorbei */ genau?: boolean }
export class Weiche {
  sh = 0; ziel = 0; warte = 0; rueck = 0; schraeg = 0; /** Was gerade im Weg ist */ vor: Hind | null = null; private uhr = 0; private ruhe = 0
  private off(s: number, ziel: number, v: number) { const k = Math.min(.55, 1.8 / Math.max(.1, Math.abs(v))); return this.sh + klemm(ziel - this.sh, -k * Math.max(0, s), k * Math.max(0, s)) }
  /** Freie Strecke vor der Stoßstange und Tempo des Vorausfahrenden */
  luecke(S: Sicht, H: readonly Hind[], L: Lage): { gap: number; vl: number; ped: boolean } {
    let gap = 1e3, vl = 0, wer: Hind | null = null; const i0 = Math.max(0, Math.round((L.hl - L.hw - S.von) / ST)), aus = Math.abs(this.sh) > .15 || Math.abs(this.ziel) > .15
    for (const h of H) { if (h.art === 3 && !aus && !L.genau && !L.starr && h.v === 0 && h.wartet) continue; const m = L.hw + (h.art === 1 ? .45 : h.art === 2 ? .5 : h.art === 3 && L.genau ? .02 : .16), far = h.hl + m; for (let i = i0; i < S.n; i++) { const s = S.von + i * ST, o = this.off(s, this.ziel, L.v), x = S.x[i] - S.tz[i] * o, z = S.z[i] + S.tx[i] * o; if (Math.abs(x - h.x) > far + 1 || Math.abs(z - h.z) > far + 1) continue; if (abstand(h, x, z) < m) { const g = Math.max(0, s + L.hw - L.hl - (h.art === 2 ? .8 : .3)); if (g < gap) { gap = g; vl = Math.max(0, h.v * (Math.sin(h.yaw) * S.tx[i] + Math.cos(h.yaw) * S.tz[i])); wer = h } break } } }
    this.vor = wer; return { gap, vl, ped: wer?.art === 2 }
  }
  /** Ist der Weg mit diesem Versatz auf ganzer Länge frei? Bewegtes wird für die Dauer des Manövers vorausgedacht. */
  passt(S: Sicht, H: readonly Hind[], L: Lage, ziel: number, D: number, T: number, von = 0) {
    const i0 = Math.max(0, Math.round((von - S.von) / ST)), i1 = Math.min(S.n, Math.ceil((D - S.von) / ST)); if (D - S.von > (S.n + 2) * ST) return false; const j0 = klemm(Math.round(-S.von / ST), 0, S.n - 1), tx = S.tx[j0], tz = S.tz[j0], px = S.x[j0] - tz * this.sh, pz = S.z[j0] + tx * this.sh
    for (const h of H) { const dx = h.x - px, dz = h.z - pz, al = dx * tx + dz * tz, la = -dx * tz + dz * tx, mit = Math.sin(h.yaw) * tx + Math.cos(h.yaw) * tz; if (al < -L.hl - h.hl + .3 && Math.abs(la) < 1.3 && mit > .3) continue; const vor = Math.abs(h.v) * T, m = L.hw + (h.art === 1 ? .55 : h.art === 2 ? .8 : h.art === 3 && L.genau ? .05 : .22), R = h.hl + vor + m; for (let i = i0; i < i1; i++) { const s = S.von + i * ST, o = s < 0 ? this.sh : this.off(s, ziel, Math.max(3, L.v)), x = S.x[i] - S.tz[i] * o, z = S.z[i] + S.tx[i] * o; if (Math.abs(x - h.x) > R || Math.abs(z - h.z) > R) continue; if (abstand(h, x, z, vor) < m) return false } } return true
  }
  /** Entscheidet, ob und wie weit ausgewichen wird */
  denk(S: Sicht, H: readonly Hind[], L: Lage, g: { gap: number; vl: number; ped: boolean }, dt: number, hinten: (d: number) => boolean) {
    const h = this.vor, gr = L.grund ?? 0, blockiert = !!h && g.gap < 9 + L.v * 1.6 && g.vl < Math.max(1, L.lim * .72) && (!h.wartet || h.art === 3 || !!L.eilig || !!L.schmal) && !(L.rot && h.art === 0 && !L.eilig && !L.schmal); this.warte = blockiert ? this.warte + dt : Math.max(0, this.warte - dt * 2); this.ruhe -= dt; if ((this.uhr -= dt) > 0) return; this.uhr = .22; if (L.starr) { this.ziel = 0; return }
    const aus = Math.abs(this.ziel - gr) > .05 || Math.abs(this.sh - gr) > .25, geduld = L.eilig ? 0 : L.schmal && h?.art !== 2 ? .4 : !h ? 0 : h.art === 1 ? .2 : h.art === 2 ? 3.5 : h.art === 3 ? .5 : 1.4
    // Zurück auf die eigene Linie, sobald neben und vor uns frei ist
    if (aus && this.ruhe < 0 && this.passt(S, H, L, gr, Math.min(L.v * 1.8 + 9 + L.hl, S.von + S.n * ST - 1), 1.1, -L.hl - 1.5)) { this.ziel = gr; return } if (!aus) this.ziel = gr
    if (!blockiert || this.warte < geduld) return; const vz = Math.max(L.lim * .8, 4), weg = Math.max(0, g.gap) + h!.hl * 2 + (L.genau && h!.art === 3 ? L.hl + 1 : L.hl * 2 + 6), T0 = Math.min(9, weg / Math.max(2.5, vz - g.vl)), D = Math.min(weg + g.vl * T0, 74), T = Math.min(9, D / Math.max(3.5, (L.v + vz) / 2)); if (g.vl > 2.5 && h!.art === 0 && !L.eilig && !L.schmal && (L.knoten ?? 999) < D + 8) return; if ((L.knoten ?? 999) < 6 && h!.art === 0 && !L.eilig && !L.schmal) return
    if (S.von + S.n * ST < Math.min(D, 30)) return; const K = L.schmal ? [-.6, .5, -1.1, .9, -1.6, -2.2, -2.8] : L.genau ? h!.art === 3 ? [-.2, .2, -.4, .4, -.6, .6, -.8, .8, -1, 1.1, -1.3, -1.6, -2, -2.4, -2.9, -3.4] : [-.6, -1, -1.4, -1.9, -2.4, -2.9, -3.4, .4, .8] : [-.6, -1, -1.4, -1.9, -2.4, -2.9, -3.4, .7]
    for (const c of K) { const q = gr + c; if (-q > L.li - L.hw + (L.genau ? .2 : -.05) || q > L.re - L.hw + (L.schmal ? .1 : L.genau ? .6 : .3)) continue; if (this.passt(S, H, L, q, Math.min(D, S.von + S.n * ST - 1), T)) { this.ziel = q; this.ruhe = .8; this.rueck = 0; return } }
    // Zu dicht dran, um auszuscheren: ein Stück zurücksetzen
    if (this.rueck <= 0 && g.vl < .3 && g.gap < 4.6 && L.v < .3 && this.warte > geduld + .8 && hinten(5)) { this.rueck = 5.2 - g.gap; this.warte = geduld * .5 }
  }
  /** Seitwärts nur, solange das Fahrzeug rollt */
  roll(v: number, dt: number) { const a = Math.min(1.8, Math.abs(v) * .55) * dt, d = klemm(this.ziel - this.sh, -a, a); this.sh += d; const w = dt > 0 && Math.abs(v) > .3 ? klemm(Math.atan2(d / dt, Math.abs(v)) * Math.sign(v), -.42, .42) : 0; this.schraeg += (w - this.schraeg) * Math.min(1, dt * 7); return d }
  leer() { this.sh = this.ziel = this.warte = this.rueck = this.schraeg = 0; this.vor = null }
}
