import type { Site } from './build'
import { halle, type SiteDef } from './sites'
import { firmensitz } from './bueros'
/** Niederlassung im Ausland: ein ganzes Geschoß im Haus des Grandhotels, mit eigenem Zeichen, Team und Leitung */
const build = (s: Site, D: SiteDef) => {
  firmensitz(D.adr.length % 2 ? 'ring' : 'turm')(s, D)
  for (const u of s.uses) { if (u.act === 'hqempf') { u.act = 'nlempf'; u.label = 'Am Empfang fragen' } if (u.act === 'startup') { u.act = 'nlchef'; u.label = 'Niederlassung leiten' } if (u.act === 'stehung') { u.act = 'nlteam'; u.label = 'Kundschaft einladen' } if (u.act === 'exit') { u.act = 'saalraus'; u.label = 'Lift hinunter in die Hotelhalle' } }
}
halle({ id: 'filiale', place: 'grandhotel', tor: 'grandhotel', name: 'Deine Niederlassung', kind: 'arbeit', cat: 'halle0', w: 17.4, d: 15.6, h: 4, lift: 99, dy: 20, build, adr: 'Business-Etage im Grandhotel' })
