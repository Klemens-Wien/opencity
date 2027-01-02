# Vienna Life

Lebens- und Fahrsimulation in einem aus Geodaten gebauten Wien. Läuft im Browser (WebGL2), ohne Installation.

```
npm install
npm run dev      # http://localhost:5173
npm test         # Physik, Wirtschaft, Straßennetz, Aufträge, Erreichbarkeit aller Räume
npm run build    # fertige Fassung nach dist/
```

## Was es gibt

- **Stadt:** 32 × 23 km im Maßstab 1:1, vom Lainzer Tiergarten und ganz Hietzing über den Wienerwald, die Innenstadt, Simmering, Schwechat und die Lobau bis hinter den Flughafen Wien-Schwechat. Gebäude, Straßen, Gleise, Grün und Wasser stammen aus Overture Maps/OpenStreetMap, das Gelände aus Höhendaten. Eigens modelliert sind u. a. Stephansdom, Hofburg, Staatsoper, Rathaus, Parlament, Karlskirche, Schönbrunn, Belvedere, Riesenrad und Donauturm.
- **Häuser nach amtlichen Daten:** Für jedes Haus in Wien gelten der echte Grundriss, die vermessene Traufenhöhe (getrennt nach Trakten), die gezählten Geschoße, Bauzeit und Haustyp der Stadt Wien sowie die Dachfarbe aus dem Luftbild. Daraus ergibt sich der Fassadenstil. Farbe und Schmuck der einzelnen Fassade sind frei gestaltet, weil es dafür keine offenen Daten gibt.
- **Stadtführer:** Wer zu Fuß vor einem Haus steht, sieht Adresse, Baujahr, Geschoße, Hausnamen und Architekt.
- **Menschen:** Gesichter mit Mimik, Blinzeln und Blickkontakt; beim Reden bewegt sich der Mund. Die Spielfigur sitzt sichtbar am Steuer.
- **Dating:** Profile entdecken (je Stadt rund fünfzig, nach Alter und Interessen filterbar), gleich treffen und sich sofort hinbringen lassen, schreiben, achtzehn Orte für Verabredungen, gleich oder mit Termin an den nächsten Tagen, Zuneigung und Vertrauen, eigene Tagesabläufe, Anrufe, Einladungen von der anderen Seite, gemeinsame Erinnerungen, Umarmungen und Küsse (wenn beide wollen), Geschenke von der Rose über Abendgarderobe bis zum Auto mit Schleife, zur Villa oder zum Segelboot, Fotoalbum, Einladung nach Hause schon beim ersten Treffen (mit Taxi oder gemeinsam im eigenen Auto), Abende daheim mit Rundgang, Kochen, Film, Tanzen, Terrasse und Frühstück, Hand in Hand durch die Stadt, Antrag, Hochzeit und gemeinsames Wohnen. Alle 18 Personen sind erfunden und erwachsen.
- **Immobilien-Imperium:** jedes Haus der Stadt mit echter Adresse kaufen, Miete und Nutzung festlegen, renovieren lassen oder selbst mithelfen, verkaufen. Eigener Bauträger mit Trupps, Aufträgen und Neubauten, dazu Beteiligungen. Baustellen stehen mit Gerüst, Schild und Arbeitern in der Stadt.
- **Weitere Geschäfte:** Veranstaltungen, Auktionshaus mit Bietgefecht, Weingut mit Heurigem.
- **Abendauktion:** Auktionssaal mit Publikum, Pult und täglich neuen Losen; mitbieten, überbieten oder eigene Stücke einliefern.
- **Motorräder:** acht erfundene Modelle vom Roller bis zur Sammlermaschine mit Schräglage, Helmwahl, Sozius, Sturz, eigenem Händler und Platz in der Villengarage.
- **Hund:** Acht Rassen, aus dem Tierheim oder von der Züchterin. Läuft mit, holt den Ball, frisst, lernt Kunststücke, fährt im Auto mit, gräbt Fundstücke aus und hilft beim Kennenlernen. Wartet auf Wunsch daheim.
- **Leben zu zweit:** Überraschungen, Frühstück, Streit und Versöhnung, Essen bei der Familie und eine Nacht unter Sternen. Die Kapitel kommen von selbst, je nachdem, wie es zwischen euch läuft.
- **Strandclubs:** Liegen, Cabanas, Bar, Volleyball, Jahreskarte und eigenes Strandfest in Wien, Monaco und Dubai.
- **Dubai:** Mall mit Aquarium, Tauchgang, Eisbahn, Goldhandel und eigenem Geschäft; Metro mit zwei Linien und 37 Stationen nach echtem Streckenverlauf.
- **Personalräume:** Jede Villa hat ein Personalgeschoß mit Küche, Büro, Aufenthaltsraum und Zimmern; Dienstplan, Ausbau, Uniform und Prämien beeinflussen Laune und Leistung.
- **Stadtleben:** Fiakerfahrt durch die Innenstadt, Christkindlmarkt und Eisbahn oder Filmfest am Rathausplatz, Würstelstände, Straßenmusik, Tauben, Litfaßsäulen.
- **Radio und Stimmen:** fünf Sender mit eigener Musik, Moderation und Nachrichten, die zum Spielstand passen; rund 1.650 eingesprochene Sätze. Auf der eigenen Claude-Seite lassen sich zusätzlich Spotify und eine Claude-Stimme nutzen.
- **Walzerabend:** Tanzspiel im Festsaal des Rathauses zum Donauwalzer, allein oder zu zweit.
- **Begehbar:** Wohnungen, Penthouse, Einfamilienhäuser, Villen mit Garten und Pool, sieben Autohäuser, drei Banken, Supermarkt, Einkaufsgalerie, Möbelhaus, Boutique, Café, Restaurant, Heuriger, Naschmarkt, Hotel, Klinik, Polizei, zwei Bahnhofshallen, Büro, Maklerbüro, Werkstatt, Depot, Baustelle, Tankstellen. Läden haben Öffnungszeiten.
- **Häuser und Läden:** Fast jedes Wohnhaus und die Geschäfte mit Auslage kann man betreten. Man läutet an, schaut sich die Wohnung an und kann sie kaufen. Die Räume entstehen beim Betreten nach festen Regeln und sehen beim nächsten Besuch gleich aus.
- **Luxus:** Kristallhaus und Arena Supersport sind freistehende Autohäuser aus Glas; durch die Auslagen aller Autohäuser und Luxusgeschäfte sieht man in den echten Raum und geht ohne Überblendung hinein. Dazu kommen Couture, Lederwaren, Juwelier, Parfümerie und Herrenschneider, das Grand Hotel Kaiserstern mit Dachsuite und das Skyline Resort mit Wassershow und Dachpool. Käufe erhöhen den Stil. Alle Marken und Häuser sind erfunden.
- **Wohnen mit Eingangshalle:** Penthäuser, Wohnungen und Büros haben eine Lobby mit Empfang und Aufzug, die Wohnungen vollständige Badezimmer, Küchen und Schlafräume. Bei Besichtigungen erklärt eine Maklerin jeden Raum. Vor dem eigenen Haus wartet ein Chauffeur, zu Führungen holt die Firma einen auf ihre Kosten ab. Die sechs Luxusadressen haben Prunkhallen mit Kuppel, Freitreppe und Flügel oder Wasserwand, Feuerband und Kaffeebar.
- **3D-Ansicht und Lieferung:** Im Fahrzeugmenü lässt sich jedes Auto rundum drehen, öffnen und von innen ansehen. Bestellte Autos bringt ein Autotransporter nach Hause und lädt sie dort ab.
- **Verkehr:** Autos, Taxis und Räder halten Abstand, überholen Langsamere und Hindernisse und fahren nicht durcheinander hindurch.
- **Rotorsalon:** Marmorhalle mit drei Hubschraubern, Wasserbecken, Champagnerbar und Landeplatz, dazu ein zweiter Verkaufsplatz. Gekauftes wird auf Wunsch nach Hause geliefert.
- **Helikopterplätze zu Hause:** Jede Immobilie über 2 Mio. € hat einen Landeplatz im Garten oder am Dach (mit Glaslift). Dort kann man landen, abfliegen, Maschinen abstellen und bringen lassen.
- **Jetsalon und Kabinen:** Privatjets im Großhangar ansehen, durch die Kabine gehen (Salon, Speisezimmer, Arbeitszimmer, Kino, Schlafzimmer) und kaufen. Auch der eigene Jet am Vorfeld ist begehbar.
- **Hypercars:** fünf Wagen der erfundenen Marke Duchêne.
- **Baustellen:** drei neue Rohbauten mit Turmdrehkran zum Selberfahren, dazu drei eingerüstete Fassaden.
- **Schäden an Häusern:** Fährt ein Auto gegen eine Wand, entstehen je nach Tempo Risse, abgeplatzter Putz und Löcher, Fenster und Auslagen zerbrechen. Das kostet Geld und ist nach etwa einem Spieltag repariert. Die Häuser stürzen nicht ein.
- **Nachtclub:** Tanzfläche, DJ, Bar und Büro; man kann ihn besuchen, kaufen und in Stufen ausbauen.
- **Autos stehlen und Fahndung:** Fremde Autos lassen sich nehmen, geparkt oder im Verkehr. Es gibt fünf Fahndungsstufen mit Streifenwagen, Polizist:innen zu Fuß und ab vier Sternen einem Hubschrauber. Man kann sie abhängen, umlackieren oder wird festgenommen und zahlt Strafe. Streifen verfolgen frei über die Fahrbahn, schneiden den Weg ab und keilen ein. Ab drei Sternen gibt es Straßensperren mit Nagelband, bewaffnete Einsatzkräfte in Deckung und bei langer Verfolgung einen Hubschrauber. Geschossen werden kann auch aus dem Auto; Reifen verlieren Luft, Streifenwagen und Hubschrauber fallen aus. Wer außer Sicht bleibt, wird nur noch im Suchkreis gesucht.
- **Karte:** Kategorien wie Autohäuser oder Banken antippen, Ort wählen, dann „Betreten“, „Sofort hin“ oder „Route“. Weit hineingezoomt reagieren auch gewöhnliche Häuser.
- **Startgeld:** 250 Millionen Euro, in den Einstellungen abschaltbar; ältere Spielstände bekommen einmalig den Unterschied dazu. Wem das Spiel gehört, der startet mit 500 Millionen: Besitzercode unter „Einstellungen“ einlösen. Im Quelltext steht nur die Prüfsumme des Codes. Das ist eine Spielregel, kein Schutz: Jeder Spielstand liegt nur im eigenen Browser.
- **Firmenbüro:** Wer ein Unternehmen hat, kann dafür ein begehbares Büro kaufen. Die Angestellten bekommen ein Budget und kaufen damit jeden Tag selbstständig Wohnungen und Häuser am Markt, renovieren sie und vermieten oder verkaufen sie (`src/game/firmenbuero.ts`).
- **Blick:** Figur und Kamera folgen immer dem Mauszeiger, auch ohne gefangene Maus; am Fensterrand dreht es weiter. Ruckelt das Bild, senkt das Spiel die Auflösung und teure Effekte stufenweise.
- **Zusammenleben:** Als Paar wohnt ihr sofort zusammen, in jedem eigenen Zuhause. Deine Begleitung geht dort umher, kocht, sitzt am Sofa, schläft neben dir im selben Bett und kommt auf Wunsch überallhin mit, auch auf den Rücksitz. Reden könnt ihr jederzeit.
- **Ausfahrt mit Chauffeur:** Drei Stadtrunden zu zwölf Sehenswürdigkeiten: aussteigen, schauen, fotografieren, wieder einsteigen. Dazu eine Fahrt nur zum Hinausschauen und das Abendessen im Dachrestaurant Kaiserblick. Es fährt dein eigener Chauffeur oder eine Stretchlimousine mit Lounge.
- **Taxi und Chauffeur:** Auf der Karte einen beliebigen Punkt antippen, Strecke, Zeit und Preis sehen, einsteigen. Der Wagen fährt wirklich durch die Straßen, hält an Ampeln und lässt sich vorspulen oder früher anhalten.
- **Hauspersonal:** Chauffeur, Butler, Reinigung, Küche, Garten, Garage und Leibwache. Alle sind in den eigenen Häusern zu sehen, haben Aufgaben und bekommen Tageslohn.
- **Überfälle:** Banken, Autohäuser, Juweliere, Casino, Hotels, Tankstellen und Geschäfte. Reines Spiel mit der Zeit und bewusst abstrakt, danach sucht die Polizei. Spitäler, Kirchen, Schulen, Ämter und Wohnhäuser sind ausgenommen.
- **Startup-Modus:** Firma in einer von acht Branchen gründen, Produkt entwickeln, Team und Preis steuern, Entscheidungen treffen, bis zu fünf Finanzierungsrunden abschließen, Gewinne ausschütten, verkaufen oder an die Börse gehen. Leiten kann man sie im Menü oder im Gründerhaus. Die Firma kann in eines von drei begehbaren Büros ziehen (Neubau, Ringstraße, Donau City), Führungskräfte einstellen, Projekte starten und mit einer Konkurrenzfirma um den Markt kämpfen.
- **Börse:** 36 erfundene Firmen und drei Fonds mit stündlichen Kursen, Verlauf, Risiko, Dividende und geschätztem Potenzial. Die Schätzung ist im Schnitt nützlich, aber nicht sicher. Dazu Branchenfilter, automatische Kauf- und Verkaufsaufträge und ein Sparplan. Eigene Startups und die Holding der gekauften Betriebe können an die Börse gehen. Ort: Börsensaal am Schottenring.
- **Gespräche:** Passant:innen und Personal kommen von selbst auf die Spielfigur zu, in den Einstellungen abschaltbar.
- **U-Bahn:** alle Linien im Kartengebiet mit begehbaren Stationen, Fahrscheinen und fahrenden Zügen.
- **Fahrzeuge:** 34 kaufbare Modelle vom Kleinwagen bis zum Hypercar, darunter offene Roadster, mit Cockpit, Licht, Türen, Fahrmodi, Verbrauch und sichtbarem Unfallschaden; acht Kameras. Grill, Leuchten, Spiegel, Wischer, Zierleisten, Auspuff und Felgen sind ausmodelliert. Marken und Modelle lassen sich im Spiel umbenennen.
- **Leben:** keine Pflichtaufgaben. Freiwillig sind einundzwanzig Berufe mit eigenen Handgriffen, elf Arten von Betrieben mit Personal, Ausbau und Filialen, Konto, Sparbuch, Kredit und Bankomaten, Kauf und Miete von Wohnungen, Möbel, Wandfarben und Böden, Tuning und Lack. Drei Spielstände.
- **Bankraub:** freiwillig, frei erfunden und auf ein Geschicklichkeitsspiel reduziert. Danach fahndet die Polizei mit hoher Stufe.
- **Geschichte:** „Das Erbe der Donau“ mit sechs Hauptaufträgen und sechs wiederholbaren Nebenaufträgen. Alles ist freiwillig und abbrechbar. Entscheidungen ändern spätere Aufträge, das Ende und was Passant:innen über dich sagen.
- **Einsatzkräfte:** Brände, Unfälle und medizinische Notfälle entstehen in der Stadt. Feuerwehr, Rettung und Polizei fahren an, arbeiten und rücken wieder ab. Man kann freiwillig helfen oder dort Dienst machen, ebenso beim Bundesheer mit Kaserne, Transporten, Wachrunde und Übungsstand.
- **Ausrüstung:** ein vereinfachtes, rein spielmechanisches Kampfsystem mit frei erfundenen Geräten, Schutzweste und Verbandstasche. Niederlagen enden in der Klinik. Verletzungen werden nicht gezeigt, Kinder können nicht getroffen werden. Ab drei Sternen setzt die Polizei Geräte ein, bei fünf kommt das Bundesheer dazu.
- **Passant:innen:** Tagesabläufe nach Uhrzeit, betreten und verlassen Gebäude, saisonale Kleidung, eigene Wesensarten im Gespräch, Flucht und Deckung bei Gefahr.
- **Umgebung:** Tageslauf, vier Jahreszeiten, Regen, Schnee, Nebel, nasse Straßen, Ampelverkehr mit Taxis, Bussen, Straßenbahnen, Einsatzfahrzeugen, Fahrrädern, Motorrädern und Rollern, Passant:innen mit eigenen Tätigkeiten.

- **Flughafen:** Pisten, Rollwege, Vorfeld, Standplätze, Terminal, Pier und Kontrollturm liegen nach OpenStreetMap. Es gibt Linienverkehr mit An- und Abflügen, Pistenbefeuerung und Gleitweganzeige. Betretbar sind Terminal 3, Flugsteig, Privatflugzentrum, Großhangar und Turmkanzel. Am Vorfeld stehen Schlepper, Gepäckwagen, Tankwagen, Treppen und Förderbänder, Kolonnen und Busse fahren zwischen den Plätzen, Personal fertigt ab. Dazu kommen Standmarkierungen, Haltelinien, Rollwegschilder, Lichtmasten, Windsäcke, Radar und Tanklager.
- **Reiseziele:** Weltkarte im Menü, Flug mit Linie, Charter oder eigenem Jet nach Monaco (Küste von Nizza bis Cap Martin), St. Moritz im Winter und Dubai. Dort stehen echte Gebäudeumrisse und Straßen, dazu Casino, Hotels, Läden, Autohäuser, Villen, Chalets und Wohnungen zum Kaufen. Autos, Wohnsitz und Arbeit in Wien bleiben erhalten.
- **Skifahren:** Corviglia über St. Moritz mit den echten Pisten und Liften, markiert nach Schwierigkeit. Carven, Hocke, Bremsschwung und Sprünge, Sessel-, Gondel-, Schlepp- und Standseilbahnen, Skipass, Leihski und eigene Ski, Hütten mit Terrasse, Slalom, Riesenslalom und Abfahrt auf Zeit, Pistenplan am Handy. Eine Begleitung fährt mit.
- **Snowparks und Freestyle:** Flockenpark, Alpina Park und Big-Air-Schanze Lanigiro mit Kickern, Rails, Boxen, Rainbow und Tube. Drehungen, Front- und Backflips, fünf Griffe und Rails steuert man selbst; es gibt Punkte, Serien und Rekorde. Slopestyle, Big Air und Best Trick sowie Slalom, Riesenslalom, Super-G und Abfahrt zählen für die Weltcupwertung
- **Dubai:** Vom Flughafen bis zur Marina und zur Palme im Maßstab 1:1. Burj Khalifa mit zwei Terrassen, Brunnenschau am Abend, Riesenrad Ain Dubai, Himmelsbrücke im Frame, Landeplatz am Burj Al Arab, Fallschirmsprung, Dünenfahrt und Wüstencamp, sechs Wohnadressen und Yachthafen. Alles gesammelt in der App Dubai am Handy.
- **Wienerwald:** Buchen, Eichen, Hainbuchen, Ahorn und Föhren mit eigener Rinde, Farne, Bärlauch, Totholz, Moos und Pilze je nach Jahreszeit, dazu 1465 echte Bachläufe aus den Kartendaten. Rehe, Damhirsche, Wildschweine, Füchse, Hasen, Eichhörnchen und Vögel leben dort und flüchten, wenn man ihnen zu nahe kommt.
- **Naturbuch:** 15 Tierarten entdecken und fotografieren, Pilze und Bärlauch sammeln, Gipfelbuch, Quellen, Aussichtspunkte, Infotafeln und fünf Wanderungen.
- **Kennenlernen unterwegs:** Erwachsene Passantinnen und Passanten kann man ansprechen, ebenso Leute am See, in Skihütten, im Wüstencamp, in Cafés und im Club. Jede Person hat Namen, Alter, Beruf und Eigenheiten und kann auch Nein sagen. Mit etwas Glück gibt es eine Nummer oder gleich eine Verabredung.
- **Handy:** Mit Tab. Telefon, Nachrichten, Kamera mit Selfie, Fotos, Kalender, Wetter, Ausgehen und die Dating-App; alle Seiten des großen Menüs gibt es dort als App.
- **Yachten:** Yachtgeschäft Maison Nautique Azur in Port Hercule. Vier begehbare Yachten von 10 bis 74 m zum Kaufen, Chartern und Selbersteuern, mit Kapitän, Beiboot, Pool, Bordparty und Hubschrauberdeck. Werften und Modelle sind erfunden.
- **Immobilien im Ausland:** Häuser an allen elf Auslandsorten kaufen, vermieten und verkaufen, auch von Wien aus. Nach dem Flug bringt ein Chauffeur zur Adresse
- **Weltstädte:** London, Paris, New York und Zürich aus echten Kartendaten, 1:1 mit Gebäudeumrissen, Höhen und Straßen. Die Innenstadt ist ausgebaut, dazu die Verbindung zum Flughafen; das weite Umland fehlt. Bekannte Bauten sind eigens modelliert, von Big Ben bis Louvre und Empire State Building. Jede Stadt hat ihre Bauweise (Balkone in Paris, Feuertreppen und Wassertanks in New York, Ziegel und Säulenportale in London), ihre Taxis und Busse
- **Hongkong:** Hafen, Central, Kowloon, Peak und die Verbindung zum Flughafen aus echten Kartendaten, 1:1. Eigene Modelle für ICC, IFC, Bank of China, HSBC, Peak Tower, Uhrturm, Kongresszentrum, Tsing-Ma- und Stonecutters-Brücke und den großen Buddha. Hafenfähre, Peak Tram und Riesenrad zum Mitfahren, drei Aussichtspunkte, Lichtschau um 20 Uhr, Leuchtschilder, fünf Wohnadressen und eine neue Geschäftspartnerin. Es gilt Rechtsverkehr wie im übrigen Spiel. Tokio und Singapur sind vorbereitet (`tools/asien`), aber nicht im Spiel
- **Alpenorte:** Kitzbühel mit Hahnenkamm und Streif, Lech am Arlberg und Aspen, jeweils im Winter mit den echten Pisten und Liften
- **Fernsehen und Interviews:** Ab dem ersten Tag, auch ohne Firma: Menü, Medien, Profil, dann „Jetzt ins Fernsehen“ oder „Interview geben“, je einmal am Tag. Am Fernseher zu Hause und bei der Moderatorin im Studio geht es ebenso
- **Geschäftspartner:** 15 Partner mit eigener Firma, Stimme, Interessen und Gedächtnis. Sie rufen an, laden ein, verhandeln mit Gegenangeboten und können auch ablehnen
- **Geschäftsreisen:** Einladung, Abflug mit eigenem Jet, Charter oder First Class, Ankunft, Chauffeur mit Fahrt vorbei an Sehenswürdigkeiten, Empfang, Aufzug, Assistenz, Gespräch, Angebot und Vertrag, alles selbst gespielt
- **Eigene Firma:** Name, Logo, Zentrale, Produkte, Handelsketten als Kunden. Verkaufte Produkte stehen im Regal der Partnermärkte, jede Nacht wird abgerechnet
- **Abfangjäger:** Wer ein Flugzeug stiehlt, wird von zwei Kampfjets abgefangen. Landen beendet die Verfolgung, Weiterfliegen führt im schlimmsten Fall zum Abschuss. Strafe, Schadenersatz und Haft sind hoch
- **Hochzeit:** Antrag mit Ring, Planer mit Orten in Wien und im Ausland, Brautsalon mit vier Kleidern, Trauung, Torte, Tanz und Feuerwerk. Dazu romantische Abende zu zweit, immer einvernehmlich und mit Abblende
- **Fliegen:** elf Muster (Sportflugzeug, fünf Privatjets, Verkehrsflugzeug, vier Hubschrauber) zum Kaufen, Mieten oder Stehlen. Flugmechanik mit Anstellwinkel, Überziehen, Klappen, Fahrwerk und Schäden, dazu Cockpit, Autopilot, Absprung mit Fallschirm, Rundflug und Reisen als Fluggast. Muster und Fluglinien sind erfunden. „Sofort fliegen“ (Übersicht, Karte beim Flughafen, Vorfeld, Schalter) setzt dich kostenlos auf die Startbahn, in die Luft über Wien oder in den Landeanflug. Mit eingeschalteter Lenkhilfe hebt die Maschine bei vollem Schub selbst ab und fängt vor dem Aufsetzen ab. L landet automatisch.
- **Prater und Attraktionen:** Riesenrad, Achterbahn, Wildwasserbahn, Turmrutsche, zwei Kettenkarusselle, Freifallturm, Autodrom, Geisterbahn, Windkanal, Spiegelirrgarten, Planetarium und Spielhalle (nur Spielgeld) lassen sich benutzen. Am Donauturm gibt es Aussicht und Bungee, im Stephansdom Türmerstube und Glocke.
- **Sehenswürdigkeiten innen:** Stephansdom, Votiv-, Karls- und Peterskirche, Rathaus, Parlament, Staatsoper, Burgtheater, Hofburg, Schönbrunn, beide Belvedere, Kunst- und Naturhistorisches Museum, Secession. Dazu erzeugte Kirchen, Schulen, Kliniken, Theater, Bahnhöfe und Hallen im ganzen Gebiet.
- **Motorboote** an sieben Anlegestellen auf Donaukanal, Donau und Alter Donau.
- **Konzern:** 22 erfundene Firmen wachsen, schrumpfen und geraten in Schwierigkeiten, neue kommen dazu. Firmen übernehmen (Preis, Belegschaft und Name verhandeln), eigene Firmen verkaufen, Niederlassungen im Ausland eröffnen, leiten und besuchen
- **Veranstaltungen:** zwölf Gipfel, Galas, Messen und Konferenzen in neun Städten, mit begehbarem Festsaal, Gästen zum Ansprechen, eigenem Auftritt, Produktvorstellung und Verhandlungen vor Ort
- **Bekanntheit:** sechs Stufen vom Geheimtipp zum weltbekannten Konzern, sie bestimmt Einladungen, Kundschaft und Vertragsgrößen
- **Geschäftsessen:** im Dachrestaurant, zu Hause oder an Bord der eigenen Yacht
- **Flotte und Crew:** Pilotin, Kabinenchefin, Technik, Yachtkapitän und Bordküche mit eigener Wirkung, fünf Einrichtungslinien für Jets, Yachten und Wohnungen, freie Liegeplatzwahl
- **Internationaler Ruhm:** persönliche Bekanntheit von 0 bis 100 mit Verlauf und Gründen, dazu Sympathie und Kompetenz in der Öffentlichkeit und eigene Werte je Stadt. Passanten, Personal, Partner und Redaktionen reagieren darauf
- **Medien:** Nachrichtensender Weltblick 24 (Handy, Fernseher, Stelen und Bildwände), drei internationale Blätter, ein Nachrichtenportal und elf Stadtzeitungen. Alle Meldungen entstehen aus Ereignissen der Simulation. Interviews am Telefon oder im Fernsehstudio, die Antworten stehen danach im Blatt
- **VIP-Netzwerk:** 15 erfundene Persönlichkeiten aus Medien, Film, Mode, Sport, Finanz und Veranstaltungen mit eigenen Themen und Erinnerungen
- **Eigene Veranstaltungen:** Art, Ort, Termin, Größe, Dekoration, Küche, Musik, Presse und Gästeliste wählen, selbst Gastgeber sein, Rede halten, anstoßen. Bewertung und Berichte folgen aus dem Abend
- **Eigene Luxusmarke:** Name, Zeichen, bis zu 14 Stücke aus sieben Produktarten, begehbare Boutiquen in jeder Stadt, Kampagnen auf Stelen, im Fernsehen und mit prominenten Gesichtern

## Per Link spielen
Der Ordner `docs/` im Hauptverzeichnis enthält die fertige Fassung für GitHub Pages (Settings, Pages, Branch wählen, Ordner `/docs`). Sie läuft ohne Installation im Browser. Der Spielstand bleibt im jeweiligen Browser.

## Als einzelne Datei
`node tools/eine_datei.mjs dist Vienna-Life.html` packt eine fertige Fassung in eine einzige HTML-Datei. Sie startet per Doppelklick in Chrome, Edge oder einem anderen aktuellen Browser, ohne Internet und Installation. Mit einer Zahl dahinter (etwa `19`) liegen die Daten in mehreren kleineren Dateien daneben, höchstens so viele MB groß.

## Steuerung

| | Computer | Handy und Tablet |
|---|---|---|
| Zu Fuß | WASD, Maus, Umschalt laufen, Leertaste springen | Joystick links, rechts wischen zum Umsehen |
| Im Auto | WASD, Leertaste Handbremse, R Motor, C Kamera, V Fahrmodus | Lenkrad, Pfeile oder Joystick, Gas- und Bremspedal |
| Flugzeug | W/S Schub, Pfeile Höhen- und Querruder, G Fahrwerk, Bild auf/ab Klappen, V Autopilot, L automatisch landen, Leertaste Bremse, F Absprung | Stick, Gas- und Bremspedal, eigene Tasten |
| Hubschrauber | W/S steigen und sinken, Pfeile neigen, A/D drehen | Stick, Gas- und Bremspedal |
| Aktion | E oder Linksklick, Rechtsklick für weitere Aktionen, F Fahrzeug | eigene Tasten |
| Ausrüstung | 1 ziehen, 2 wechseln, 3 laden, 4 Verbandstasche, rechte Maustaste zielen, linke auslösen | Ziehen, Wechseln, Laden, Auslösen mit Zielhilfe |
| Menüs | M Karte, J Aufträge, I Inventar, Tab Handy, Esc Menü, Pfeiltasten zum Bewegen | Menü-Taste, Minikarte antippen |

Tasten sind frei belegbar, Touch-Tasten lassen sich verschieben, vergrößern und durchsichtiger stellen. Gamepads werden erkannt.

## Warum eine eigene Codebasis

| Repository | Technik, Lizenz | Ergebnis der Prüfung |
|---|---|---|
| opencity | Godot, MIT | sauberer Fahrprototyp mit erfundener Stadt; liegt unverändert neben diesem Ordner |
| city-action-prototype, template-3d-procedural-road-world, simple_godot_car_simulation | Godot, MIT | Einzelmechaniken; nur als Vergleich genutzt, kein Code übernommen |
| roadsimulation | Unity, MIT | Straßengenerator für die Unity-Umgebung |
| skyscraper | C++/OGRE, GPL-2 | Gebäudesimulator; GPL verträgt sich nicht mit MIT-Code |
| open-city-3d | alle Rechte vorbehalten | nicht verwendbar |
| GTA-6-KytyPS5-GTA6-GTAVI | kein Quellcode | nur Downloadlink und Binärdaten, typisches Schadsoftware-Muster; nichts ausgeführt oder übernommen |

Keines enthält Wien. Three.js/WebGL2 ist auf jedem Rechner sofort spielbar und lässt sich automatisiert testen.

## Aufbau

- `tools/`: baut Weltdaten, Texturen und Figuren (Python/Node). Die Ergebnisse liegen in `public/`.
- `src/world`: Streaming in 256-m-Feldern im Worker, Boden, Wahrzeichen, Himmel, Straßennetz
- `src/world/facade.ts`: plastische Fassadenteile nahe der Kamera (Fensterbänke, Verdachungen, Balkone, Markisen, Fallrohre)
- `src/render`: Materialien, Kaskadenschatten, Umgebungsverdeckung, Bloom, Qualitätsstufen
- `src/vehicles`: Modelldaten, Karosserien, Anbauteile (`detail.ts`), Räder (`wheel.ts`), Fahrphysik, Verkehr
- `src/interior`: Räume mit Kollision und Interaktionspunkten; Luxusgeschäfte und Portale in `luxus.ts`, freistehende Orte in `frei.ts`
- `src/world/schaden.ts`: Risse und zerbrochene Fenster an Häusern; `src/game/schau.ts`: Blick durch Auslagen
- `src/air`: Flugmechanik, Flugzeugmodelle, Linienverkehr, Flughafenplan, Fallschirm, Stadtlichter
- `src/fun`: Fahrgeschäfte, Achterbahnen, Bungee, Motorboote, Baukran
- `src/people`: Figuren, Kleidung, Uniformen, Posen, Passant:innen
- `src/game/stadtleben.ts`, `src/world/tiere.ts`: Fiaker, Märkte, Musik und Tiere; `src/game/imperium.ts`, `gewerbe.ts`: Wirtschaftslogik ohne Oberfläche
- `src/game/funk.ts`, `stimme.ts`, `konnektor.ts`: Radio, Sprachausgabe, Verbindungen der Claude-Seite; Aufnahmen in `public/ton1`
- `src/story`: Aufträge, Szenen, Entscheidungen
- `src/game`: Spielablauf, Berufe, Ausrüstung (`ausruestung.ts`, `kampf.ts`), Einsatzkräfte (`einsatz.ts`), Aktionen in Gebäuden, Spielstand, Oberfläche

Neue Autos kommen in `vehicles/data.ts`, Räume in `interior/sites.ts`, Öffnungszeiten und Beschreibungen in `game/places.ts`, Aktionen in `game/life.ts`.

## Bewusste Abweichungen und Grenzen

- **Keine echten Automarken.** Für Namen, Logos und geschützte Formen liegen keine Nutzungsrechte vor. Die Marken im Spiel sind erfunden. Eigene Namen kann man unter „Fahrzeuge“ eintragen, sie bleiben im Browser gespeichert.
- **Grafik:** Kein Unreal-Niveau. Globale Beleuchtung ist über Himmelslicht und Umgebungsverdeckung angenähert, Spiegelungen über Umgebungskarten statt Raytracing.
- **Gebäude:** Umriss, Höhe und Lage folgen den Geodaten, die Fassaden sind erzeugt und keine Kopien der echten Häuser. Innenräume sind frei entworfen, auch die der Sehenswürdigkeiten und des Flughafens. Etwa 99 % der Gebäude über 50 m² haben eine benutzbare Tür (Stichprobe). Viele Räume entstehen nach denselben Regeln und ähneln sich.
- **Figuren:** Kleidung, Farben und Accessoires sind wählbar, Gesichter nur aus festen Vorlagen. Gesprochen werden feste Sätze; Texte mit Namen und Zahlen liest die Stimme des Geräts.
- **Umland:** Jenseits des Kartenrands ist die Landschaft erfunden. Die zehn Reiseziele sind als eigene Karten begehbar; andere Flugziele überspringen den Aufenthalt. In London herrscht im Spiel Rechtsverkehr.
- **Prater:** Die Fahrgeschäfte stehen auf Flächen des echten Praters, sind aber eigene Entwürfe und keine Nachbauten.
- **Bildrate:** Bisher nur mit Softwarerendern geprüft. Werte auf echten Grafikkarten fehlen noch. Die Spiellogik braucht dabei etwa 1–3 ms je Bild.

## Entwicklungsplan

Noch nicht umgesetzt, in dieser Reihenfolge geplant:

1. Straßenbahnen und Busse fahren im Verkehr mit, man kann aber noch nicht einsteigen.
2. S-Bahn und Fernzüge: Die Bahnhofshallen sind begehbar, Zugfahrten gibt es noch nicht.
3. Fahrräder, Motorräder und Roller sind nur im Verkehr unterwegs, nicht selbst fahrbar.
4. U-Bahn: Linien enden am Kartenrand, die U4 liegt auch in den offenen Abschnitten im Tunnel, die U6 nutzt denselben Zugtyp wie die übrigen Linien.
5. Nachbildungen echter Innenräume. Bisher sind alle Räume frei entworfen.
6. Messung und Abstimmung der Bildrate auf echten Handys und Grafikkarten.

## Quellen und Lizenzen

Der Code steht unter MIT. Für Daten und Modelle gelten eigene Bedingungen:

- Karten: © OpenStreetMap contributors, Overture Maps Foundation, **ODbL 1.0** (gilt auch für `public/world`)
- Häuser: Gebäudeinformation, Gebäudetypen und Baukörpermodell der **Stadt Wien – data.wien.gv.at, CC BY 4.0**; Dachfarben aus dem Orthofoto von **basemap.at, CC BY 4.0** (bearbeitet: je Haus zu einem Farbwert gemittelt)
- Reiseziele: Gebäude, Straßen, Wasser und Flächen aus **Overture Maps** (enthält **© OpenStreetMap-Mitwirkende, ODbL**), Landbedeckung **ESA WorldCover (CC BY 4.0)**, Ländergrenzen **Natural Earth** (gemeinfrei)
- Gelände: Terrain Tiles (Mapzen, AWS Open Data) mit den dort genannten Quellen
- Figuren: Microsoft Rocketbox, MIT
- Vorführwagen: „Car Concept“, Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, **CC BY 4.0**, nach einem CC0-Modell von Unity Fan; Logos und Kennzeichen entfernt
- Schriften: Federo, Instrument Sans, OFL 1.1
- Musik: eigene Stücke und eigene Einspielungen gemeinfreier Werke (Strauss, Beethoven, „O du lieber Augustin“), gerendert mit FluidSynth und Fluid (R3) General MIDI von Frank Wen (**MIT**), siehe `tools/ton/musik.py`
- Stimmen: computererzeugt mit Supertonic 3 von Supertone Inc. (Programm **MIT**, Modell **OpenRAIL-M**), abgespielt über sherpa-onnx (Apache 2.0); Programm und Modell werden nicht mitgeliefert, siehe `tools/stimmen.mjs` und `tools/ton/sprecher.py`
- Bibliotheken: three (MIT), postprocessing (Zlib), n8ao (CC0), earcut (ISC)
- Klänge und Texturen werden im Projekt selbst erzeugt.
