/** Luftfahrzeuge des Spiels. Muster und Hersteller sind erfunden; Maße und Leistungen entsprechen üblichen Klassen. */
export interface CraftModel {
  id: string; maker: string; name: string; kind: 'prop' | 'jet' | 'liner' | 'heli'; price: number; text: string
  /** Länge, Spannweite, Höhe, Rumpfhalbmesser, Schwerpunkthöhe über Boden */ L: number; B: number; H: number; R: number; cg: number
  /** Überziehgeschwindigkeit, Höchstgeschwindigkeit in m/s, Schub je Gewicht, Rollrate, zulässige Last */ vs: number; vmax: number; tw: number; roll: number; g: number; kd: number
  /** Bugrad, Hauptfahrwerk (z), halbe Spur */ nz: number; mz: number; tr: number; retract: boolean; seats: number
  eye: [number, number, number]; col: number[]
}
export const CRAFT: CraftModel[] = [
  { id: 'spatz', maker: 'Alpenflug', name: 'Libelle 2', kind: 'prop', price: 248_000, text: 'Einmotoriger Schulterdecker. Gutmütig, langsam, ideal für den ersten Flug.', L: 8.3, B: 11, H: 2.7, R: .62, cg: 1.25, vs: 25, vmax: 66, tw: .34, roll: 1.5, g: 3, kd: .11, nz: 1.55, mz: -.35, tr: 1.25, retract: false, seats: 4, eye: [.3, 1.62, .55], col: [0xb9202c, 0x1f4f9a, 0x2f7a4a, 0xe0a020] },
  { id: 'merkur', maker: 'Donauwerke', name: 'Merkur 7', kind: 'jet', price: 14_800_000, text: 'Zweistrahliges Geschäftsflugzeug mit Heckmotoren und Kabine für acht Gäste.', L: 17.4, B: 16.6, H: 5.4, R: 1.02, cg: 1.75, vs: 47, vmax: 215, tw: .42, roll: 1.5, g: 3, kd: .075, nz: 6, mz: -.9, tr: 1.5, retract: true, seats: 8, eye: [.36, 2.35, 6.05], col: [0x1b2230, 0x8a1c2c, 0xc9a24a, 0x2c5a6a] },
  { id: 'phoenix', maker: 'Donauwerke', name: 'Phönix 180', kind: 'liner', price: 88_000_000, text: 'Verkehrsflugzeug für 180 Gäste. Schwer, schnell und auf lange Pisten angewiesen.', L: 37.6, B: 35.8, H: 11.8, R: 1.98, cg: 3.3, vs: 66, vmax: 205, tw: .33, roll: .75, g: 1.6, kd: .07, nz: 12.6, mz: -1.1, tr: 3.8, retract: true, seats: 180, eye: [.52, 4.75, 15.4], col: [0xc3182b] },
  { id: 'kolibri', maker: 'Alpenflug', name: 'Kolibri H3', kind: 'heli', price: 3_900_000, text: 'Hubschrauber mit einer Turbine. Startet und landet überall, auch auf Dächern.', L: 10.9, B: 10.6, H: 3.3, R: .9, cg: 1.35, vs: 1, vmax: 72, tw: 1.5, roll: 1.4, g: 2, kd: 0, nz: 1.6, mz: -1.2, tr: 1.05, retract: false, seats: 5, eye: [-.36, 1.72, 1.55], col: [0xd8322a, 0x1d6fb8, 0xf2c230, 0x22262c] },
  { id: 'falke', maker: 'Donauwerke', name: 'Falke VIP', kind: 'heli', price: 9_600_000, text: 'Zwei Turbinen, sechs Rotorblätter, Lederkabine für acht Gäste. Schnell und leise.', L: 14.2, B: 13, H: 4.3, R: 1.1, cg: 1.6, vs: 1, vmax: 88, tw: 1.62, roll: 1.25, g: 2.2, kd: 0, nz: 2.6, mz: -1.6, tr: 1.3, retract: false, seats: 10, eye: [-.42, 2.02, 2.62], col: [0x14202e, 0xb89a5a, 0xf0f0ec, 0x6a1b26] }]
export const craft = (id: string) => CRAFT.find(c => c.id === id) ?? CRAFT[0]
/** Erfundene Fluglinien: Name, Kennung, Rumpf, Leitwerk, Streifen */
export const LINES: { n: string; k: string; a: string; b: string; c: string; m: number }[] = [
  { n: 'Donau Air', k: 'DA', a: '#f7f7f5', b: '#c3182b', c: '#f3b63a', m: 0 }, { n: 'Alpina', k: 'AP', a: '#f4f7f9', b: '#17508f', c: '#7fc3e8', m: 1 }, { n: 'Walzer', k: 'WZ', a: '#fbf6ec', b: '#6d1f2f', c: '#d9b36a', m: 2 }, { n: 'Nordlicht', k: 'NL', a: '#eef2f3', b: '#0f6a5c', c: '#9be0b0', m: 3 }, { n: 'Iberis', k: 'IB', a: '#ffffff', b: '#e2661a', c: '#ffc53a', m: 4 }, { n: 'Kiwi Jet', k: 'KJ', a: '#9ccb3b', b: '#3f7a1e', c: '#ffffff', m: 5 }]
export const CITIES = ['Berlin', 'Zürich', 'Paris', 'Rom', 'Madrid', 'London', 'Athen', 'Oslo', 'Istanbul', 'Lissabon', 'Warschau', 'Kopenhagen', 'Dublin', 'Brüssel', 'Belgrad', 'Barcelona', 'Graz', 'Innsbruck', 'Reykjavík', 'Kairo']
