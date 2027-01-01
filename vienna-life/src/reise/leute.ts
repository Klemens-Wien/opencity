import { WELT, type WeltId } from './ziel'
/** Wer in welcher Stadt lebt: Vornamen, Nachnamen und Viertel. Alle Personen sind frei erfunden. */
interface Volk { f: string[]; m: string[]; n: string[]; ort: string[] }
const W = (f: string, m: string, n: string, ort: string): Volk => ({ f: f.split(' '), m: m.split(' '), n: n.split(' '), ort: ort.split('|') })
const ALLE: Partial<Record<WeltId, Volk>> = {
  wien: W('Anna Lena Sophie Marie Katharina Elif Jovana Magdalena Hannah Theresa Ivana Clara Valerie Miriam Johanna Lea Selin Antonia', 'Lukas Maximilian Jakob Felix Paul Emre Stefan Marko Florian Georg Dejan Matthias Simon Fabian Raphael Moritz', 'Gruber Huber Wagner Pichler Steiner Novak Yilmaz Berger Leitner Jovanović Hofer Horvath Eder Fuchs Brunner Auer Lechner', 'Neubau|Josefstadt|Mariahilf|Währing|Landstraße|Leopoldstadt|Ottakring|Hietzing|Favoriten|Alsergrund'),
  riviera: W('Chloé Camille Giulia Margaux Inès Léa Chiara Manon Élise Bianca Noémie Aurora', 'Hugo Matteo Louis Antoine Luca Théo Raphaël Nicolò Julien Marco Bastien Lorenzo', 'Moretti Laurent Giordano Roux Blanc Rinaldi Faure Martin Bianchi Garnier Olivieri', 'Monte-Carlo|La Condamine|Fontvieille|Beausoleil|Nizza|Villefranche|Cap d’Ail'),
  engadin: W('Seraina Ladina Flurina Nina Livia Annina Selina Giulia Mia Ursina Corina Lea', 'Gian Flurin Andri Nico Curdin Luca Reto Jon Silvan Marco Fadri Nils', 'Caduff Camenisch Bezzola Keller Schmid Rossi Gredig Meier Pedretti Huber Conrad', 'St. Moritz|Celerina|Samedan|Pontresina|Champfèr|Silvaplana'),
  dubai: W('Layla Yasmin Priya Noor Sara Elena Amira Chloe Aaliyah Mei Zara Leonie Ananya Victoria', 'Omar Karim Rohan Daniel Yusuf Liam Arjun Hassan Marco Faisal Adam Nikolai', 'Haddad Rahman Mehta Novak Al-Farsi Costa Khan Lindqvist Nair Petrova Santos Walker Mansour Chen', 'Downtown|Dubai Marina|Jumeirah|Business Bay|Al Barsha|Deira|Palm Jumeirah')
}
export const VOLK: Volk = ALLE[WELT.id] ?? ALLE.wien!
