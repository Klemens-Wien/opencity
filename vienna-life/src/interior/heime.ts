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
  vi('db_villa', 'Villa Palm Jumeirah', villa('glas', AUSSEN.palme), 'Palm Jumeirah'), vi('db_villa2', 'Residenz Jumeirah', villa('beton', AUSSEN.jumeirah), 'Jumeirah, nahe am Strand'), vi('db_wueste', 'Wüstenresidenz Al Ramal', villa('beton', AUSSEN.ramal), 'am Rand der Wüste')
]
export const SITZE: SiteDef[] = [
  { id: 'hq1', place: 'hq1', name: 'Firmenloft Neubau', kind: 'arbeit', w: 14, d: 13.6, h: 4, build: firmensitz('loft'), adr: '1070 Wien, Neubau' }, { id: 'hq2', place: 'hq2', name: 'Firmensitz am Ring', kind: 'arbeit', w: 15.4, d: 14.4, h: 4.2, build: firmensitz('ring'), adr: '1010 Wien, nahe Opernring' }, { id: 'hq3', place: 'hq3', name: 'Firmenzentrale Donau City', kind: 'arbeit', w: 17.4, d: 15.6, h: 4, build: firmensitz('turm'), adr: '1220 Wien, Donau City' }
]
for (const D of [...HEIME, ...AUSLAND, ...SITZE]) register(D)
for (const [id, H] of Object.entries(HALLEN)) mitHalle(id, prachthalle(id), H.name, H.w, H.d, H.h)
