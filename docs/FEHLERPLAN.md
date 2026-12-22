# NOVEX – Fehlerplan (Stand 22.12.2026, geprüft an Build 2026-12-20.4)

✅ = behoben. **Schritt 1 (Build 2026-12-22.1), Schritt 2 samt Preisband (22.2) sowie Schritt 3 und 4 (22.4) sind umgesetzt.** Offen ist nur 1.1 (bleibt auf Wunsch so); 2.5 entfällt.

Abweichungen in Schritt 1: Auktionen von Aktienpaketen haben ein Preisband (80–120 %), aber keine 35-%-Grenze, weil sie wie Paketkäufe gelten. Der Bieter muss Hebelprodukte und Leerverkäufe auf das Ziel vor dem Angebot schließen. Nach einem eigenen Rating ist die Aktie 24 Stunden für neue Positionen gesperrt.

Bekannte Restlücken: Ein befreundetes Konto kann weiterhin in den Kurssprung eines Übernahmeangebots verkaufen. Wer viel Erdgas verkauft und mit Hebel auf die Erholung wettet, gewann im Test im Schnitt 7 %, verlor aber in 40 % der Fälle; das bleibt als Manipulation mit Risiko.

Umsetzung Schritt 2: Käufe bleiben unbegrenzt. Handel verschiebt Coins höchstens um +65/−39 % und Rohstoffe um +35/−26 %, der Druck halbiert sich in 3 Handelstagen. ETFs und Anleihen haben keine eigene Obergrenze.

Umsetzung Schritt 3 und 4, soweit sie vom Vorschlag abweicht oder ihn genauer festlegt:

- 1.6: Gebührenquote 2 statt 5 × Kernkapital. Der Bankwert-Deckel von 2,0 × Kapital gilt nur für neu gegründete Banken, bestehende behalten 2,8.
- 1.8: Festgeld und Gildeneinlage zählen zur Vermögenssteuer, die Gildeneinlage auch zum Vermögen.
- 2.6: Nur bei vollständiger Übernahme wird der Kredit umgewandelt. Er belegt die Sicherheiten weiter, sie lassen sich nicht doppelt beleihen.
- 2.7: Ab 25 % eines Unternehmens Meldung, ab 50 % laufende Kosten von 0,2 % des Pakets pro Jahr. Übernahmen bleiben erlaubt.
- 3.9: Nach der Herabstufung auf CCC kann eine Bank frühestens nach 3 Tagen pleitegehen. So lange ist der Wechsel sofort möglich.
- 4.9: Bei kleinen Text- und Info-Knöpfen wächst nur die unsichtbare Trefferfläche. Einzelne liegen noch bei 27–35 px.
- 5.1: Der Admin-Name ist reserviert (erstes Konto oder Secret `ADMIN_CODE`), nicht an die Konto-ID gebunden.

**Nachweis:** 🔬 = im Test mit dem echten Spielcode nachgestellt · 👁 = in der laufenden Oberfläche gesehen · 📖 = nur im Code gelesen
**Priorität:** P1 = zerstört das Spielgleichgewicht · P2 = deutlicher Fehler · P3 = Politur

## Paket 1 – Spieler werden unrealistisch reich

| Nr. | Prio | Fehler | Nachweis | Lösungsvorschlag |
|---|---|---|---|---|
| 1.1 | – | **Startups vervielfachen Geld ohne Zutun.** Gründen, nichts tun: 500.000 € (SaaS) standen nach 90 Tagen mit dem 16,6-Fachen im Vermögen, 100 Mio. € mit dem 19- bis 23-Fachen. 10 Mio. € wurden in 180 Tagen zu 1,06 Mrd. €. Auch B2C, Fintech und Biotech liegen beim 5- bis 29-Fachen; nur Deeptech bleibt bei etwa 1. `venture.js:85` | 🔬 (1–2 Läufe je Fall) | **Bleibt so** (Vorgabe: mit Startups darf man reich werden) |
| 1.2 ✅ | P1 | **Übernahmeangebot als Kurspumpe.** Angebot mit 80 % Prämie hebt den Kurs sofort um 75 %. Der Bieter darf direkt verkaufen und bekam 166–169 % des alten Werts (12 von 12 Versuchen). Kosten: nur 0,3 % des Angebots. Nötig sind 5 % Anteil und die Finanzierung zum Zeitpunkt des Angebots. `ma.js:78` | 🔬 | Übernahmen und Kurssprung bleiben. Nur der risikolose Sofortverkauf fällt weg: Bieter samt Holdings verkaufen erst nach dem Ergebnis; geplatzte Finanzierung kostet mehr |
| 1.3 ✅ | P1 | **Eigene Bankratings vorab ausnutzen.** Turbo kaufen, dann eigenes Kauf-Rating veröffentlichen: im Schnitt +34 % in 40 Minuten bei Hebel 20 (günstigster Fall: Research-Ruf 100, vorher Verkauf-Rating). `bank.js:188` | 🔬 | Bleibt als Manipulation möglich, aber mit Risiko: kleinere Kurswirkung, und die Aufsicht erkennt auch Hebelprodukte (Bußgeld, Rufverlust) |
| 1.4 ✅ | P1 | **Schuldenerlass durch Bankpleite.** Mit 200 Mio. € Kapital gab die eigene Bank 1,76 Mrd. € Organkredit zu 0 %. Geht sie pleite, entfällt der Kredit und das Geld bleibt. Die Pleite war im Test erzwungen. Startup-Kredite haben dieselbe Regel. `ploan.js:105`, `:249`, `vloan.js:99` | 🔬 / 📖 | Forderung geht an den Insolvenzverwalter; Organkredit höchstens 25 % des Kernkapitals und mindestens Leitzins |
| 1.5 ✅ | P1 | **Würfelspiel zahlt im Schnitt Gewinn.** Bei 50.000 € Einsatz +12,75 % je Wurf (bei 10.000 €: −4,4 %). Der Jackpot füllt sich immer wieder auf 1 Mio. € auf. `casino2.js:10`, `:53` | 🔬 | Jackpot nur aus Einsätzen speisen, kein kostenloser Sockel |
| 1.6 ✅ | P2 | Emissionsgebühren der Bank bis 25 % des Kernkapitals je Deal; Bankwert bis zum 2,8-Fachen des Kapitals. `bank.js:321` | 📖 | Quote und Bewertungsspanne senken |
| 1.7 ✅ | P3 | Aktivistenkampagne hat positiven Erwartungswert (rund +1,3 % auf die Position bei 20 % Anteil), der Start hebt den Kurs sofort. `activism.js` | 🔬 | Bleibt möglich; Kosten und Risiko leicht erhöhen |
| 1.8 ✅ | P2 | Vermögenssteuer nur auf das Verrechnungskonto. Festgeld und Gildenkasse umgehen sie; Geld in der Gildenkasse zählt gar nicht zum Vermögen, auch nicht für die Insolvenzhilfe (200.000 € je Woche). | 📖 | Gildeneinlage zum Vermögen zählen, Festgeld einbeziehen |
| 1.9 ✅ | P3 | 12-Monats-Festgeld (2,6 %) bringt auf höchster Stufe mehr, als Wertpapierkredit kostet (2,3 %). | 🔬 | Kreditzins immer über dem besten Festgeldzins |
| 1.10 ✅ | P3 | Immobilien: „Hochpreisig“ ist immer am besten (Wohnen 2,87 % gegen 2,38 % und 1,85 %); der angekündigte Leerstand fehlt. `prop.js:19` | 🔬 | Leerstand einbauen, Werte ausbalancieren |

## Paket 2 – Zu viele Anteile, umgehbare Grenzen

| Nr. | Prio | Fehler | Nachweis | Lösungsvorschlag |
|---|---|---|---|---|
| 2.1 ✅ | P1 | **35-%-Grenze gilt je Konto, nicht je Konzern.** Spieler plus 3 Holdings hielten nach 40 Tagen 100 % einer Aktie, Kurs ×4,7. `engine.js:751–771` | 🔬 | Tageslimit streichen. 35 % an der Börse bleiben, zählen aber für Spieler und Holdings zusammen; darüber per Paket oder Übernahme |
| 2.2 ✅ | P2 | **Rohstoffe, Krypto, ETFs und Anleihen haben keine Grenze.** In 20 Minuten ließen sich je 5 Bio. € kaufen: Dogefant +23.500 %, Cardion +17.500 %, Gold +2,7 %. `engine.js:763` | 🔬 | Kein Kauflimit. Bremse ist der Preis: Je größer der Kauf, desto teurer; Kursausschläge auf ein glaubwürdiges Maß begrenzen, übertriebene Kurse laufen langsam zurück |
| 2.3 ✅ | P1 | **Auktionen umgehen Grenze und Überweisungslimit.** 35 % einer Aktie gingen für 100 € an ein anderes Konto, das danach 70 % hielt. `auction.js:32`, `:56` | 🔬 | Preisband 80–120 %, Positionsgrenze beim Zuschlag, Handelsstopp beachten |
| 2.4 ✅ | P2 | Paketverkäufe erlauben das 0,3- bis 5-Fache des Kurses und prüfen keinen Handelsstopp. `ma.js:338`, `:384` | 📖 | Gleiches Preisband, Stopp prüfen |
| 2.8 ✅ | P1 | **Gestückelte Käufe brachten sicheren Gewinn** (beim Testen gefunden). In 40 Teilen kaufen, auf einmal verkaufen: bis +18 %, bei Aktien bis +7 %. | 🔬 | Die Kurswirkung hängt am Netto-Handel der letzten Zeit statt an der Zahl der Orders |
| 2.5 | – | Block-Desk ignoriert das Tageslimit. `broker.js` | 📖 | Entfällt, weil das Tageslimit gestrichen wird |
| 2.6 ✅ | P2 | Übernahme voll auf Wertpapierkredit möglich; im Test stand das Konto danach bei −11,4 Mrd. €. | 🔬 | Übernahmen auf Kredit bleiben; Kredit in eine Akquisitionsfinanzierung umwandeln, damit das Konto nicht sofort überzogen ist |
| 2.7 ✅ | P2 | Kartellamt prüft nur Markt- und Sektoranteil, nicht den Anteil an einem Unternehmen. `regulator.js` | 📖 | Meldeschwellen und Auflagen je Unternehmen |

## Paket 3 – Falsche Berechnungen und unfaire Regeln

| Nr. | Prio | Fehler | Nachweis | Lösungsvorschlag |
|---|---|---|---|---|
| 3.1 ✅ | P1 | **Wochenrendite rechnet Zuflüsse falsch.** Anzeige „−25.020 %“ nach Einzahlung. Ausnutzbar: Geld über den Wochenwechsel in der Gildenkasse parken, danach bringt 1 % Kursplus rund 90 Prozentpunkte in der Liga. `engine.js:596` | 🔬 👁 | Zeitgewichtete Rendite (`unitNav`) verwenden, die es schon gibt |
| 3.2 ✅ | P1 | **Gilden-Rauswurf kostet die Einlage.** Ein Mitglied mit 9 Mio. € in der Kasse kam nach dem Rauswurf nicht mehr an sein Geld; der Leiter kann es abheben. `guild.js` | 🔬 | Einlage bei Rauswurf und Austritt automatisch auszahlen |
| 3.3 ✅ | P2 | Gilden-Wochenziel „Einzahlen“ zählt dasselbe Geld bei jedem Ein- und Auszahlen neu. | 🔬 | Nur Nettoeinzahlungen zählen |
| 3.4 ✅ | P2 | Bankrang „Systembank“ ab 10 Mrd. € liegt unter „Großbank“ (150 Mrd. €) und wird übersprungen. `bank.js:37` | 📖 | Schwelle auf 1 Bio. € |
| 3.5 ✅ | P2 | Depot-Analyse: 77 Mrd. € Bitcoin gelten als „geringes Risiko, ±2 %“; Bank, Startup, Holding und Immobilien fehlen; Dollarwerte zählen als Euro. `wealth.js:152` | 🔬 👁 | Risikowerte je Klasse, alle Vermögensarten aufnehmen |
| 3.6 ✅ | P2 | Falsche Meldungen: Tageslimit erscheint als „Guthaben reichte nicht“, Blocktrade nennt 100 % statt 35 %. `engine.js:879` | 🔬 / 📖 | Echten Grund nennen (35-%-Grenze, Markttiefe oder Guthaben) |
| 3.7 ✅ | P2 | Realisierter Gewinn aus normalen Teilverkäufen fehlt in der Aktienansicht. | 🔬 | In `fillOrder` mitschreiben |
| 3.8 ✅ | P2 | Beträge auf altem Geldniveau: Startup ab 2.500 €, Startup-Kosten, „10-Bagger“ und „Passives Einkommen“ ab 10.000 €. | 📖 👁 | 10-Bagger und Passives Einkommen ×100; Startup-Beträge bleiben unverändert |
| 3.9 ✅ | P2 | Selten geht die Standard-Hausbank pleite und kostet gut die Hälfte des ungesicherten Guthabens (im Test sehr wahrscheinlich Ursache von −1,47 Mrd. €). Neue Spieler werden davor nicht gewarnt. `deposit.js:124` | 🔬 / 📖 | Deutliche Warnung, Vorlaufzeit |
| 3.10 ✅ | P3 | „Schlage den WELTIX“ schafft man bei fallenden Kursen mit reinem Bargeld. `season.js` | 🔬 | Mindestens 50 % investiert verlangen |
| 3.11 ✅ | P3 | Lagerkosten ziehen das Konto ins Minus, statt wie beschrieben Bestand zu verkaufen. `cmdx.js` | 📖 | Wie beschrieben umsetzen |

## Paket 4 – Oberfläche

| Nr. | Prio | Fehler | Nachweis | Lösungsvorschlag |
|---|---|---|---|---|
| 4.1 ✅ | P1 | **Kopfzeile überlappt** bei 1366 px, sobald man eine Bank hat: „Spiel“ liegt unter Uhrzeit und Status. `redesign.css:27` | 👁 | Uhr früher ausblenden, Menü verdichten |
| 4.2 ✅ | P1 | **Depot am Handy ohne Namen:** Bei großen Beträgen bleibt vom Wertpapier nur „B“. | 👁 | Beträge kürzen („76,8 Mrd. €“), Name behält Mindestbreite |
| 4.3 ✅ | P1 | **Abgeschnittene Beträge** in den Kennzahlen, am Handy schon beim Startkapital („1.000.000,00…“), bei Milliarden auch am Desktop. `index.html:160` | 👁 | Ab 1 Mio. € Kurzform, voller Wert beim Antippen |
| 4.4 ✅ | P2 | Handy: Mit großer Schrift ist die Seite breiter als der Bildschirm (453 statt 390 px). | 👁 | Kopfzeile umbrechen |
| 4.5 ✅ | P2 | Tippen auf den eigenen Namen meldet sofort ab; am Handy ist „Abmelden“ zudem abgeschnitten. | 👁 📖 | Kontomenü mit eigenem Abmelden-Eintrag |
| 4.6 ✅ | P2 | „Nächste Stufe: Mogul – noch 0 €“, obwohl 15 Erfolge fehlen. `home.js:78` | 👁 | Fehlende Bedingung nennen |
| 4.7 ✅ | P2 | „Aktiver Trader ab 25.000 €“, richtig sind 2,5 Mio. €. `home.js:166` | 👁 | Wert aus den Stufendaten lesen |
| 4.8 ✅ | P2 | Interner Name „cmd“ statt „Rohstoffe & Krypto“ in der Aufteilung. `wealth.js:162` | 👁 | Bezeichnung ergänzen |
| 4.9 ✅ | P2 | Viele sehr kleine Tippflächen am Handy (unter 28 px): Pulse 146, News 113, Ventures 81. | 👁 | Mindestens 40 px Trefferfläche |
| 4.10 ✅ | P3 | Diagrammachse zeigt mehrmals denselben Wert („1,09 Bio.“ dreimal). `chart.js` | 👁 | Nachkommastellen an die Spanne anpassen |
| 4.11 ✅ | P3 | Uneinheitliche Gestaltung (Karten mit hartem Schatten nur im Spielbereich), „Sicherungsfonds Ziel 0 €“, doppelte Wörter bei Bankreglern („Einlagenzins … Einlagenzins“). | 👁 | Vereinheitlichen |
| 4.12 ✅ | P3 | Verweise auf Lizenzen uneinheitlich, Suchfeld unter „Spieler“ ohne Beschriftung für Vorleseprogramme. | 📖 👁 | Texte und Beschriftung anpassen |

## Paket 5 – Sicherheit und Aufräumen

| Nr. | Prio | Fehler | Nachweis | Lösungsvorschlag |
|---|---|---|---|---|
| 5.1 ✅ | P2 | Admin ist, wer den Namen aus `wrangler.jsonc` trägt. Ist er noch frei, wird der erste Registrierte mit Einladungscode Admin. | 📖 | Namen reservieren oder Admin an die Konto-ID binden |
| 5.2 ✅ | P2 | 8 falsche Passwörter sperren den Namen für 10 Minuten; damit lassen sich andere aussperren. `worker.js:757` | 📖 | Sperre je Name und Verbindung |
| 5.3 ✅ | P3 | README nennt alte Werte (Startkapital 10.000 € u. a.), `wrangler6.log` liegt im Repo. | 📖 | Aktualisieren, Datei entfernen |
| 5.4 ✅ | P3 | Keine automatischen Tests. | 📖 | Die Prüfungen dieses Plans als Testskript übernehmen |

## Geprüft und in Ordnung

- Kurse hochkaufen und über Turbos verdienen: endet immer im Minus (16 Varianten).
- Stop-Loss verkauft auch große Positionen vollständig; keine ungültigen Kurse bei 192 Werten.
- Keine Konsolenfehler in den geöffneten Ansichten (Desktop und Handy, leeres und gefülltes Konto).
- Aktienmarkt insgesamt plausibel: drei Testjahre mit +39 %, −23 % und +12 %.

## Noch nicht geprüft

- Nicht vollständig gelesen: Teile von `venture.js`, `holding.js`, `perks.js`, `pulse.js` und `issuers.js`, außerdem Ereignisse, Krisen, Makro, Politik, Ratings, Minispiel und ein Großteil des Oberflächencodes.
- Kauf- und Verkaufsdialoge wurden nicht durchgeklickt (Börse war geschlossen); Safari, Firefox und die Laufzeit bei Cloudflare sind ungetestet.

## Vorgaben des Auftraggebers (22.12.2026)

- Mit Startups reich zu werden ist in Ordnung.
- Übernahmen sollen möglich sein.
- Kein Tageslimit für Aktienkäufe. Etwas Marktmanipulation gehört zum Spaß.
- Alles soll einigermaßen ausbalanciert sein. Leitlinie: Manipulation darf sich lohnen, muss aber Risiko haben. Geschlossen wird, was sicheren Gewinn ohne Risiko bringt.

## Annahmen (gelten, wenn nichts anderes gesagt wird)

- 35 % je Unternehmen an der Börse, Holdings mitgezählt; mehr per Paket oder Übernahme.
- Bestehende Vermögen und Positionen bleiben unangetastet.

## Reihenfolge

1. Sichere Gewinne ohne Risiko und unfaire Regeln: 1.2–1.5, 2.1, 2.3, 3.1, 3.2
2. Markt ohne Tageslimit ausbalancieren: 2.2, mit Vorher-nachher-Simulation
3. Oberfläche: 4.1–4.9
4. Übrige P2, danach P3
