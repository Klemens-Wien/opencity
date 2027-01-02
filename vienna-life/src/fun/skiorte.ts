import { WELT } from '../reise/ziel'
import type { Rennen } from './skifahrt'
/** Rennen, Hütten und Snowparks der Skiorte außerhalb von St. Moritz. Pisten und Lifte stammen aus den Kartendaten, Hütten sind erfunden. */
export interface HuetteDef { id: string; n: string; x: number; z: number; text: string }
export interface ParkOrt { n: string; text: string; piste: string; s0: number }
export interface Skiort { titel: string; saison: string; rennen: Rennen[]; huetten: HuetteDef[]; parks: [ParkOrt, ParkOrt, ParkOrt]; bewerbe: [string, string, string] }
const R = (id: string, n: string, text: string, piste: string, art: Rennen['art'], len: number, abst: number, aus: number, gold: number, preis: number, von = 20): Rennen => ({ id, n, text, piste, art, von, len, abst, aus, gold, preis })
const ORTE: Record<string, Skiort> = {
  kitz: {
    titel: 'Ski Kitzbühel', saison: 'Saisonkarte Kitzbühel',
    rennen: [R('k_slalom', 'Slalom am Ganslernhang', 'Wellen, Kippen und wenig Platz. Hier zählt jeder Schwung.', 'Ganslernhang', 'Slalom', 460, 15, 2.6, 46, 22000), R('k_riesen', 'Riesenslalom Direttissima', 'Steil und direkt, wie der Name sagt.', 'Direttissima', 'Riesenslalom', 660, 27, 4.4, 47, 28000), R('k_superg', 'Super-G Kaser-Nord', 'Weite Tore am Schattenhang, der Fluss entscheidet.', 'Kaser-Nord', 'Super-G', 1300, 52, 5.5, 63, 42000), R('k_abfahrt', 'Abfahrt auf der Streif', 'Mausefalle, Steilhang, Hausbergkante, Zielschuss: die ganze Streif von oben bis unten.', 'Streif', 'Abfahrt', 3200, 95, 5, 134, 120000)],
    huetten: [{ id: 'starthaus', n: 'Hahnenkammstube', x: -1491, z: 2218, text: 'Sonnenterrasse neben der Bergstation, ein paar Schritte vom Start der Streif' }, { id: 'ehren', n: 'Ehrenbachalm', x: -2452, z: 3152, text: 'Kaspressknödel mit Blick auf die Hohen Tauern' }, { id: 'horn', n: 'Hornalm', x: 2804, z: -2272, text: 'Sonnenseite am Kitzbüheler Horn' }, { id: 'pengel', n: 'Pengelsteinhütte', x: -4643, z: 5710, text: 'Musik und Liegestühle auf halbem Weg zum Pass Thurn' }],
    parks: [{ n: 'Flockenpark Horn', text: 'Niedrige Boxen und kleine Kicker auf der breiten Übungswiese. Zum Üben von 180ern und Grabs.', piste: 'Übungswiese', s0: 100 }, { n: 'Kaiserpark', text: 'Der Slopestyle-Kurs: Rails, Rainbow und Tube, danach drei Kicker in Serie und ein Rail zum Schluss.', piste: '5a Harschbichlabfahrt', s0: 350 }, { n: 'Big-Air-Schanze Kaser', text: 'Steiler Anlauf, hohe Schanze, langer Flug. Hier gehen Doppelsaltos und 720er.', piste: 'Kaser', s0: 2100 }],
    bewerbe: ['Slopestyle Kaiserpark', 'Big Air Kaser', 'Best Trick Kitzbühel']
  },
  lech: {
    titel: 'Ski Arlberg', saison: 'Saisonkarte Arlberg',
    rennen: [R('a_slalom', 'Slalom Hexenboden', 'Enge Tore im steilen Nordhang.', 'Hexenboden Nord', 'Slalom', 460, 15, 2.6, 46, 20000, 300), R('a_riesen', 'Riesenslalom Seekopf', 'Lange Bögen im steilsten Gelände von Zürs.', 'Skiroute - Seekopf Run', 'Riesenslalom', 660, 27, 4.4, 47, 26000), R('a_superg', 'Super-G Madloch', 'Hohes Tempo auf dem Weg von Zürs nach Lech.', 'Madloch-Lech', 'Super-G', 1200, 52, 5.5, 60, 38000), R('a_abfahrt', 'Abfahrt Langer Zug', 'Eine der steilsten präparierten Pisten der Welt, danach geht es lange hinaus ins Tal.', 'Langer Zug', 'Abfahrt', 2600, 95, 5, 112, 60000)],
    huetten: [{ id: 'schlegel', n: 'Schlegelstube', x: -1152, z: -882, text: 'Über Oberlech, mit Blick aufs Omeshorn' }, { id: 'krieger', n: 'Kriegerhornalm', x: -2192, z: -629, text: 'Holzofen und Felle am Gipfelgrat' }, { id: 'ruefi', n: 'Rüfistube', x: 1874, z: 688, text: 'Auf 2 330 Metern, hier beginnt der Weiße Ring' }, { id: 'tritt', n: 'Trittalm', x: 2814, z: 4041, text: 'Hoch über Zürs' }],
    parks: [{ n: 'Flockenpark Abendweide', text: 'Niedrige Boxen und kleine Kicker auf der sanften Abendweide. Zum Üben von 180ern und Grabs.', piste: 'Abendweide', s0: 200 }, { n: 'Arlbergpark', text: 'Der Slopestyle-Kurs: Rails, Rainbow und Tube, danach drei Kicker in Serie und ein Rail zum Schluss.', piste: 'Valfagehr', s0: 150 }, { n: 'Big-Air-Schanze Steinmähder', text: 'Steiler Anlauf, hohe Schanze, langer Flug. Hier gehen Doppelsaltos und 720er.', piste: 'Steinmähder', s0: 100 }],
    bewerbe: ['Slopestyle Arlberg', 'Big Air Steinmähder', 'Best Trick Lech']
  },
  aspen: {
    titel: 'Ski Aspen', saison: 'Saisonkarte Aspen Snowmass',
    rennen: [R('s_slalom', 'Slalom Golden Horn', 'Griffiger Schnee, enge Tore und ein steiler Schluss.', 'Golden Horn', 'Slalom', 460, 15, 2.6, 46, 24000), R('s_riesen', 'Riesenslalom Copper Bowl', 'Lange Bögen durch die Mulde von Aspen Mountain.', 'Copper Bowl', 'Riesenslalom', 660, 27, 4.4, 47, 30000), R('s_superg', 'Super-G Spar Gulch', 'Durch die Schlucht hinunter, immer am Limit.', 'Spar Gulch', 'Super-G', 1200, 52, 5.5, 60, 45000), R('s_abfahrt', 'Abfahrt Ruthie’s Run', 'Die klassische Rennstrecke auf Aspen Mountain.', 'Ruthie\'s Run', 'Abfahrt', 1620, 90, 5, 70, 80000)],
    huetten: [{ id: 'gipfel', n: 'Summit House', x: 27, z: 4344, text: 'Auf 3 417 Metern an der Bergstation der Gondel' }, { id: 'cloud', n: 'Ninth Cloud Cabin', x: -4333, z: 4465, text: 'Fondue und Musik über Aspen Highlands' }, { id: 'ajax', n: 'Silver Camp Grill', x: -28, z: 4267, text: 'Chili am offenen Feuer' }, { id: 'elk', n: 'Elk Meadow Lodge', x: -10020, z: 394, text: 'Große Terrasse in Snowmass' }],
    parks: [{ n: 'Flockenpark Max', text: 'Niedrige Boxen und kleine Kicker zum Üben von 180ern und Grabs.', piste: 'Max Park', s0: 550 }, { n: 'Rocky Park', text: 'Der Slopestyle-Kurs: Rails, Rainbow und Tube, danach drei Kicker in Serie und ein Rail zum Schluss.', piste: 'Big Face Hallow', s0: 500 }, { n: 'Big-Air-Schanze Grinder', text: 'Steiler Anlauf, hohe Schanze, langer Flug. Hier gehen Doppelsaltos und 720er.', piste: 'Grinder', s0: 100 }],
    bewerbe: ['Slopestyle Rockies', 'Big Air Grinder', 'Best Trick Aspen']
  }
}
export const SKIORT: Skiort | null = ORTE[WELT.id] ?? null
