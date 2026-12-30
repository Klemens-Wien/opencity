import { register, mitFoyer, type SiteDef } from './sites'
import { PD, PW, residenz } from './residenz'
import { firmensitz } from './bueros'
/** Weitere Penthäuser und Firmensitze */
const ph = (id: string, name: string, k: string, h: number, adr: string): SiteDef => ({ id, place: id, name, kind: 'wohnung', w: PW, d: PD, h, lift: 99, build: residenz(k), adr })
export const HEIME: SiteDef[] = [
  ph('ph_ring', 'Residenz Opernring', 'ring', 3.7, '1010 Wien, bei der Staatsoper'), ph('ph_sky', 'Sky Residence Donau City', 'sky', 3.5, '1220 Wien, 130 m über der Donau'), ph('ph_loft', 'Loft am Donaukanal', 'loft', 3.4, '1020 Wien, Donaukanal'), ph('ph_garten', 'Dachgarten Hietzing', 'garten', 3.5, '1130 Wien, nahe Hietzinger Hauptstraße')
]
export const SITZE: SiteDef[] = [
  { id: 'hq1', place: 'hq1', name: 'Firmenloft Neubau', kind: 'arbeit', w: 14, d: 13.6, h: 4, build: firmensitz('loft'), adr: '1070 Wien, Neubau' }, { id: 'hq2', place: 'hq2', name: 'Firmensitz am Ring', kind: 'arbeit', w: 15.4, d: 14.4, h: 4.2, build: firmensitz('ring'), adr: '1010 Wien, nahe Opernring' }, { id: 'hq3', place: 'hq3', name: 'Firmenzentrale Donau City', kind: 'arbeit', w: 17.4, d: 15.6, h: 4, build: firmensitz('turm'), adr: '1220 Wien, Donau City' }
]
for (const D of [...HEIME, ...SITZE]) register(D)
mitFoyer('ph_ring', 'palais', 'Palais am Opernring', 11, 13, 4.8); mitFoyer('ph_sky', 'modern', 'Donau City Residences', 12, 13, 4.2); mitFoyer('ph_loft', 'modern', 'Kanalspeicher', 10.4, 12, 3.8); mitFoyer('ph_garten', 'palais', 'Residenz Hietzing', 10.4, 12.5, 4.4)
