import { register, mitHalle, altbau, modern, type SiteDef } from './sites'
import { villa, AUSSEN } from './villen'
import { PD, PW, residenz } from './residenz'
import { HALLEN, prachthalle } from './hallen'
import { firmensitz } from './bueros'
/** Weitere Penthäuser und Firmensitze */
const ph = (id: string, name: string, k: string, h: number, adr: string): SiteDef => ({ id, place: id, name, kind: 'wohnung', w: PW, d: PD, h, lift: 99, build: residenz(k), adr })
export const HEIME: SiteDef[] = [
  ph('ph_ring', 'Residenz Opernring', 'ring', 3.7, '1010 Wien, bei der Staatsoper'), ph('ph_sky', 'Sky Residence Donau City', 'sky', 3.5, '1220 Wien, 130 m über der Donau'), ph('ph_loft', 'Loft am Donaukanal', 'loft', 3.4, '1020 Wien, Donaukanal'), ph('ph_garten', 'Dachgarten Hietzing', 'garten', 3.5, '1130 Wien, nahe Hietzinger Hauptstraße')
]
/** Residenzen in anderen Ländern */
const W = (id: string, name: string, w: number, d: number, h: number, lift: number, build: SiteDef['build'], adr: string): SiteDef => ({ id, place: id, name, kind: 'wohnung', w, d, h, lift, build, adr }), vi = (id: string, name: string, build: SiteDef['build'], adr: string): SiteDef => ({ id, place: id, name, kind: 'villa', w: 42, d: 40, h: 9, plot: true, build, adr })
export const AUSLAND: SiteDef[] = [
  ph('rv_sky', 'Sky Penthouse Monte-Carlo', 'meer', 3.6, 'Monaco, 80 m über dem Meer'), ph('rv_hafen', 'Penthouse Port Hercule', 'riviera', 3.7, 'Monaco, über dem Yachthafen'), W('rv_apart', 'Appartement Larvotto', 12.4, 15.2, 4, 2, altbau(true), 'Monaco, am Strand Larvotto'), ph('rv_nizza', 'Dachresidenz Promenade', 'ring', 3.7, 'Nizza, Promenade des Anglais'),
  vi('rv_villa', 'Villa Belle Rive', villa('glas', AUSSEN.rive), 'Saint-Jean-Cap-Ferrat'), vi('rv_villa2', 'Villa Aurore', villa('jugend', AUSSEN.aurore), 'Èze, hoch über dem Meer'),
  ph('en_pent', 'Penthouse Via Serlas', 'alpin', 3.4, 'St. Moritz Dorf, Blick auf den See'), W('en_apart', 'Seeappartement St. Moritz Bad', 12, 13.6, 2.9, 2, modern, 'St. Moritz Bad'), vi('en_chalet', 'Chalet Suvretta', villa('land', AUSSEN.chalet), 'St. Moritz, Suvretta'), vi('en_chalet2', 'Chalet Celerina', villa('land', AUSSEN.chalet2), 'Celerina, am Waldrand'),
  ph('db_sky', 'Sky Penthouse Downtown', 'oase', 3.7, 'Downtown Dubai, 150 m über dem Brunnensee'), ph('db_marina', 'Penthouse Marina', 'sky', 3.5, 'Dubai Marina, 130 m über dem Kanal'), W('db_apart', 'Appartement Beachfront', 12.4, 13.6, 2.9, 2, modern, 'Dubai Marina, zwei Minuten zum Strand'),
  vi('db_villa', 'Villa Palm Jumeirah', villa('glas', AUSSEN.palme), 'Palm Jumeirah'), vi('db_villa2', 'Residenz Jumeirah', villa('beton', AUSSEN.jumeirah), 'Jumeirah, nahe am Strand'), vi('db_wueste', 'Wüstenresidenz Al Ramal', villa('beton', AUSSEN.ramal), 'am Rand der Wüste'),
  ph('ld_pent', 'Penthouse Park Lane', 'ring', 3.7, 'London, Mayfair, am Hyde Park'), ph('ld_sky', 'Sky Residence Canary Wharf', 'sky', 3.5, 'London, Canary Wharf, 90 m über der Themse'), W('ld_apart', 'Appartement Mayfair', 12.4, 13.8, 3.5, 2, altbau(true), 'London, Mayfair'), vi('ld_villa', 'Hampton House', villa('jugend', AUSSEN.hampton), 'London, St. John’s Wood'),
  ph('ny_pent', 'Penthouse Central Park', 'oase', 3.7, 'New York, 57. Straße, 120 m über dem Park'), ph('ny_sky', 'Sky Residence Hudson Yards', 'sky', 3.6, 'New York, Hudson Yards'), ph('ny_loft', 'Loft Greene Street', 'loft', 3.6, 'New York, SoHo'), W('ny_apart', 'Appartement Upper East Side', 12.4, 13.6, 2.9, 2, modern, 'New York, Upper East Side'),
  ph('pa_pent', 'Penthouse Avenue Montclair', 'ring', 3.8, 'Paris, Goldenes Dreieck'), ph('pa_loft', 'Dachgarten Trocadéro', 'garten', 3.5, 'Paris, beim Trocadéro'), W('pa_apart', 'Appartement Le Marais', 12.4, 13.8, 3.5, 2, altbau(true), 'Paris, Le Marais'), vi('pa_villa', 'Hôtel Particulier Beaulac', villa('jugend', AUSSEN.beaulac), 'Paris, am Bois de Boulogne'),
  ph('zh_pent', 'Penthouse Seewart', 'riviera', 3.6, 'Zürich, am Bürkliplatz'), ph('zh_sky', 'Loft Zürich-West', 'loft', 3.5, 'Zürich-West'), W('zh_apart', 'Appartement Altstadt', 12.4, 13.8, 3.5, 2, altbau(false), 'Zürich, Altstadt'), vi('zh_villa', 'Villa Zürichberg', villa('glas', AUSSEN.zueriberg), 'Zürich, am Zürichberg'), vi('zh_villa2', 'Villa Goldküste', villa('beton', AUSSEN.goldkueste), 'am rechten Seeufer'),
  ph('kb_pent', 'Penthouse Vorderstadt', 'alpin', 3.4, 'Kitzbühel, Altstadt'), W('kb_apart', 'Appartement Streifblick', 12, 13.6, 2.9, 2, modern, 'Kitzbühel'), vi('kb_chalet', 'Chalet Hahnenkamm', villa('land', AUSSEN.hahnenkamm), 'Kitzbühel, unter dem Hahnenkamm'), vi('kb_chalet2', 'Landhaus Sonnberg', villa('land', AUSSEN.sonnberg), 'Kitzbühel, Hornseite'),
  ph('lc_pent', 'Penthouse Rüfiblick', 'alpin', 3.4, 'Lech, Ortsmitte'), W('lc_apart', 'Appartement Oberlech', 12, 13.6, 2.9, 2, modern, 'Oberlech, an der Piste'), vi('lc_chalet', 'Chalet Oberlech', villa('land', AUSSEN.oberlech), 'Oberlech'), vi('lc_chalet2', 'Walserhaus Zug', villa('land', AUSSEN.zug), 'Zug bei Lech'),
  ph('as_pent', 'Penthouse Durant', 'alpin', 3.5, 'Aspen, bei der Gondel'), W('as_apart', 'Appartement Downtown Aspen', 12, 13.6, 2.9, 2, modern, 'Aspen, Downtown'), vi('as_chalet', 'Residenz Red Mountain', villa('land', AUSSEN.redmountain), 'Aspen, Red Mountain'), vi('as_chalet2', 'Ranch Maroon Creek', villa('land', AUSSEN.maroon), 'Aspen, Maroon Creek')
]
export const SITZE: SiteDef[] = [
  { id: 'hq1', place: 'hq1', name: 'Firmenloft Neubau', kind: 'arbeit', w: 14, d: 13.6, h: 4, build: firmensitz('loft'), adr: '1070 Wien, Neubau' }, { id: 'hq2', place: 'hq2', name: 'Firmensitz am Ring', kind: 'arbeit', w: 15.4, d: 14.4, h: 4.2, build: firmensitz('ring'), adr: '1010 Wien, nahe Opernring' }, { id: 'hq3', place: 'hq3', name: 'Firmenzentrale Donau City', kind: 'arbeit', w: 17.4, d: 15.6, h: 4, build: firmensitz('turm'), adr: '1220 Wien, Donau City' }
]
for (const D of [...HEIME, ...AUSLAND, ...SITZE]) register(D)
for (const [id, H] of Object.entries(HALLEN)) mitHalle(id, prachthalle(id), H.name, H.w, H.d, H.h)
