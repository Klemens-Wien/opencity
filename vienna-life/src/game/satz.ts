/** Sprechtexte: Zerlegung in Sätze, Kennung und Stimmlage. Auch vom Werkzeug tools/stimmen.mjs benutzt, daher ohne weitere Abhängigkeiten. */
export const saetze = (t: string) => t.replace(/[„“”»«]/g, '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…:])\s+(?=[A-ZÄÖÜ0-9])/).map(s => s.trim()).filter(Boolean)
/** Kennung eines Satzes: Groß- und Kleinschreibung sowie Zeichen am Ende egal */
export const kennung = (s: string) => { const k = s.toLowerCase().replace(/[^a-zäöüß0-9éčćšžáóíèàç]+/g, ' ').trim(); let a = 2166136261, b = 5381; for (let i = 0; i < k.length; i++) { a = Math.imul(a ^ k.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ k.charCodeAt(i) } return (a >>> 0).toString(36) + ((b >>> 0) % 1296).toString(36) }
const F = new Set('Anna Lena Sophie Marie Katharina Elif Jovana Magdalena Hannah Theresa Ivana Clara Hanna Mei Sofia Linh Julia Elena Amélie Nora Mira Durchsage Empfang Clubleitung Einsatzleitung Leitstelle Sachbearbeitung Verkaufsberatung Hausverwaltung Sekretariat Vorfeldaufsicht Bildredaktion Reisegruppe Kundin Anrainerin Küche Personalbüro Büroleitung Tafel Élodie Assistenz Empfangsteam Ines Livia Colette Beatrix Salma Amira Priya'.split(' ')), M = new Set('Cole Emre Marko Luca Gast Koch Polier Meister Standler Joshua Luka Noah'.split(' '))
export type Lage = 'f' | 'm'
/** Welche Stimme zu wem passt */
export const lage = (wer: string): Lage => { const w = wer.trim(), v = w.split(/[\s:]/)[0]; return /^(Frau|Schwester|Oma)\b/.test(w) ? 'f' : /^(Herr|Oberst|Opa|Pater)\b/.test(w) || M.has(v) ? 'm' : F.has(v) || /(in|frau|erin|dame)$/.test(v) && v.length > 5 || /[ae]$/.test(v) && /^[A-Z]/.test(v) ? 'f' : 'm' }
/** Nur Schrift, keine Person */
export const stumm = (wer: string) => /^(Schwarzes Brett|Tafel|Info)$/.test(wer)
/** Jede Person klingt immer gleich, aber nicht wie die nächste */
export const klang = (wer: string) => { let h = 7; for (let i = 0; i < wer.length; i++) h = h * 31 + wer.charCodeAt(i) >>> 0; return .97 + h % 8 / 100 }
