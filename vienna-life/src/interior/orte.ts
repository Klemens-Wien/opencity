import { DAHEIM } from '../reise/ziel'
import { PLACES, register, siteDef, type SiteDef, type Place } from './sites'
import { ZUSATZ } from './laeden'
import { ladenprunk, salonprunk } from './prunk'
import { aussicht, festsaal, flugsteig, kanzel, kirche, museum, saal, terminal, turmstube } from './oeff'
import { gacenter, jetsalon, kabine } from './jets'
/** Besondere begehbare Orte: Wahrzeichen von innen, Flughafen, Aussichtstürme. Räume sind frei gestaltet und keine Pläne der echten Gebäude. */
const O = (id: string, name: string, w: number, d: number, h: number, build: SiteDef['build'], adr: string, o: Partial<SiteDef> = {}): SiteDef => ({ id, place: id, name, kind: 'laden', w, d, h, build, adr, ...o })
const P = (id: string, x: number, z: number, nx: number, nz: number, y = 0): void => { const n = DAHEIM || id === 'kabine' ? 0 : 1e6; PLACES[id] ??= { x: x + n, z: z + n, nx, nz, w: 10, H: 10, y, car: null } as Place }
/** Orte, deren Höhe erst mit dem Geländemodell feststeht */
export const AUTO = ['dt', 'dt_deck', 'tower_top', 'steph_turm', 'autodrom', 'geisterbahn', 'windkanal', 'planetarium', 'irrgarten', 'kaserne', 'feuerwache', 'ausruester', 'boerse', 'gruenderhaus']
P('kaserne', -384.13, -968.99, .57, .82); P('feuerwache', -411.85, -267.73, .64, -.77); P('ausruester', -1412.65, 316.99, .08, 1); P('boerse', -464.78, -705.03, -.825, .564); P('gruenderhaus', -492.36, -689.42, .824, -.566); P('dt', 2784.91, -3523.2, 0, 1); P('dt_deck', 2784.91, -3529.84 + 6.5, 0, 1); P('tower_top', 14035.1, 9562, 0, 1); P('steph_turm', 41.05, 30.7, 0, 1); P('autodrom', 1789.884, -958.917, .465, -.886); P('geisterbahn', 2143.392, -809.347, .779, -.627); P('windkanal', 2076.105, -860.082, -.23, -.973); P('planetarium', 1646.063, -861.111, -.825, -.565); P('irrgarten', 2113.814, -739.825, .555, -.832)
export const ORTE: SiteDef[] = [
  O('lm_steph', 'Stephansdom', 25, 60, 20, kirche({ got: true, turm: 'steph_turm', seed: 3 }), '1010 Wien, Stephansplatz'), O('steph_turm', 'Türmerstube im Südturm', 8.2, 8.2, 4.4, turmstube, 'rund 70 m über dem Stephansplatz', { tor: 'lm_steph', dy: 67.8, pad: 2.6 }), O('lm_votiv', 'Votivkirche', 22, 46, 17, kirche({ got: true, seed: 8 }), '1090 Wien, Rooseveltplatz'), O('lm_karl', 'Karlskirche', 20, 34, 17, kirche({ dom: true, seed: 5 }), '1040 Wien, Karlsplatz'), O('lm_peter', 'Peterskirche', 15.6, 25, 14, kirche({ dom: true, seed: 11, col: 0xe8d8b8 }), '1010 Wien, Petersplatz'),
  O('lm_rathaus', 'Wiener Rathaus, Festsaal', 22, 46, 13, festsaal(['Das Rathaus wurde 1883 fertig. Auf dem Turm steht der Rathausmann.', 'Im Festsaal wird im Winter getanzt.']), '1010 Wien, Rathausplatz'), O('lm_parlament', 'Parlament, Sitzungssaal', 26, 25, 10, saal({ show: 'Sitzung verfolgen', plenar: true }), '1010 Wien, Ring'), O('lm_oper', 'Wiener Staatsoper', 26, 38, 15, saal({ show: 'Opernabend ansehen', price: 75 }), '1010 Wien, Opernring'), O('lm_burg', 'Burgtheater', 23, 34, 12.4, saal({ show: 'Theaterabend ansehen', price: 42 }), '1010 Wien, Universitätsring'),
  O('lm_schoenbrunn', 'Schloss Schönbrunn, Prunkräume', 18, 28, 7.6, museum({ art: 'schloss', wall: 0xf0e8d4, texts: ['Das Schloss war die Sommerresidenz der Habsburger.', 'Seit 1996 gehören Schloss und Park zum Welterbe der UNESCO.', 'Im Park liegt der älteste noch bestehende Zoo der Welt.'] }), '1130 Wien'), O('lm_hofburg', 'Hofburg, Prunkbibliothek', 18, 36, 11, museum({ art: 'buch', wall: 0xe8dcc4, texts: ['Der Prunksaal wurde im 18. Jahrhundert unter Karl VI. gebaut.', 'Die Bibliothek war für alle gedacht, nicht nur für den Hof.'] }), '1010 Wien, Heldenplatz'), O('lm_belvo', 'Oberes Belvedere', 22, 24, 8, museum({ art: 'bild', wall: 0x7c2a2e, texts: ['Prinz Eugen ließ das Schloss als Sommersitz bauen.', 'Im Oberen Belvedere wurde 1955 der Staatsvertrag unterzeichnet.', 'Alle Gemälde in diesem Raum sind eigens für das Spiel erzeugt.'] }), '1030 Wien'), O('lm_belvu', 'Unteres Belvedere', 16, 19, 5.4, museum({ art: 'schloss', wall: 0xd8c8a0 }), '1030 Wien, Rennweg'),
  O('lm_khm', 'Kunsthistorisches Museum', 27, 27, 9, museum({ art: 'bild', wall: 0x2f5a4a, texts: ['Das Museum wurde 1891 eröffnet.', 'Alle Gemälde in diesem Raum sind eigens für das Spiel erzeugt.'] }), '1010 Wien, Maria-Theresien-Platz'), O('lm_nhm', 'Naturhistorisches Museum', 28, 24, 10, museum({ art: 'natur', wall: 0xe0d4b8, texts: ['Das Museum wurde 1889 eröffnet.', 'Zur Sammlung gehört die Venus von Willendorf, rund 29 500 Jahre alt.', 'Die Meteoritensammlung zählt zu den größten der Welt.'] }), '1010 Wien, Maria-Theresien-Platz'), O('lm_secession', 'Secession', 17, 18, 6.6, museum({ art: 'modern', wall: 0xf4f3ee, texts: ['Das Haus mit der goldenen Lorbeerkuppel steht seit 1898.', 'Über dem Eingang: Der Zeit ihre Kunst. Der Kunst ihre Freiheit.'] }), '1010 Wien, Friedrichstraße'),
  O('dt_deck', 'Donauturm, Drehcafé', 13, 13, 3.4, aussicht('Kaffee und Torte'), 'gut 150 m über dem Donaupark', { tor: 'dt', dy: 153.2, pad: 4.6 }),
  O('terminal', 'Flughafen Wien, Terminal 3', 52, 40, 8.6, terminal, 'Schwechat, Abflughalle'), O('flugsteig', 'Pier Nord, Flugsteig G', 40, 19, 5.4, flugsteig, 'Schwechat, Wartebereich', { dy: 4 }), O('gacenter', 'Privatflugzentrum', 14, 11, 4, gacenter, 'Flughafen Wien, General Aviation'), O('hangar', 'Jetsalon Wien', 54, 40, 13, jetsalon, 'Flughafen Wien, Großhangar 1'), O('kabine', 'Privatjet, Kabine', 18, 3.1, 2.24, kabine, 'An Bord', { lift: 99, dy: -.3 }), O('tower_top', 'Kontrollturm, Kanzel', 14, 14, 3.8, kanzel, 'gut 100 m über dem Vorfeld', { tor: 'tower', dy: 104.3, pad: 3.6 }),
  O('kaserne', 'Kaserne Rossau', 22, 19, 4, kaserne, '1090 Wien, Bundesheer'), O('feuerwache', 'Feuerwache Am Hof', 20, 13, 5, feuerwache, '1010 Wien, Am Hof'), O('ausruester', 'Ausrüster Falkner', 9, 8, 3.3, ausruester, '1150 Wien'),
  O('boerse', 'Börsensaal am Schottenring', 26, 30, 9, boersensaal, '1010 Wien, Schottenring'), O('gruenderhaus', 'Gründerhaus', 16, 14, 3.6, firmensitz('gruender'), '1010 Wien, Schottenring'),
  O('casino', 'Spielhalle im Prater', 16, 14, 4.2, (s, D) => halle(s, D), '1020 Wien, Prater'),
  O('autodrom', 'Autodrom', 22, 18, 5, autodrom, '1020 Wien, Prater'), O('geisterbahn', 'Geisterbahn', 20, 16, 3.6, geisterbahn, '1020 Wien, Prater'), O('windkanal', 'Windkanal', 14, 14, 11, windkanal, '1020 Wien, Prater'), O('planetarium', 'Planetarium', 17, 17, 9.6, planetarium, '1020 Wien, Oswald-Thomas-Platz'), O('irrgarten', 'Spiegelirrgarten', 15.4, 15.4, 2.8, irrgarten, '1020 Wien, Prater')
]
import { ausruester, feuerwache, kaserne } from './einsatzorte'
import { boersensaal } from './wirtschaft'
import { firmensitz } from './bueros'
import { spielhalle as halle } from './spielhalle'
import { autodrom, geisterbahn, irrgarten, planetarium, windkanal } from './prater'
for (const D of ORTE) register(D)
/** Türen, die nicht am Raum selbst liegen */
export const DOORS: [string, string][] = [['dt', 'dt_deck'], ['tower', 'tower_top'], ['flugsteig', 'flugsteig']]
import { LUXUS } from './luxus'
import { FREI } from './frei'
for (const D of [...LUXUS, ...FREI]) register(D)
import './heime'
import { benenne } from '../reise/namen'
import { SITES } from './sites'
// ---------- Edle Ausstattung: Autohäuser, Läden, Banken ----------
ZUSATZ.bau = art => ladenprunk(art === 'mode' ? { m: 'lack', sekt: undefined } : art === 'galerie' ? { m: 'lack', boden: false } : typeof art === 'number' || art === 'super' ? { m: 'lack', boden: false } : { m: 'creme', boden: false })
const dazu = (id: string, f: SiteDef['build']) => { const D = siteDef(id), b = D.build; D.build = (s, d) => { b(s, d); f(s, d) } }
for (const k of ['nero', 'rosso', 'palais', 'premium']) dazu('s_' + k, salonprunk(k)); for (const k of ['bank', 'bank2', 'bank3', 'makler', 'hotel']) dazu(k, ladenprunk({ m: 'creme', boden: k.startsWith('bank') }))
// In anderen Ländern tragen die allgemeinen Orte ortsübliche Namen
for (const D of SITES) benenne(D)
import { ausstatten } from './fern'
ausstatten()
