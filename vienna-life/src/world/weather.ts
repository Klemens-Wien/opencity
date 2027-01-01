import { WELT } from '../reise/ziel'
/** Wetterlagen, Jahreszeiten und ihre natürliche Entwicklung (ohne Grafik, damit prüfbar). */
export type Weather = 'klar' | 'heiter' | 'wolkig' | 'bedeckt' | 'dunst' | 'nebel' | 'niesel' | 'regen' | 'stark' | 'gewitter' | 'wind' | 'schnee' | 'schneesturm'
export interface WP { cloud: number; dark: number; fog: number; rain: number; snow: number; wind: number; bolt: number }
const w = (cloud: number, dark: number, fog: number, wind: number, rain = 0, snow = 0, bolt = 0): WP => ({ cloud, dark, fog, rain, snow, wind, bolt })
/** Bewölkung, Verdunkelung, Dunstdichte je Meter, Wind 0..1, Regen, Schnee, Gewitter */
export const WEATHER: Record<Weather, WP> = {
  klar: w(.12, 0, .000075, .12), heiter: w(.36, .05, .00009, .2), wolkig: w(.62, .24, .00012, .32), bedeckt: w(.96, .6, .0002, .3), wind: w(.55, .18, .00009, .85),
  dunst: w(.4, .2, .0009, .06), nebel: w(.85, .5, .0095, .04), niesel: w(.97, .66, .0006, .22, .3), regen: w(1, .76, .0008, .42, .65), stark: w(1, .88, .0019, .62, 1), gewitter: w(1, .95, .0015, .92, 1, 0, 1),
  schnee: w(1, .56, .0019, .22, 0, .6), schneesturm: w(1, .72, .0065, .9, 0, 1)
}
export const WEATHER_NAME: Record<Weather, string> = { klar: 'klar', heiter: 'heiter', wolkig: 'wolkig', bedeckt: 'bedeckt', wind: 'stürmisch', dunst: 'dunstig', nebel: 'Nebel', niesel: 'Nieselregen', regen: 'Regen', stark: 'Starkregen', gewitter: 'Gewitter', schnee: 'Schneefall', schneesturm: 'Schneesturm' }
export type Season = 'winter' | 'fruehling' | 'sommer' | 'herbst'
export const SEASON_NAME: Record<Season, string> = { winter: 'Winter', fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst' }
export const SEASON_DAY: Record<Season, number> = { winter: 18, fruehling: 112, sommer: 185, herbst: 292 }
export const seasonOf = (d: number): Season => d < 60 || d >= 335 ? 'winter' : d < 152 ? 'fruehling' : d < 244 ? 'sommer' : 'herbst'
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Zustand der Pflanzenwelt am Kalendertag: Laubmenge, Herbstfärbung, Blüte, Frische, Laubfall */
export const flora = (d: number) => ({ leaf: Math.min(ss(82, 122, d), 1 - ss(292, 326, d)), autumn: ss(258, 300, d) * (1 - ss(345, 360, d)), bloom: ss(94, 106, d) * (1 - ss(120, 138, d)), fresh: ss(85, 110, d) * (1 - ss(135, 175, d)), fall: ss(268, 292, d) * (1 - ss(325, 340, d)), dry: 1 - ss(70, 115, d) + ss(285, 330, d) })
/** Lufttemperatur in °C nach Wiener Klimamitteln, Tageszeit und Lage */
export function temperature(d: number, h: number, k: WP) { const m = 11 - 11.2 * Math.cos(2 * Math.PI * (d - 18) / 365), a = 5.2 * (1 - .75 * k.cloud) * -Math.cos(2 * Math.PI * (h - 3.5) / 24); return WELT.klima.plus + m + a - 2.2 * k.rain - 2.5 * k.snow - 3 * k.bolt + (k.cloud < .3 && d < 60 ? -2 : 0) }
const NEXT: Record<Weather, [Weather, number][]> = {
  klar: [['heiter', 5], ['dunst', 1], ['wind', .6]], heiter: [['klar', 4], ['wolkig', 4], ['wind', 1]], wolkig: [['heiter', 4], ['bedeckt', 4], ['wind', 1], ['gewitter', .8]], bedeckt: [['wolkig', 4], ['niesel', 3], ['regen', 2], ['nebel', .7]],
  wind: [['heiter', 3], ['wolkig', 3], ['stark', 1]], dunst: [['nebel', 1], ['klar', 3], ['heiter', 3]], nebel: [['dunst', 4], ['bedeckt', 3]], niesel: [['bedeckt', 4], ['regen', 3]], regen: [['niesel', 3], ['stark', 2], ['bedeckt', 2], ['gewitter', 1]],
  stark: [['regen', 5], ['gewitter', 1.5]], gewitter: [['stark', 3], ['regen', 3], ['wolkig', 1]], schnee: [['bedeckt', 4], ['schneesturm', 1]], schneesturm: [['schnee', 5]]
}
const trocken = (x: Weather): Weather => x === 'niesel' || x === 'regen' || x === 'bedeckt' ? 'wolkig' : x === 'stark' || x === 'gewitter' ? 'wind' : x === 'nebel' ? 'dunst' : x
/** Nächste Lage: nur benachbarte Lagen, gewichtet nach Jahreszeit und Tageszeit. r in 0..1 */
export function nextWeather(cur: Weather, d: number, h: number, r: number): Weather {
  const s = seasonOf(d), cold = temperature(d, h, WEATHER.bedeckt) < 1.2, wet = (x: Weather) => x === 'niesel' || x === 'regen' || x === 'stark' || x === 'gewitter'
  const L = (NEXT[cur] ?? NEXT.wolkig).map(([n, k]): [Weather, number] => {
    if (n === 'gewitter') k *= s === 'sommer' ? (h > 13 && h < 22 ? 4 : 1) : s === 'winter' ? 0 : .5; if (n === 'nebel' || n === 'dunst') k *= (s === 'herbst' ? 2.4 : s === 'winter' ? 1.5 : .4) * (h < 10 || h > 20 ? 2 : .5); if (n === 'klar' || n === 'heiter') k *= s === 'sommer' ? 1.6 : s === 'winter' ? .8 : 1
    if (cold && wet(n)) n = n === 'stark' || n === 'gewitter' ? 'schneesturm' : 'schnee'; if (!cold && (n === 'schnee' || n === 'schneesturm')) n = 'regen'; if (WELT.klima.trocken) n = trocken(n); if (n === 'klar' || n === 'heiter') k *= WELT.klima.klar; return [n, n === cur ? 0 : k] })
  let q = r * L.reduce((a, b) => a + b[1], 0); for (const [n, k] of L) if ((q -= k) <= 0 && k > 0) return n; return L.find(x => x[1] > 0)?.[0] ?? 'wolkig'
}
/** Dauer einer Lage in Spielstunden */
export const spell = (k: Weather, r: number) => (k === 'gewitter' ? .8 : k === 'stark' || k === 'schneesturm' ? 1 : k === 'nebel' ? 1.8 : 2.2) * (.7 + r * 1.1)
/** Zustand am Boden: Nässe, Pfützen, Schneedecke. dt in Sekunden; ein Spieltag dauert rund 36 Minuten */
export interface Cover { wet: number; pud: number; snow: number }
export function weatherStep(c: Cover, k: WP, temp: number, sun: number, dt: number) {
  const dry = (.25 + sun * .9 + k.wind * .7) * Math.max(.25, Math.min(1.6, (temp + 6) / 18)) * (1 - Math.min(1, k.fog * 60)), r = k.rain, to = (a: number, b: number, t: number) => a + (b - a) * (1 - Math.exp(-dt / t))
  if (r > .05) { c.wet = to(c.wet, Math.min(1, .55 + r), 16 / (.3 + r)); c.pud = to(c.pud, Math.min(1, r * 1.05), 95 / (.25 + r)) } else { c.wet = Math.max(c.pud * .8, c.wet - dt * dry / 130); c.pud = Math.max(0, c.pud - dt * dry / 260) }
  if (k.snow > .05 && temp < 2) c.snow = Math.min(1, c.snow + dt * k.snow / 170); const melt = Math.max(0, temp - .8) * (.12 + sun * .4) + r * .9; if (melt > 0 && c.snow > 0) { const m = Math.min(c.snow, dt * melt / 230); c.snow -= m; c.wet = Math.min(1, c.wet + m * 6); c.pud = Math.min(.7, c.pud + m * 1.4) }
  c.snow = Math.max(c.snow, WELT.klima.schnee ?? 0); return c
}
/** Bodenzustand beim Laden: passt zu Jahreszeit und Lage */
export function coverAt(d: number, k: Weather): Cover { const W = WEATHER[k], deep = Math.max(0, Math.cos(2 * Math.PI * (d - 18) / 365) - .62) / .38; return { wet: W.rain > .1 ? 1 : W.snow ? .3 : 0, pud: W.rain, snow: WELT.klima.schnee !== undefined ? Math.max(WELT.klima.schnee, W.snow) : W.snow > .1 ? Math.max(.75, W.snow) : W.rain > .1 ? 0 : deep * .8 } }
