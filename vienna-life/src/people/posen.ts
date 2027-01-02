import * as THREE from 'three'
/** Errechnete Haltungen für Situationen, für die es keine Aufnahmen gibt: ducken, am Boden liegen, knien, Hände hoch, salutieren, Schlauch halten.
 *  Alle entstehen aus der ruhigen Standpose, indem Gliedmaßen auf Ziele gebeugt werden. */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
type Ws = THREE.Matrix4[]
export const at = (W: Ws, i: number) => new THREE.Vector3().setFromMatrixPosition(W[i])
/** Knochen i0..i1 samt Kindern um einen Punkt drehen (Weltlage) */
export function turnBones(W: Ws, i0: number, i1: number, p: THREE.Vector3, q: THREE.Quaternion) { const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(p.clone().sub(p.clone().applyQuaternion(q))); for (let i = i0; i <= i1; i++) W[i].premultiply(m) }
/** Zwei-Knochen-Lösung: Gliedmaße u-l-e so beugen, dass e das Ziel erreicht */
export function ik(W: Ws, u: number, l: number, e: number, last: number, to: THREE.Vector3, hint: THREE.Vector3) { const A = at(W, u), B = at(W, l), C = at(W, e), a = A.distanceTo(B), b = B.distanceTo(C), d = to.clone().sub(A), D = Math.min(d.length(), (a + b) * .999); d.normalize(); const x = (a * a - b * b + D * D) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), n = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(), J = A.clone().addScaledVector(d, x).addScaledVector(n, h), Q = (f: THREE.Vector3, t: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(f.normalize(), t.normalize()); turnBones(W, u, last, A, Q(B.sub(A), J.clone().sub(A))); const B2 = at(W, l), C2 = at(W, e); turnBones(W, l, last, B2, Q(C2.sub(B2), A.clone().addScaledVector(d, D).sub(B2))) }
const rot = (W: Ws, a: number, b: number, p: number, ax: THREE.Vector3, w: number) => turnBones(W, a, b, at(W, p), new THREE.Quaternion().setFromAxisAngle(ax, w))
const shift = (W: Ws, d: THREE.Vector3) => { const m = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z); for (const w of W) w.premultiply(m) }
/** Arme: links Oberarm 7, rechts 16. Beine: links 24, rechts 28 */
const arm = (W: Ws, r: boolean, to: THREE.Vector3, hint: THREE.Vector3) => r ? ik(W, 16, 17, 18, 23, to, hint) : ik(W, 7, 8, 9, 14, to, hint)
const leg = (W: Ws, r: boolean, to: THREE.Vector3, hint: THREE.Vector3) => r ? ik(W, 28, 29, 30, 31, to, hint) : ik(W, 24, 25, 26, 27, to, hint)
/** Fußsohle nach dem Beugen wieder ausrichten */
const foot = (W: Ws, r: boolean, dir: THREE.Vector3) => { const [f, t] = r ? [30, 31] : [26, 27]; turnBones(W, f, t, at(W, f), new THREE.Quaternion().setFromUnitVectors(at(W, t).sub(at(W, f)).normalize(), dir.clone().normalize())) }
const FOOT = V(0, -.62, .78)
export const POSES: Record<string, (W: Ws, h: number) => void> = {
  /** Liegt halb auf der Seite, wie in stabiler Seitenlage */
  boden(W) { rot(W, 0, 31, 0, X, -Math.PI / 2); rot(W, 0, 31, 0, Z, 1.02); shift(W, V(0, .17 - at(W, 0).y, 0)); const p = at(W, 0), c = at(W, 3); leg(W, true, V(p.x + .16, .1, p.z + .52), V(1, .35, .5)); leg(W, false, V(p.x - .02, .09, p.z + .74), V(1, .1, .2)); foot(W, true, V(.3, -.1, .9)); foot(W, false, V(.3, -.1, .9)); arm(W, true, V(c.x + .36, .09, c.z - .2), V(.3, .4, 1)); arm(W, false, V(c.x + .34, .07, c.z - .02), V(.6, .2, .5)); rot(W, 5, 5, 5, X, .25) },
  /** Kauert sich zusammen, Hände über dem Kopf */
  duck(W, h) { const L = at(W, 26), R = at(W, 30); shift(W, V(0, .4 * h / 1.75 - at(W, 0).y, -.1)); leg(W, false, V(L.x + .04, L.y, .06), V(.25, .2, 1)); leg(W, true, V(R.x - .04, R.y + .02, -.12), V(-.25, .1, 1)); foot(W, false, FOOT); foot(W, true, FOOT); rot(W, 1, 23, 1, X, .5); rot(W, 3, 23, 3, X, .32); rot(W, 5, 5, 5, X, .3); const k = at(W, 5); arm(W, false, V(k.x + .1, k.y + .16, k.z + .03), V(1, -.3, .5)); arm(W, true, V(k.x - .1, k.y + .16, k.z + .03), V(-1, -.3, .5)) },
  /** Kniet und hilft jemandem am Boden */
  knien(W, h) { const L = at(W, 26), k = h / 1.75; shift(W, V(0, .5 * k - at(W, 0).y, 0)); leg(W, false, V(L.x + .05, L.y, .3), V(.2, .3, 1)); leg(W, true, V(-.14, .1, -.42), V(-.1, -.6, 1)); foot(W, false, FOOT); foot(W, true, V(0, -.75, .5)); rot(W, 1, 23, 1, X, .42); rot(W, 3, 23, 3, X, .2); arm(W, false, V(.13, .3 * k, .56), V(.8, .3, 0)); arm(W, true, V(-.12, .32 * k, .5), V(-.8, .3, 0)) },
  /** Ergibt sich */
  haende(W, h) { arm(W, false, V(.33, h * .99, .1), V(1, -.4, .1)); arm(W, true, V(-.33, h * .99, .1), V(-1, -.4, .1)) },
  salut(W) { const k = at(W, 5); arm(W, true, V(k.x - .12, k.y + .1, k.z + .1), V(-1, .1, -.1)); arm(W, false, V(.19, at(W, 0).y - .06, .02), V(.6, 0, -1)); leg(W, false, V(.06, at(W, 26).y, 0), Z); leg(W, true, V(-.06, at(W, 30).y, 0), Z) },
  /** Steht mit dem Strahlrohr */
  schlauch(W, h) { const k = h / 1.75; leg(W, false, V(.13, at(W, 26).y, .2), V(.1, 0, 1)); leg(W, true, V(-.15, at(W, 30).y, -.2), V(-.1, 0, 1)); rot(W, 1, 23, 1, X, .14); arm(W, false, V(.02, 1.08 * k, .5), V(1, -.6, 0)); arm(W, true, V(-.12, .98 * k, .22), V(-1, -.4, -.4)) },
  /** Trägt eine Kiste vor dem Bauch */
  tragen(W, h) { const k = h / 1.75; arm(W, false, V(.2, 1.02 * k, .32), V(1, -.8, -.4)); arm(W, true, V(-.2, 1.02 * k, .32), V(-1, -.8, -.4)); rot(W, 1, 6, 1, X, -.05) },
  /** Arbeitet auf Hüfthöhe: Motorraum, Herd, Absperrung */
  werken(W, h) { const k = h / 1.75; rot(W, 1, 23, 1, X, .34); rot(W, 5, 5, 5, X, .15); arm(W, false, V(.15, .98 * k, .5), V(1, -.4, -.3)); arm(W, true, V(-.13, 1.03 * k, .46), V(-1, -.4, -.3)) },
  /** Regelt den Verkehr: ein Arm ausgestreckt */
  regeln(W) { const s = at(W, 16), t = at(W, 7); arm(W, true, V(s.x - .62, s.y - .02, .06), V(0, -1, -.4)); arm(W, false, V(t.x + .1, t.y + .05, .56), V(1, -.6, 0)) }
}
export { X, Y, Z }
/** Laufend errechnete Haltungen zu zweit und am Steuer. t zählt in Vierteln (Walzer) oder Sekunden. */
export type Haltung = (W: Ws, h: number, t: number) => void
const schritt = (W: Ws, t: number) => { const s = Math.sin(Math.PI * t / 3), v = Math.cos(Math.PI * t / 3), b = (t % 3 + 3) % 3, auf = b < 1 ? -.022 : .012 * Math.sin((b - 1) / 2 * Math.PI), L = at(W, 26), R = at(W, 30); shift(W, V(0, auf - .015, 0)); const l = Math.max(0, -v) * .05 * Math.abs(v), r = Math.max(0, v) * .05 * Math.abs(v); leg(W, false, V(L.x * .7, L.y + l, -.17 * s), V(.1, 0, 1)); leg(W, true, V(R.x * .7, R.y + r, .17 * s), V(-.1, 0, 1)); foot(W, false, FOOT); foot(W, true, FOOT) }
const liegt = (W: Ws, h: number, t: number, s: number) => { const k = h / 1.75, a = Math.sin(t * 1.5) * .006; rot(W, 0, 31, 0, X, -Math.PI / 2); shift(W, V(0, .12 - at(W, 0).y, 0)); const p = at(W, 0), c = at(W, 7), d = at(W, 16); leg(W, false, V(p.x + .1, .1, p.z + .84 * k), V(.3, 1, 0)); leg(W, true, V(p.x - .1, .1, p.z + .84 * k), V(-.3, 1, 0)); arm(W, false, V(c.x + .1, .1, p.z + .06 * k), V(1, .1, .2)); arm(W, true, V(d.x - .1, .1, p.z + .06 * k), V(-1, .1, .2)); rot(W, 5, 5, 5, Z, -.62 * s); rot(W, 3, 23, 3, X, a) }
/** Abstand der beiden Tanzenden */
export const PAAR = .47
/** Kniet und streichelt etwas in Höhe y, Abstand z (Meter) */
export const krault = (y: number, z: number): Haltung => (W, h, t) => { const k = h / 1.75, L = at(W, 26), b = Math.max(0, .85 - y) * .75 + .12; shift(W, V(0, .5 * k - at(W, 0).y, 0)); leg(W, false, V(L.x + .05, L.y, .34), V(.15, .3, 1)); leg(W, true, V(-.12, .09, -.4), V(-.1, -.6, 1)); foot(W, false, FOOT); foot(W, true, V(0, -.75, .5)); rot(W, 1, 23, 1, X, b); rot(W, 5, 5, 5, X, .18); const s = Math.sin(t * 3.4); arm(W, true, V(-.03 + Math.cos(t * 3.4) * .015, y + .02 + Math.max(0, s) * .02, z - .02 + s * .055), V(-1, -.5, 0)); arm(W, false, V(.17, .66 * k, .3), V(1, -.2, -.3)) }
export const HALT: Record<string, Haltung> = {
  fuehrt(W, h, t) { const k = h / 1.8; schritt(W, t); rot(W, 1, 23, 1, X, -.03); arm(W, false, V(.6, 1.42 * k, PAAR / 2), V(.2, -1, -.2)); arm(W, true, V(-.17, 1.22 * k, PAAR + .1), V(-1, -.15, .1)) },
  folgt(W, h, t) { const k = h / 1.7; schritt(W, t); rot(W, 1, 23, 1, X, -.09); rot(W, 5, 5, 5, Y, .22); arm(W, true, V(-.6, 1.38 * k, PAAR / 2), V(-.2, -1, -.2)); arm(W, false, V(.21, 1.36 * k, PAAR - .13), V(1, -.3, 0)) },
  umarmt(W, h, t) { const k = h / 1.75, a = Math.sin(t * 1.3) * .012; rot(W, 1, 23, 1, X, .07 + a * .4); rot(W, 5, 5, 5, X, .12); rot(W, 5, 5, 5, Z, -.14); arm(W, false, V(-.04, 1.36 * k, .43), V(1, -.2, .2)); arm(W, true, V(.05, 1.14 * k, .42), V(-1, -.2, .2)) },
  handL(W, h) { const k = h / 1.75; arm(W, false, V(.34, .84 * k, .06), V(.4, 0, -1)) },
  handR(W, h) { const k = h / 1.75; arm(W, true, V(-.34, .84 * k, .06), V(-.4, 0, -1)) },
  /** Kniet mit dem Ring in der Hand */
  antrag(W, h) { const k = h / 1.75, L = at(W, 26); shift(W, V(0, .5 * k - at(W, 0).y, 0)); leg(W, false, V(L.x + .05, L.y, .34), V(.15, .3, 1)); leg(W, true, V(-.12, .09, -.4), V(-.1, -.6, 1)); foot(W, false, FOOT); foot(W, true, V(0, -.75, .5)); rot(W, 5, 5, 5, X, -.3); arm(W, true, V(-.05, .98 * k, .46), V(-1, -.7, 0)); arm(W, false, V(.09, .93 * k, .43), V(1, -.7, 0)) },
  /** Hände vor dem Körper, einander gehalten */
  /** Liegt entspannt auf einer Liege, Kopf nach hinten; Ursprung ist die Polsterhöhe */
  sonnt(W) { rot(W, 0, 31, 0, X, -Math.PI / 2 + .04); rot(W, 1, 23, 1, X, .42); rot(W, 5, 5, 5, X, .25); const p = at(W, 0); shift(W, V(-p.x, .13 - p.y, .12 - p.z)); const s = at(W, 16), t = at(W, 7); arm(W, true, V(s.x - .07, s.y - .1, s.z + .5), V(-1, .2, 0)); arm(W, false, V(t.x + .07, t.y - .1, t.z + .5), V(1, .2, 0)) },
  /** Aufrecht im Wasser: Schultern schauen heraus, Arme rudern */
  treibt(W, h, t) { shift(W, V(0, -h * .86 + Math.sin(t * 1.8) * .02, 0)); const s = at(W, 16), l = at(W, 7), q = Math.sin(t * 2.4) * .14; arm(W, true, V(s.x - .3, s.y - .12, s.z + .25 + q), V(-.3, -1, -.3)); arm(W, false, V(l.x + .3, l.y - .12, l.z + .25 - q), V(.3, -1, -.3)) },
  /** Brustschwimmen */
  brust(W, h, t) { rot(W, 0, 31, 0, X, 1.36); rot(W, 4, 5, 4, X, -.95); const p = at(W, 0), k = (Math.sin(t * 3.1) + 1) / 2; shift(W, V(0, -.16 - p.y, -p.z)); const s = at(W, 16), l = at(W, 7), L = at(W, 26), R = at(W, 30), o = .08 + k * .42, v = .58 - k * .42; arm(W, true, V(s.x - o + .1, s.y - .1, s.z + v), V(-1, -.4, 0)); arm(W, false, V(l.x + o - .1, l.y - .1, l.z + v), V(1, -.4, 0)); const b = Math.max(0, Math.sin(t * 3.1 + 1.2)); leg(W, false, V(L.x + b * .22, L.y - b * .05, L.z + b * .3), V(1, -.3, 0)); leg(W, true, V(R.x - b * .22, R.y - b * .05, R.z + b * .3), V(-1, -.3, 0)); void h },
  /** Kraulen: Arme kreisen gegengleich, Beine schlagen */
  krault(W, h, t) { rot(W, 0, 31, 0, X, 1.48); rot(W, 4, 5, 4, X, -.5); const p = at(W, 0); shift(W, V(0, -.13 - p.y, -p.z)); const r = Math.sin(t * 5) * .28; rot(W, 1, 23, 1, Z, r); const s = at(W, 16), l = at(W, 7), a = t * 5, e = .56, L = at(W, 26), R = at(W, 30), c = Math.sin(t * 15) * .1; arm(W, true, V(s.x - .06, s.y + Math.sin(a) * e * .8, s.z + Math.cos(a) * e), V(-1, .5, 0)); arm(W, false, V(l.x + .06, l.y - Math.sin(a) * e * .8, l.z - Math.cos(a) * e), V(1, .5, 0)); leg(W, false, V(L.x, L.y + c, L.z), V(0, -1, .1)); leg(W, true, V(R.x, R.y - c, R.z), V(0, -1, .1)); void h },
  /** Eislaufen: Beine stoßen abwechselnd ab, Arme pendeln gegen */
  eis(W, h, t) { const k = Math.sin(t * 3.2), L = at(W, 26), R = at(W, 30), a = Math.max(0, k), b = Math.max(0, -k); rot(W, 4, 5, 4, X, -.12); rot(W, 1, 23, 1, X, .24); const s = at(W, 16), l = at(W, 7); arm(W, true, V(s.x - .26, s.y - .38, s.z + k * .36), V(-.5, 0, -1)); arm(W, false, V(l.x + .26, l.y - .38, l.z - k * .36), V(.5, 0, -1)); leg(W, false, V(L.x + a * .34, L.y + a * .1, L.z - a * .42), V(.1, 0, 1)); leg(W, true, V(R.x - b * .34, R.y + b * .1, R.z - b * .42), V(-.1, 0, 1)); void h },
  /** Pirouette: Arme eng, ein Bein angewinkelt */
  dreht(W, h, t) { const s = at(W, 16), l = at(W, 7), L = at(W, 26), y = (s.y + l.y) / 2 - .12; arm(W, true, V(.06, y, .3), V(-1, -.3, .2)); arm(W, false, V(-.06, y + .03, .32), V(1, -.3, .2)); leg(W, false, V(L.x - .04, L.y + .22, L.z + .14), V(.2, 0, 1)); void h; void t },
  /** Hebt im Sitzen oder Stehen die Bieterkarte */
  gebot(W) { const s = at(W, 16); arm(W, true, V(s.x - .1, s.y + .4, s.z + .2), V(-1, -.3, .3)) },
  haelt(W, h) { const k = h / 1.75; arm(W, false, V(.13, 1.02 * k, .37), V(1, -.6, -.3)); arm(W, true, V(-.13, 1.02 * k, .37), V(-1, -.6, -.3)) },
  /** Hält den Brautstrauß vor der Taille */
  strauss: Object.assign((W: Ws, h: number, t: number) => { const k = h / 1.75, a = Math.sin(t * 1.2) * .003; arm(W, false, V(.035, .99 * k + a, .25), V(1, -.45, -.5)); arm(W, true, V(-.035, .97 * k + a, .25), V(-1, -.45, -.5)) }, { strauss: true }),
  /** Ein Arm um die Person zur Linken bzw. zur Rechten, für Fotos */
  armL(W, h) { const k = h / 1.75; arm(W, false, V(.5, 1.2 * k, -.13), V(.3, -.5, -1)); rot(W, 5, 5, 5, Z, -.09) },
  armR(W, h) { const k = h / 1.75; arm(W, true, V(-.5, 1.2 * k, -.13), V(-.3, -.5, -1)); rot(W, 5, 5, 5, Z, .09) },
  /** Liegt ruhig am Rücken, Kopf nach -z, das Gesicht der anderen Person zugewandt; t in Sekunden für den Atem */
  liegtL(W, h, t) { liegt(W, h, t, 1) }, liegtR(W, h, t) { liegt(W, h, t, -1) },
  /** Sitzt nah beieinander: ein Arm liegt auf der Lehne hinter der Person zur Linken, die Person selbst lehnt sich an */
  lehneL(W) { const l = at(W, 7); arm(W, false, V(l.x + .38, l.y - .1, l.z - .17), V(.2, -.5, -1)); rot(W, 5, 5, 5, Z, -.08) },
  lehneR(W) { const s = at(W, 16); arm(W, true, V(s.x - .38, s.y - .1, s.z - .17), V(-.2, -.5, -1)); rot(W, 5, 5, 5, Z, .08) },
  anL(W) { rot(W, 2, 23, 2, Z, -.07); rot(W, 5, 5, 5, Z, -.2) }, anR(W) { rot(W, 2, 23, 2, Z, .07); rot(W, 5, 5, 5, Z, .2) },
  /** Hält der anderen Person die Hand zum Handkuss hin */
  reicht(W, h, t) { const k = h / 1.75; arm(W, true, V(-.04, 1.2 * k + Math.sin(t * 2) * .004, .43), V(-1, -.6, 0)); arm(W, false, V(.19, at(W, 0).y - .03, .05), V(.6, 0, -1)) },
  /** Hebt beide Hände vor den Mund: überrascht */
  staunt(W) { const k = at(W, 5); arm(W, false, V(.1, k.y - .1, k.z + .12), V(.45, -1, .15)); arm(W, true, V(-.1, k.y - .1, k.z + .12), V(-.45, -1, .15)) },
  /** Hält sich die Augen zu */
  blind(W) { const k = at(W, 5); arm(W, false, V(.105, k.y - .01, k.z + .14), V(.5, -1, .15)); arm(W, true, V(-.105, k.y - .01, k.z + .14), V(-.5, -1, .15)) },
  /** Hält ein Paket vor dem Bauch hin */
  gibt(W, h) { const k = h / 1.75; arm(W, false, V(.11, 1.06 * k, .36), V(1, -.8, -.3)); arm(W, true, V(-.11, 1.06 * k, .36), V(-1, -.8, -.3)); rot(W, 5, 5, 5, X, .1) },
  /** Händedruck: rechte Hand zur Mitte, leichtes Auf und Ab */
  schuettel(W, h, t) { const k = h / 1.75; arm(W, true, V(-.03, 1.03 * k + Math.sin(t * 7) * .018 * Math.max(0, 1 - t * .32), .47), V(-1, -.7, -.2)); arm(W, false, V(.21, at(W, 0).y - .04, .05), V(.6, 0, -1)); rot(W, 1, 23, 1, X, .05) },
  /** Sitzt am Tisch und unterschreibt */
  schreibt(W, _h, t) { const s = at(W, 16); arm(W, true, V(-.05 + Math.sin(t * 9) * .012 - (t % 2.6) * .03, s.y - .36 + Math.abs(Math.sin(t * 11)) * .006, .44), V(-1, -.3, -.1)); arm(W, false, V(.16, s.y - .37, .4), V(1, -.3, -.1)); rot(W, 5, 5, 5, X, .32); rot(W, 1, 23, 1, X, .07) },
  /** Hält ein Namensschild vor der Brust */
  schild(W, h) { const k = h / 1.75; arm(W, false, V(.17, 1.12 * k, .29), V(1, -.8, -.3)); arm(W, true, V(-.17, 1.12 * k, .29), V(-1, -.8, -.3)) },
  /** Hebt das Glas */
  prost(W, h, t) { const k = h / 1.75, s = at(W, 16); arm(W, true, V(-.1, s.y - .02 + Math.sin(t * 2) * .01, s.z + .4 * k), V(-1, -.7, 0)) },
  /** Winkt mit erhobener Hand; t in Sekunden */
  winkt(W, h, t) { const s = at(W, 16); arm(W, true, V(s.x - .22 + Math.sin(t * 9) * .09, h * 1.03, .16), V(-1, -.5, 0)) },
  lenkt(W, _h, t) { const s = at(W, 16), l = at(W, 7), d = Math.max(-.09, Math.min(.09, t * .12)); arm(W, false, V(.16, l.y - .24 - d, l.z + .43), V(.8, -1, 0)); arm(W, true, V(-.16, s.y - .24 + d, s.z + .43), V(-.8, -1, 0)) }
}
/** Skifahren. Alle Werte 0..1, kante und quer mit Vorzeichen; die Fahrt regelt sie laufend nach */
export interface SkiHaltung { f: Haltung; /** in den Knien */ tief: number; /** Abfahrtshocke */ hocke: number; pflug: number; /** Ski quer zum Oberkörper, Radiant */ quer: number; /** Kurvenlage, + nach links */ kante: number; /** Doppelstockschub, 0 = aus, sonst Phase 0..1 */ schub: number; /** Arme seitlich in der Luft */ luft: number; /** Schleppbügel: lehnt sich zurück */ zug: number; /** Griff an den Ski in der Luft, 0..1, und welcher (GRABS) */ grab: number; art: number }
export function skihaltung(): SkiHaltung {
  const P: SkiHaltung = { tief: .3, hocke: 0, pflug: 0, quer: 0, kante: 0, schub: 0, luft: 0, zug: 0, grab: 0, art: 0, f: () => {} }
  P.f = (W, h, t) => {
    const k = h / 1.75, L = at(W, 26), y = L.y + .035, s = P.schub, zu = s > 0 ? Math.sin(Math.min(1, s * 1.7) * Math.PI) : 0, tief = (.06 + .17 * P.tief + .2 * P.hocke + .12 * zu + .44 * P.grab) * k * (1 - P.zug * .7), w = .11 + .13 * P.pflug
    shift(W, V(0, -tief, (-.05 - .16 * P.hocke - .05 * P.tief) * k)); const cs = Math.cos(P.quer), sn = Math.sin(P.quer), F = (x: number, z: number) => V(x * cs + z * sn, y, -x * sn + z * cs); const vor = P.kante * .07
    leg(W, false, F(w, vor - .05), V(.12 - P.kante * .25 + P.quer, .1, 1)); leg(W, true, F(-w, -vor - .05), V(-.12 - P.kante * .25 + P.quer, .1, 1)); for (const r of [false, true]) { const a = P.quer + (r ? 1 : -1) * .26 * P.pflug; foot(W, r, V(Math.sin(a) * .78, -.5, Math.cos(a) * .78)) }
    const bug = .22 + .2 * P.tief + .66 * P.hocke + .55 * zu - .3 * P.zug + P.grab * (P.art === 4 ? .5 : .85); rot(W, 1, 23, 1, X, bug * .6); rot(W, 3, 23, 3, X, bug * .4); rot(W, 1, 23, 1, Z, P.kante * .2); rot(W, 4, 5, 4, X, -bug * .35); rot(W, 5, 5, 5, X, -bug * .38)
    const c = at(W, 3), a = Math.sin(t * 2.2) * .008, H = P.hocke, l = P.luft, z = P.zug; for (const r of [false, true]) { const q = r ? -1 : 1; const ziel = V(q * (.33 * (1 - H) + .1 * H + .34 * l - .17 * z), c.y - (.22 + .1 * H) * k + a + .1 * l - .06 * z + (r ? 1 : -1) * P.kante * .05, c.z + (.38 + .06 * H - .2 * l + .02 * z) * k); if (s > 0) { ziel.y += (.2 - .62 * Math.min(1, s * 1.7)) * k; ziel.z += (.14 - .72 * Math.min(1, s * 1.7)) * k } if (P.grab > .01) { const A = P.art, hand = A === 3 || (A === 1 ? !r : r), G = !hand ? V(q * .62, c.y + .12, c.z - .05) : A === 0 ? V(.13, y + .12, .3) : A === 1 ? V(-.1, y + .1, .1) : A === 2 ? V(-.24, y + .1, .04) : A === 3 ? V(q * .13, y + .14, .42) : V(-.16, y + .16, -.34); ziel.lerp(G, P.grab) } arm(W, r, ziel, V(q, -.75, -.5)) }
  }
  return P
}
/** Stellgrößen einer zärtlichen Haltung; die Szene regelt sie laufend nach, bis sich die Lippen wirklich treffen */
export interface Zartheit { /** Nach vorne beugen */ bug: number; /** Kopf nicken, neigen, drehen */ nick: number; neig: number; dreh: number; /** Auf die Zehenspitzen, in Metern */ zeh: number; /** In die Knie, in Metern */ tief: number; /** Schulterhöhe und Abstand der anderen Person */ schulter: number; weit: number; /** Ziel der rechten Hand in eigenen Koordinaten */ hand: THREE.Vector3 | null; /** Arme heben, 0..1 */ arm: number; arme: 'taille' | 'nacken' | 'offen' }
export const zart = (arme: Zartheit['arme']): Zartheit => ({ bug: .08, nick: .05, neig: 0, dreh: 0, zeh: 0, tief: 0, schulter: 1.4, weit: .4, hand: null, arm: 1, arme })
/** Nah beieinander stehen und sich küssen: Arme um die Taille oder um den Nacken */
export const kuss = (P: Zartheit): Haltung => (W, h, t) => {
  const a = Math.sin(t * 1.4) * .008, L = at(W, 26), R = at(W, 30); shift(W, V(0, P.zeh - P.tief, 0)); leg(W, false, V(L.x, L.y + P.zeh * .9, L.z + .02), V(.12, 0, 1)); leg(W, true, V(R.x, R.y + P.zeh * .9, R.z - .03), V(-.12, 0, 1)); if (P.zeh > .005) for (const r of [false, true]) foot(W, r, V(0, -.62 - P.zeh * 5, .78 - P.zeh * 4)); else { foot(W, false, FOOT); foot(W, true, FOOT) }
  rot(W, 1, 23, 1, X, P.bug * .55 + a); rot(W, 3, 23, 3, X, P.bug * .45); rot(W, 4, 5, 4, X, P.nick * .4); rot(W, 5, 5, 5, X, P.nick * .6); rot(W, 5, 5, 5, Y, P.dreh); rot(W, 5, 5, 5, Z, P.neig); const k = h / 1.75, w = Math.min(.48, P.weit), l0 = at(W, 9), r0 = at(W, 18), zu = (r: boolean, to: THREE.Vector3, hint: THREE.Vector3) => arm(W, r, (r ? r0 : l0).clone().lerp(to, P.arm), hint)
  if (P.arme === 'taille') { zu(false, V(.02, 1.13 * k, w + .07), V(1, -.35, .1)); zu(true, V(-.03, 1.05 * k, w + .07), V(-1, -.35, .1)) } else if (P.arme === 'nacken') { zu(false, V(.12, P.schulter + .15, w - .06), V(1, -.5, 0)); zu(true, V(-.12, P.schulter + .14, w - .07), V(-1, -.5, 0)) } else if (P.hand) { zu(true, P.hand, V(-1, -.5, 0)); arm(W, false, V(.19, at(W, 0).y - .03, -.06), V(.6, 0, -1)) }
}
/** Zielhaltung als Überlagerung: Hände an die Ausrüstung, Oberkörper leicht eingedreht. pitch > 0 zeigt nach oben. Liefert die Lage der rechten Hand. */
export function aimPose(W: Ws, kind: 1 | 2, pitch: number, low: number) {
  const P = -Math.max(-1.1, Math.min(1.1, pitch)) * (1 - low) + low * .72, Q = new THREE.Quaternion().setFromAxisAngle(X, P); if (kind === 2) { rot(W, 2, 23, 2, Y, -.42); rot(W, 4, 5, 4, Y, .4) } rot(W, 3, 23, 3, X, P * .22); const s = at(W, 16), t = at(W, 7), o = V((s.x + t.x) / 2, (s.y + t.y) / 2, (s.z + t.z) / 2)
  const T = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(Q).add(o); if (kind === 1) { arm(W, true, T(-.03, .02, .52), V(-.7, -1, 0)); arm(W, false, T(.035, -.015, .5), V(.8, -1, 0)) } else { arm(W, true, T(-.13, -.02, .2), V(-1, -.75, -.1)); arm(W, false, T(-.08, .0, .47), V(.5, -1, 0)) }
}
/** Schlag mit der rechten Hand, t von 0 bis 1 */
export function swingPose(W: Ws, t: number) { const a = Math.sin(Math.min(1, t * 1.5) * Math.PI), s = at(W, 16); rot(W, 2, 23, 2, Y, .5 - 1.05 * a); arm(W, true, V(s.x + .1 * a - .12, s.y + .14 - .34 * t, s.z + .12 + .46 * a), V(-1, -.3, -.3)); arm(W, false, V(.14, s.y - .16, .3), V(1, -.8, 0)) }
