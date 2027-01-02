import type { State } from './state'
import * as M from './liebe'
import type { Bez, Person, Ton } from './liebe'
import { hund } from './haustier'
/** Die gemeinsame Geschichte: Überraschungen, ehrlicher Streit mit Versöhnung und ihre Familie. Reine Regeln.
 *  Alle sind erwachsen und erfunden. Streit ist respektvoll, niemand wird kleingemacht, und jede Geschichte kann gut ausgehen. */
export type Kapitel = 'fruehstueck' | 'geschenk' | 'zettel' | 'hund' | 'streit' | 'familie'
export type Grund = 'vergessen' | 'eifersucht' | 'arbeit' | 'hoeren'
export interface Geschichte { /** Was als Nächstes ansteht */ neu?: { art: Kapitel; d: number; grund?: Grund }; /** Tag des letzten Kapitels */ letzt?: number; /** Offener Streit */ streit?: { d: number; grund: Grund; n: number; /** Heute schon geredet */ heute?: number }; /** Familie: 0 unbekannt, sonst Zuneigung 1..100 */ fam?: number; /** Letztes Essen bei der Familie */ famTag?: number; /** Zahl der Überraschungen und überstandenen Streite */ ueb?: number; stark?: number; hundFrage?: boolean; stern?: number }
const pick = <T>(a: readonly T[], r = Math.random) => a[Math.floor(r() * a.length)]
export const gesch = (b: Bez): Geschichte => b.gesch ??= {}
/** Andere Kontakte, die nach mehr aussehen */
export const nebenbei = (s: State, b: Bez) => M.aktive(s).filter(q => q !== b && !M.fest(q) && q.dates > 0 && q.sym >= 30)
/** Jede Nacht ein Blick auf das Paar: höchstens ein neues Kapitel alle zwei Tage */
export function paarNacht(s: State, r = Math.random): string[] {
  const b = M.partner(s), N: string[] = []; if (!b) return N; const g = gesch(b), p = M.person(b.id), n = M.vor(p)
  if (g.streit) { const d = s.day - g.streit.d; if (d >= 4) { g.streit = undefined; g.letzt = s.day; M.naeher(b, -5); M.trau(b, -3); N.push(`${n} redet wieder normal mit dir. Ein Gespräch wäre schöner gewesen.`) } else { M.naeher(b, -1); N.push(`Zwischen ${n} und dir ist noch etwas offen.`) } return N }
  if (g.neu && s.day - g.neu.d > 2) g.neu = undefined; if (g.neu || s.day - (g.letzt ?? b.seit) < 2) return N
  const A = nebenbei(s, b); let art: Kapitel | '' = '', grund: Grund | undefined
  if (A.length && r() < .55) { art = 'streit'; grund = 'eifersucht' } else if (!b.wohnt && s.day - b.k >= 3) { art = 'streit'; grund = 'vergessen' }
  else if (!g.fam && b.sym >= 50 && s.day - b.seit >= 3 && r() < .5) art = 'familie'
  else if (!hund(s) && !g.hundFrage && b.sym >= 55 && r() < .35) { art = 'hund'; g.hundFrage = true }
  else if (r() < .09 && s.day - b.seit > 5) { art = 'streit'; grund = pick(['arbeit', 'hoeren'] as const, r) }
  else if (r() < .25 + b.sym / 260) art = pick(b.wohnt ? ['fruehstueck', 'geschenk', 'zettel'] as const : ['geschenk', 'zettel'] as const, r)
  if (!art) return N; g.letzt = s.day; if (art === 'zettel') { zettel(s, b, r); return N } g.neu = { art, d: s.day, grund }; if (art === 'streit') { g.neu = undefined; g.streit = { d: s.day, grund: grund!, n: 0 }; b.chat.push([0, 'Können wir heute einmal in Ruhe reden? Mir liegt etwas am Herzen.']); N.push(`${n} möchte mit dir reden.`) }
  if (art === 'familie') { b.chat.push([0, 'Meine Mama fragt jeden Sonntag nach dir. Magst du meine Familie kennenlernen?']); N.push(`${n} möchte dir die Familie vorstellen.`) } return N
}
const ZETTEL = ['Am Spiegel klebt ein Zettel: „Du schaffst heute alles. Und wenn nicht, gibt es Palatschinken.“', 'In deiner Jackentasche: ein Zettel mit einem kleinen gezeichneten Herz und einer sehr schlechten Giraffe.', 'Auf der Kaffeemaschine steht: „Zweite Tasse gehört mir. Ich gehöre dir.“']
function zettel(s: State, b: Bez, r = Math.random) { b.chat.push([0, pick(ZETTEL, r)]); M.naeher(b, 1); s.energy = Math.min(1, s.energy + .05) }
// ---------- Streit ----------
export interface Runde { t: string; O: { t: string; w: number; a: string }[] }
const STREIT: Record<Grund, { auf: string; R: Runde[] }> = {
  vergessen: { auf: 'Ich habe tagelang nichts von dir gehört. Ich bin mir ziemlich unwichtig vorgekommen.', R: [
    { t: 'Was war denn los?', O: [{ t: '„Ich war mit mir beschäftigt und habe dich vergessen. Das tut mir leid.“', w: 3, a: 'Danke, dass du das so offen sagst.' }, { t: '„Ich hatte einfach viel um die Ohren.“', w: 0, a: 'Das haben wir alle. Ein Satz hätte gereicht.' }, { t: '„Du hättest dich ja auch melden können.“', w: -2, a: 'Habe ich. Zweimal.' }] },
    { t: 'Und wie machen wir das in Zukunft?', O: [{ t: '„Ein kurzer Gruß jeden Tag. Das verspreche ich dir.“', w: 3, a: 'Mehr brauche ich gar nicht.' }, { t: '„Was würde dir denn helfen?“', w: 3, a: 'Genau diese Frage, ehrlich gesagt.' }, { t: '„Das wird sich schon einspielen.“', w: -1, a: 'Von allein spielt sich so etwas nicht ein.' }] }] },
  eifersucht: { auf: 'Ich habe gesehen, dass du dich noch mit jemand anderem triffst. Das tut weh.', R: [
    { t: 'Ist das etwas Ernstes?', O: [{ t: '„Nein. Und ich hätte es dir selbst sagen müssen.“', w: 3, a: 'Ja, das hättest du. Gut, dass du es jetzt tust.' }, { t: '„Das sind nur Bekanntschaften.“', w: 0, a: 'So hat es nicht ausgesehen.' }, { t: '„Du bildest dir das ein.“', w: -3, a: 'Nein. Das tue ich nicht, und das weißt du.' }] },
    { t: 'Was heißt das jetzt für uns?', O: [{ t: '„Ich beende das. Ich möchte nur dich.“', w: 4, a: 'Dann glaube ich dir. Enttäusch mich nicht.' }, { t: '„Ich brauche kurz, um das zu sortieren.“', w: -1, a: 'Wenigstens bist du ehrlich.' }, { t: '„Lass uns nicht so ein Drama machen.“', w: -3, a: 'Es geht hier um uns. Nicht um ein Theaterstück.' }] }] },
  arbeit: { auf: 'Du bist ständig unterwegs, zwischen Terminen und Geschäften. Ich vermisse dich, obwohl du da bist.', R: [
    { t: 'Merkst du das eigentlich?', O: [{ t: '„Ja. Und ich vermisse uns auch.“', w: 3, a: 'Dann sind wir wenigstens zu zweit damit.' }, { t: '„Erzähl mir, wann es am schlimmsten war.“', w: 3, a: 'Vorgestern. Du hast genickt und gar nicht zugehört.' }, { t: '„Irgendwer muss das alles ja bezahlen.“', w: -2, a: 'Ich habe nie um mehr Geld gebeten. Nur um dich.' }] },
    { t: 'Was machen wir daraus?', O: [{ t: '„Ein Abend pro Woche gehört nur uns. Ohne Handy.“', w: 4, a: 'Mittwoch. Ich koche, du schneidest die Zwiebeln.' }, { t: '„Komm öfter mit mir mit.“', w: 2, a: 'Das gefällt mir. Ich wollte ohnehin wissen, was du den ganzen Tag tust.' }, { t: '„Nach dem nächsten Geschäft wird es ruhiger.“', w: -1, a: 'Das hast du beim letzten auch gesagt.' }] }] },
  hoeren: { auf: 'Gestern habe ich dir etwas Wichtiges erzählt, und du hast auf dein Handy geschaut.', R: [
    { t: 'Weißt du überhaupt noch, worum es ging?', O: [{ t: '„Ehrlich? Nein. Bitte erzähl es mir noch einmal.“', w: 4, a: 'Na gut. Aber diesmal legst du das Handy weg.' }, { t: '„Natürlich. Um … deine Arbeit?“', w: -1, a: 'Gut geraten ist auch daneben.' }, { t: '„Du erzählst halt viel.“', w: -3, a: 'Autsch.' }] },
    { t: 'Ich möchte einfach, dass du da bist, wenn du da bist.', O: [{ t: '„Du hast recht. Das hast du verdient.“', w: 3, a: 'Danke. Das war alles, was ich hören wollte.' }, { t: '„Handy aus, Herz an. Abgemacht?“', w: 3, a: 'Du bist furchtbar. Abgemacht.' }, { t: '„Ich versuche es.“', w: 1, a: 'Versuchen ist ein Anfang.' }] }] }
}
export const streitText = (g: Grund) => STREIT[g]
/** Nach dem Gespräch: ab 4 Punkten ist alles wieder gut. blumen: kleine Geste, die hilft */
export function streitEnde(s: State, b: Bez, punkte: number, blumen = false): boolean { const g = gesch(b), q = g.streit; if (!q) return true; q.n++; if (punkte + (blumen ? 1.5 : 0) + (q.n > 1 ? 1 : 0) < 4) { M.naeher(b, -2); return false } if (q.grund === 'eifersucht') for (const a of nebenbei(s, b)) M.trennen(s, a); g.streit = undefined; g.letzt = s.day; g.stark = (g.stark ?? 0) + 1; M.naeher(b, 5); M.trau(b, 7); b.k = s.day; M.erinnere(s, b, 'Wir haben uns gestritten und wieder vertragen.'); return true }
export const streitet = (b?: Bez) => !!b?.gesch?.streit
// ---------- Geschenk der anderen Seite ----------
export interface Gabe { n: string; t: string; wirk: 'kuchen' | 'uhr' | 'karten' | 'buch' | 'ball' }
const GABEN: Gabe[] = [{ n: 'Selbst gebackener Gugelhupf', t: 'Der Zucker obenauf ist ein Herz. Mit etwas Fantasie.', wirk: 'kuchen' }, { n: 'Ein Fotobuch von euch beiden', t: 'Auf jeder Seite steht in kleiner Schrift, was ihr an dem Tag geredet habt.', wirk: 'buch' }, { n: 'Eine alte Armbanduhr vom Flohmarkt', t: 'Sie geht sieben Minuten nach. „Damit du nie zu früh von mir weggehst.“', wirk: 'uhr' }, { n: 'Zwei Karten für heute Abend', t: 'Erste Reihe, und du darfst aussuchen, wer klatscht.', wirk: 'karten' }]
export const gabe = (s: State, r = Math.random): Gabe => hund(s) && r() < .3 ? { n: `Ein neuer Ball für ${hund(s)!.n}`, t: 'Er quietscht. Sehr laut. Entschuldige schon jetzt.', wirk: 'ball' } : pick(GABEN, r)
export function beschenkt(s: State, b: Bez, q: Gabe, dank: number) { const g = gesch(b); g.neu = undefined; g.letzt = s.day; g.ueb = (g.ueb ?? 0) + 1; M.naeher(b, 1 + dank); M.trau(b, 1 + dank * .5); b.k = s.day; if (q.wirk === 'kuchen') s.food = 1; if (q.wirk === 'karten') s.energy = 1; if (q.wirk === 'ball' && s.hund) s.hund.spass = 1; M.erinnere(s, b, `Ein Geschenk von ${M.vor(M.person(b.id))}: ${q.n}.`) }
// ---------- Familie ----------
export interface Verwandt { rolle: 'Mutter' | 'Vater' | 'Schwester' | 'Bruder'; n: string; w: boolean }
const zahl = (t: string) => { let h = 7; for (const c of t) h = h * 31 + c.charCodeAt(0) >>> 0; return h }
/** Immer dieselbe Familie für dieselbe Person */
export const familie = (p: Person): Verwandt[] => { const h = zahl(p.id), M1 = ['Renate', 'Gerlinde', 'Monika', 'Ingrid', 'Elfriede'], V = ['Herbert', 'Walter', 'Franz', 'Günther', 'Rudolf'], S = ['Lisa', 'Sophie', 'Vera'], B = ['Jakob', 'Felix', 'Tobias'], w = (h >> 6) % 2 === 0; return [{ rolle: 'Mutter', n: M1[h % 5], w: true }, { rolle: 'Vater', n: V[(h >> 3) % 5], w: false }, { rolle: w ? 'Schwester' : 'Bruder', n: (w ? S : B)[(h >> 8) % 3], w }] }
export interface Tischfrage { wer: 0 | 1 | 2; t: string; O: { t: string; w: number; a: string }[] }
export function tischfragen(s: State, b: Bez, erst: boolean, r = Math.random): Tischfrage[] {
  const p = M.person(b.id), n = M.vor(p), h = hund(s), L: Tischfrage[] = [
    { wer: 0, t: 'Nimm dir ordentlich, es ist genug da! Schmeckt es dir?', O: [{ t: '„Herrlich. Gibt es davon noch einen Löffel?“', w: 3, a: 'Wer so isst, darf bleiben!' }, { t: '„Sehr gut. Was ist da drinnen?“', w: 2, a: 'Das Rezept ist von meiner Oma. Ich schreib es dir auf.' }, { t: '„Im Haubenlokal machen sie es anders.“', w: -2, a: 'Im Haubenlokal gibt es auch keine zweite Portion.' }] },
    { wer: 1, t: `So. Und was hast du mit ${n} vor?`, O: [{ t: '„Gut zuhören. Und jeden Tag dafür sorgen, dass gelacht wird.“', w: 3, a: 'Hm. Eine bessere Antwort hatte ich damals auch nicht.' }, { t: '„Ehrlich gesagt: gemeinsam alt und ein bisschen verrückt werden.“', w: 2, a: 'Klingt vernünftig.' }, { t: '„Ich kann mir alles leisten, was das Herz begehrt.“', w: -2, a: 'Danach habe ich nicht gefragt.' }] },
    { wer: 2, t: `Hat ${n} dir schon erzählt, was bei der Schulaufführung passiert ist?`, O: [{ t: '„Nein! Erzähl. Und bitte mit allen Einzelheiten.“', w: 3, a: 'Also: Es gab ein Schaf, und das Schaf war nicht echt …' }, { t: '„Ich weiß von nichts, und ich habe nichts gehört.“', w: 2, a: 'Diplomatisch. Gefällt mir.' }, { t: '„Lassen wir das lieber.“', w: 0, a: 'Na gut. Aber nachher in der Küche!' }] },
    { wer: 0, t: `Früher war ${n} ganz anders. Was magst du am meisten?`, O: [{ t: `„Dass ${n} über die eigenen Witze zuerst lacht.“`, w: 3, a: 'Das war schon mit drei Jahren so!' }, { t: '„Das Herz. Und die Geduld mit mir.“', w: 3, a: 'Jetzt muss ich kurz in die Küche.' }, { t: '„Schwer zu sagen.“', w: -1, a: 'Aha.' }] },
    { wer: 1, t: 'Kannst du eigentlich etwas Praktisches? Ein Regal aufhängen zum Beispiel?', O: [{ t: '„Ja. Es hängt nur nicht ganz gerade.“', w: 3, a: 'Meines auch nicht. Seit 1994.' }, { t: '„Zeigst du mir, wie das geht?“', w: 3, a: 'Samstag, neun Uhr. Ich bringe die Wasserwaage.' }, { t: '„Dafür habe ich Leute.“', w: -2, a: 'Leute also. Aha.' }] },
    { wer: 2, t: h ? `Und das ist ${h.n}? Darf ich ein Stück Fleisch hinunterreichen?` : 'Ihr braucht dringend einen Hund. Oder?', O: h ? [{ t: '„Eines. Aber sag es niemandem.“', w: 3, a: 'Wir zwei verstehen uns.' }, { t: '„Lieber nicht, der Magen ist empfindlich.“', w: 1, a: 'Verstanden. Dann eben kraulen.' }, { t: '„Bitte keine Tiere am Tisch.“', w: -1, a: 'Er sitzt ja darunter.' }] : [{ t: '„Redest du mit mir oder soll ich es weitersagen?“', w: 3, a: 'Weitersagen, bitte. Möglichst oft.' }, { t: '„Wir denken darüber nach.“', w: 2, a: 'Denkt schneller!' }, { t: '„Mir reichen Menschen.“', w: 0, a: 'Auch ein Standpunkt.' }] }
  ]; if (erst) return [L[0], L[1], L[2], L[3]]; const A = [...L]; const R: Tischfrage[] = []; while (R.length < 3) R.push(A.splice(Math.floor(r() * A.length), 1)[0]); return R
}
/** Punkte aus dem Essen, liefert die neue Zuneigung der Familie */
export function familienessen(s: State, b: Bez, punkte: number, von: number): number { const g = gesch(b), q = Math.max(0, Math.min(1, punkte / von)), erst = !g.fam; g.fam = Math.round(Math.max(10, Math.min(100, erst ? 20 + q * 55 : g.fam! + (q - .3) * 22))); g.famTag = s.day; g.neu = undefined; g.letzt = s.day; M.naeher(b, 2 + q * 6); M.trau(b, 3 + q * 5); b.k = s.day; s.food = 1; M.erinnere(s, b, erst ? 'Das erste Essen bei der Familie.' : 'Sonntagsessen bei der Familie.'); return g.fam }
export const FAM = (n: number) => n >= 80 ? 'Du gehörst zur Familie' : n >= 55 ? 'Sie mögen dich' : n >= 35 ? 'Sie lernen dich kennen' : 'Noch etwas vorsichtig'
/** Der Segen der Familie hilft beim Antrag */
export const segen = (b: Bez) => (b.gesch?.fam ?? 0) >= 55
// ---------- Sternennacht ----------
export const TRAEUME: Runde[] = [
  { t: 'Wenn du dir alles wünschen dürftest: Wo sind wir in zehn Jahren?', O: [{ t: '„Genau hier. Nur mit einer besseren Decke.“', w: 3, a: 'Und mit mehr Käse. Abgemacht.' }, { t: '„In einem Haus voller Lärm und Lachen.“', w: 3, a: 'Sag das noch einmal. Ganz langsam.' }, { t: '„So weit denke ich nicht voraus.“', w: 0, a: 'Dann denke ich für uns beide.' }] },
  { t: 'Glaubst du, da oben schaut gerade jemand zu uns herunter?', O: [{ t: '„Ja, und die zwei dort streiten auch um die Decke.“', w: 3, a: 'Dann sind sie uns sehr ähnlich.' }, { t: '„Wenn ja, sollen sie neidisch sein.“', w: 3, a: 'Du bist unmöglich romantisch.' }, { t: '„Statistisch gesehen ist das möglich.“', w: 1, a: 'Danke. Wie überaus romantisch.' }] }
]
export const wesen = (p: Person, t: Ton) => M.wirkung(p, { t: '', ton: t })
