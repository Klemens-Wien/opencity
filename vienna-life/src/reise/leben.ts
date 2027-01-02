import { WELT, type WeltId } from './ziel'
import { LEBEN2 } from './leben2'
import type { Treff } from '../game/liebe'
import type { Sehens, Tour } from '../game/ausfahrt'
/** Verabredungen, Sehenswürdigkeiten und Chauffeurrunden außerhalb Wiens */
const O = (id: string, n: string, [x, z, vx, vz]: [number, number, number, number], h: number, nah: string, ort: string, mehr: string, paar: [string, string]): Sehens => ({ id, n, x, z, h, vx, vz, nah, ort, mehr, paar })
/** Mitte des Wüstencamps in Dubai */
export const WUESTE: [number, number] = [8500, 14650]
export interface Leben { treffs: Treff[]; sehens: Sehens[]; touren: Tour[] }
const LEBEN: Partial<Record<WeltId, Leben>> = {
  riviera: {
    treffs: [
      { id: 'cafe', name: 'Café du Jardin', x: 0, z: 0, preis: 48, th: ['essen', 'buch'], text: 'Tartelette und Leute schauen am Casinoplatz.', was: 'Ihr zählt die Sportwagen, bis der Kaffee kalt ist.', von: 7, bis: 23, aktiv: 'essen' },
      { id: 'casinoplatz', name: 'Gärten am Casinoplatz', x: 121, z: -20, preis: 0, th: ['natur', 'kunst', 'reisen'], text: 'Spaziergang zwischen Palmen und Springbrunnen.', was: 'Ein Wagen nach dem anderen rollt vor, ihr vergebt Noten.', von: 6, bis: 24, aktiv: 'foto' },
      { id: 'hafenbummel', name: 'Hafenbummel Port Hercule', x: -420, z: 330, preis: 0, th: ['technik', 'reisen', 'natur'], text: 'Am Kai entlang und Yachtnamen raten.', was: 'Ihr denkt euch den Namen für euer eigenes Boot aus.', von: 7, bis: 24, aktiv: 'spiel' },
      { id: 'larvotto', name: 'Strand Larvotto', x: 585, z: -800, preis: 0, th: ['sport', 'natur', 'tiere'], text: 'Füße ins Wasser und Steine hüpfen lassen.', was: 'Am Ende sind beide nass, und keiner will es gewesen sein.', von: 7, bis: 22, aktiv: 'spiel' },
      { id: 'restaurant', name: 'Brasserie du Port', x: 0, z: 0, preis: 140, th: ['essen', 'musik'], text: 'Fisch vom Markt und Kerzen auf dem Tisch.', was: 'Der Kellner empfiehlt etwas, das keiner von euch aussprechen kann.', von: 11, bis: 23, aktiv: 'essen', fein: true },
      { id: 'casino', name: 'Galaabend im Salle Étoile', x: 0, z: 0, preis: 320, th: ['musik', 'tanz', 'kunst'], text: 'Konzert und Lichter im großen Saal.', was: 'Nach dem letzten Lied klatscht ihr, bis die Hände brennen.', von: 17, bis: 24, aktiv: 'schau', fein: true }
    ],
    sehens: [
      O('mcasino', 'Casinoplatz', [237, -88, 128, -28], 30, 'Gleich sind wir am Casinoplatz.', 'Der Casinoplatz. Das Haus wurde 1863 eröffnet, der Saal der Oper kam 1879 dazu.', 'Den Einheimischen selbst ist das Spielen verboten. Dafür zahlen sie keine Einkommensteuer.', ['Hier parkt das Geld am Gehsteig.', 'Komm, wir tun so, als gehörte uns der Brunnen.']),
      O('mhafen', 'Port Hercule', [-250, 330, -400, 300], 20, 'Vor uns liegt der Hafen.', 'Port Hercule. Im Frühling wird der Kai zur Rennstrecke, dann steht hier kein Stuhl mehr frei.', 'Der schwimmende Damm vor dem Hafen ist 352 Meter lang und wurde in einem Stück hergeschleppt.', ['Welches davon wäre unseres?', 'Ich nehme das kleine dort, das hat Charakter.']),
      O('mpalast', 'Fürstenpalast', [-600, 815, -540, 800], 35, 'Der Felsen da oben trägt den Palast.', 'Der Fürstenpalast, im Jahr 1215 als Festung begonnen. Die Familie Grimaldi regiert seit 1297.', 'Die Wachablöse ist jeden Tag fünf Minuten vor zwölf.', ['Ob sie jemanden zum Blumengießen suchen?', 'Der Blick ist fast so schön wie du.']),
      O('mozean', 'Ozeanographisches Museum', [-107, 830, -130, 770], 60, 'Jetzt kommt das Museum über den Klippen.', 'Das Ozeanographische Museum von 1910. Die Fassade wächst 85 Meter aus dem Meer.', 'Der Meeresforscher Jacques Cousteau hat es über dreißig Jahre lang geleitet.', ['Ich möchte den Haien winken.', 'Von hier oben sieht man bis Italien!']),
      O('mlarvotto', 'Larvotto', [640, -780, 560, -800], 20, 'Hier beginnt der Strand.', 'Larvotto, der Stadtstrand. Davor liegt ein Meeresschutzgebiet.', 'Der Sand wurde mit dem Schiff gebracht, von Natur aus ist die Küste steinig.', ['Schuhe aus, sofort.', 'Morgen früh kommen wir schwimmen, ja?'])
    ],
    touren: [{ id: 'mrunde', name: 'Große Runde durch Monaco', text: 'Fünf Stationen vom Strand bis zum Palast, mit Aussteigen', S: ['mlarvotto', 'mcasino', 'mhafen', 'mozean', 'mpalast'] }, { id: 'mlicht', name: 'Lichterfahrt an der Küste', text: 'Ihr bleibt sitzen, der Chauffeur erzählt', S: ['mcasino', 'mhafen', 'mlarvotto'], durch: true }]
  },
  engadin: {
    treffs: [
      { id: 'cafe', name: 'Konditorei Engiadina', x: 0, z: 0, preis: 38, th: ['essen', 'buch'], text: 'Nusstorte und heiße Schokolade.', was: 'Draußen schneit es, drinnen beschlagen die Scheiben.', von: 7, bis: 22, aktiv: 'essen' },
      { id: 'seeweg', name: 'Spaziergang am gefrorenen See', x: 380, z: 260, preis: 0, th: ['natur', 'tiere', 'buch'], text: 'Knirschender Schnee und Berge rundum.', was: 'Ihr folgt einer Hasenspur, die plötzlich einfach aufhört.', von: 7, bis: 21, aktiv: 'foto' },
      { id: 'kulmeis', name: 'Eisplatz am Kulm', x: 301, z: -308, preis: 28, th: ['sport', 'tanz', 'musik'], text: 'Hand in Hand über das Eis.', was: 'Ihr fahrt eine Runde, ohne hinzufallen. Fast.', von: 10, bis: 22, aktiv: 'takt' },
      { id: 'schiefer', name: 'Aussicht über Suvretta', x: -1400, z: 1330, preis: 0, th: ['natur', 'reisen', 'kunst'], text: 'Den Sonnenuntergang hinter den Gipfeln abwarten.', was: 'Erst werden die Berge rosa, dann eure Nasen.', von: 9, bis: 20, aktiv: 'schau' },
      { id: 'corviglia', name: 'Sonnenterrasse Corviglia', x: -1575, z: -1080, preis: 62, th: ['sport', 'essen', 'natur'], text: 'Mit der Bahn hinauf und Germknödel in der Sonne.', was: 'Ihr zählt die Stürze am Übungshang und vergebt Haltungsnoten.', von: 9, bis: 17, aktiv: 'foto' },
      { id: 'restaurant', name: 'Stüvetta', x: 0, z: 0, preis: 130, th: ['essen', 'technik'], text: 'Fondue für zwei in der Arvenstube.', was: 'Wer das Brot verliert, muss ein Geheimnis erzählen.', von: 11, bis: 23, aktiv: 'essen', fein: true }
    ],
    sehens: [
      O('ekulm', 'Kulm und Eisplatz', [301, -308, 270, -270], 16, 'Wir fahren hinauf zum Eisplatz am Kulm.', 'Hier hat der Wintersport in den Alpen angefangen. 1864 wettete ein Hotelier, dass es den Gästen im Winter gefällt.', 'Er hat gewonnen. Die Gäste blieben von Weihnachten bis Ostern.', ['So eine Wette verliere ich auch gern.', 'Leihst du mir deine Handschuhe?']),
      O('esee', 'St. Moritzersee', [620, 420, 380, 250], 30, 'Da unten liegt der See.', 'Der St. Moritzersee. Im Februar ist das Eis so dick, dass Pferderennen darauf laufen.', 'Bevor der erste Mensch darauf darf, wird das Eis an hundert Stellen angebohrt und gemessen.', ['Geh du zuerst.', 'Hörst du, wie still es ist?']),
      O('ebad', 'St. Moritz Bad', [-560, 1500, -500, 1440], 20, 'Jetzt sind wir gleich in St. Moritz Bad.', 'Die Quelle hier ist seit mindestens 3 400 Jahren gefasst. Man hat bronzezeitliche Holzrohre gefunden.', 'Das Wasser schmeckt nach Eisen. Paracelsus hat es trotzdem gelobt.', ['Ein warmes Bad klingt jetzt sehr gut.', 'Probier du. Ich schaue zu.']),
      O('ebob', 'Olympia-Bobbahn', [609, -432, 560, -400], 14, 'Oberhalb beginnt die Bobbahn.', 'Die Olympia-Bobbahn von 1904. Sie wird jeden Winter neu aus Schnee und Seewasser gebaut.', 'Im Frühling schmilzt sie und rinnt zurück in den See.', ['Nur, wenn ich hinten sitzen darf.', 'Wer bremst, verliert.'])
    ],
    touren: [{ id: 'erunde', name: 'Runde durch das Hochtal', text: 'Vier Stationen vom Kulm bis ins Bad, mit Aussteigen', S: ['ebob', 'ekulm', 'esee', 'ebad'] }, { id: 'elicht', name: 'Abendfahrt durch den Schnee', text: 'Ihr bleibt sitzen, der Chauffeur erzählt', S: ['ekulm', 'esee', 'ebad'], durch: true }]
  },
  dubai: {
    treffs: [
      { id: 'cafe', name: 'Café Jasmin', x: 0, z: 0, preis: 44, th: ['essen', 'buch'], text: 'Arabischer Kaffee, Datteln und der Blick auf den Boulevard.', was: 'Der Kellner gießt aus einem Meter Höhe ein und trifft trotzdem.', von: 7, bis: 23.5, aktiv: 'essen' },
      { id: 'brunnen', name: 'Brunnenschau am Burj-See', x: 104, z: 300, preis: 0, th: ['musik', 'kunst', 'tanz'], text: 'Ab 18 Uhr tanzt jede halbe Stunde das Wasser.', was: 'Die höchste Fontäne schießt hoch, und ihr bekommt beide ein paar Tropfen ab.', von: 8, bis: 24, aktiv: 'foto' },
      { id: 'jbr', name: 'Strand an der Marina', x: -13700, z: 12990, preis: 0, th: ['sport', 'natur', 'tiere'], text: 'Barfuß durch warmen Sand, hinter euch die Türme.', was: 'Ihr lauft um die Wette bis zum Wasser. Das Ergebnis ist umstritten.', von: 6, bis: 24, aktiv: 'foto' },
      { id: 'souk', name: 'Gewürzsouk in Deira', x: 4616, z: -7432, preis: 18, th: ['essen', 'reisen', 'kunst'], text: 'Safran, Weihrauch und Verhandeln bis zum Tee.', was: 'Ihr bekommt den halben Preis und fühlt euch wie Weltmeister.', von: 9, bis: 22, aktiv: 'foto' },
      { id: 'wueste', name: 'Sonnenuntergang im Wüstencamp', x: WUESTE[0] + 8, z: WUESTE[1] + 15, preis: 90, th: ['natur', 'reisen', 'tiere'], text: 'Kamele, Feuer und Sterne weit draußen in den Dünen.', was: 'Der Sand leuchtet orange, dann kommt ein Stern nach dem anderen.', von: 15, bis: 23.5, aktiv: 'foto' },
      { id: 'restaurant', name: 'Mezze am See', x: 0, z: 0, preis: 180, th: ['essen', 'musik', 'technik'], text: 'Viele kleine Teller und die Fontänen vor dem Fenster.', was: 'Ihr bestellt von allem etwas und teilt das letzte Falafel.', von: 11, bis: 24, aktiv: 'essen', fein: true }
    ],
    sehens: [
      O('dburj', 'Burj Khalifa', [-24, 80, -24, -2], 400, 'Gleich stehen wir vor dem höchsten Haus der Welt.', 'Der Burj Khalifa: 828 Meter, 163 Stockwerke, seit 2010 das höchste Gebäude der Welt.', 'Die Fassade hat über 24 000 Fensterscheiben. Einmal putzen dauert rund drei Monate.', ['Mir tut schon der Nacken weh vom Hinaufschauen.', 'Stell dir vor, der Lift ist kaputt.']),
      O('dmuseum', 'Museum der Zukunft', [840, -2500, 741, -2431], 50, 'Rechts kommt ein Ring aus Edelstahl.', 'Das Museum der Zukunft von 2022. Die Schrift auf der Haut ist zugleich das Fenster.', 'Im Inneren gibt es keine einzige Säule. Der Ring trägt sich selbst.', ['Sieht aus, als wäre es gerade erst gelandet.', 'Was da wohl draufsteht?']),
      O('dframe', 'Dubai Frame', [2700, -4330, 2613, -4247], 90, 'Da vorne steht ein Bilderrahmen für eine ganze Stadt.', 'Der Dubai Frame, 150 Meter hoch. Auf der einen Seite das alte Dubai, auf der anderen das neue.', 'Oben geht man über Glas. Darunter kommen 150 Meter lang nur Luft und Park.', ['Wir wären ein schönes Bild darin.', 'Über das Glas gehst du zuerst.']),
      O('darab', 'Burj Al Arab', [-8860, 6330, -8980, 6205], 160, 'Vor uns liegt das Segel im Meer.', 'Der Burj Al Arab auf seiner künstlichen Insel, 321 Meter hoch, eröffnet 1999.', 'Die Insel zu bauen dauerte drei Jahre, das Hotel darauf ebenso lange.', ['Auf dem Landeplatz haben sie einmal Tennis gespielt.', 'Ich nehme das Zimmer ganz oben.']),
      O('dsouk', 'Dubai Creek', [4560, -7300, 4300, -6900], 20, 'Jetzt fahren wir hinüber in die Altstadt.', 'Der Creek. Hier lagen die Perlenfischer, lange bevor jemand nach Öl gebohrt hat.', 'Die Holzboote heißen Abras und fahren noch immer für ein paar Münzen hinüber.', ['Riechst du das? Kardamom!', 'Ohne Safran gehe ich hier nicht weg.']),
      O('dmarina', 'Dubai Marina', [-12990, 12640, -13012, 12271], 120, 'Die Türme da vorne gehören zur Marina.', 'Dubai Marina: ein drei Kilometer langer Kanal, der vor dem Jahr 2000 noch Wüste war.', 'Der verdrehte Turm heißt Cayan Tower. Er dreht sich von unten bis oben um 90 Grad.', ['Wer hat den denn so verdreht?', 'Abends spiegelt sich hier alles im Wasser.'])
    ],
    touren: [{ id: 'dgross', name: 'Große Runde durch Dubai', text: 'Von der Altstadt am Creek bis zur Marina, mit Aussteigen', S: ['dsouk', 'dframe', 'dmuseum', 'dburj', 'darab', 'dmarina'] }, { id: 'dlicht', name: 'Lichterfahrt durch Downtown', text: 'Ihr bleibt sitzen, der Chauffeur erzählt', S: ['dframe', 'dmuseum', 'dburj'], durch: true }]
  }
}
export const HIER: Leben | null = LEBEN[WELT.id] ?? LEBEN2[WELT.id] ?? null
/** Alle auswärtigen Treffpunkte, damit alte Verabredungen lesbar bleiben */
export const AUSWAERTS: Treff[] = [...Object.values(LEBEN), ...Object.values(LEBEN2)].flatMap(l => l!.treffs)
