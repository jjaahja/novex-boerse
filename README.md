# NOVEX Börse – Börsenspiel für Freunde auf Cloudflare

Ein gemeinsamer, in Echtzeit laufender Markt mit erfundenen Unternehmen (Mvidia, Pear, Tesler …) und echten Rohstoffen. Alle Spieler handeln an denselben Kursen, und große Orders bewegen den Markt für alle (Square-Root-Gesetz der Marktwirkung).

| Anlageklasse | Produkte |
|---|---|
| Aktien | 138, davon 24 im Leitindex WELTIX 24, aus zwölf Branchen; 34 Small Caps unter 2 Mrd. € und 21 Mid Caps bis 10 Mrd. € Börsenwert |
| Anleihen | 15, Staaten und Unternehmen von AAA bis B-, darunter eine Nullkupon-Anleihe |
| ETFs & ETCs | 12, darunter Gold-, Silber- und Öl-ETCs, ein Rohstoffkorb und ein Small-&-Mid-Cap-ETF |
| Fonds | 7 mit Ausgabeaufschlag, Abrechnung zum NAV |
| Devisen | 7 Währungspaare |
| Rohstoffe | Gold, Silber, Brent-Öl, Erdgas, Kupfer, Weizen (in US-Dollar) |
| Hebelprodukte | Turbos (Knock-out), Faktor-Zertifikate, Optionsscheine, CFDs auf Index, Aktien, Devisen und Rohstoffe |

## Was der Markt alles kann

- **Neobroker-Oberfläche:** Übersicht, Markt, News, Konto, Fortschritt. Hell und dunkel, für Handy und Desktop. Jede Kennzahl hat ein ⓘ mit einer Erklärung in Alltagssprache.
  - Gestaltung „Broker 2.0“: warmes Grau, Zahlen in Geist Mono, eine Kennfarbe je Spielsystem (Markt, Ventures, Makro, Pulse, Bank).
  - Bewegte Zahlen: Kurse blinken bei Änderungen kurz grün oder rot, Depot-Zeilen sind nach Tagesperformance getönt, der Gesamtwert zählt bei größeren Sprüngen hoch, ein Live-Punkt zeigt die offene Börse.
  - Marktstimmung: Fläche, Kopflinie und Gesamtwert färben sich nach deinem Börsentag (ab ±0,3 %). Ventures zeigt Fortschritt-Chips.
  - Zahlenfelder: Eingaben bleiben beim Kurstakt samt Fokus und Cursor stehen. Große Beträge gehen auch in Kurzform („250k“, „2,5 Mio.“, „3 Mrd.“, „1 Bio.“, „1.000“ = tausend); unter dem Feld steht, wie die Zahl gelesen wird. Jede Aktion mit eingegebener Zahl zeigt vorher einmal einen Prüfschritt mit allen Werten.
  - Befehlspalette (Strg/⌘ + K oder „/“, auf dem Handy die Lupe): springt zu Ansichten und Wertpapieren und versteht „kaufe 10 mvda“ (öffnet das Order-Sheet mit der Menge).
  - Wischen zum Kaufen/Verkaufen: Im Prüfschritt bestätigt ein Wisch nach rechts die Order (Tastatur: Pfeil rechts oder Enter).
  - Chart-Zeitreise: Beim Überfahren zeigt der Kurschart, was 1.000 € zu diesem Zeitpunkt heute wert wären; gedrückt halten und ziehen misst die Veränderung zwischen zwei Zeitpunkten.
  - Merkliste: Wertpapiere auf der Detailseite mit ☆ merken (höchstens 60, mit dem Konto gespeichert, auf allen Geräten gleich). Sichtbar in der Übersicht und unter Markt → Merkliste.
  - Übersicht „Gesamt / Nur Portfolio“ (sobald ein Startup oder eine Bank existiert): Vermögen, Tages- und Gesamtrendite und Verlauf nur für das private Portfolio. Eigene zeitgewichtete Anteilsrechnung – Geld zwischen Privatvermögen und Startup/Bank (Gründung, Einlagen, Gründergehalt, Secondary, Exit, Bank-Dividende) zählt als Ein-/Auszahlung, nicht als Gewinn. Bei bestehenden Konten mit Startup oder Bank beginnt die Messung mit dem Update.
  - Markt-Screener (Markt → „Filter“): je Anlageklasse Kennzahlen mit Min/Max (Aktien: Börsenwert, KGV, Dividendenrendite, Umsatzwachstum, Beta, Volatilität, Wertentwicklung heute/1 Monat/1 Jahr, Abstand zum 52-Wochen-Hoch; Anleihen: Rendite, Kupon, Restlaufzeit, Duration; ETFs/Fonds: Kosten, Ausgabeaufschlag; Devisen: Zinsdifferenz) und Kategorien (Branche, Index, Heimatmarkt, Spieler-AGs, Bonität, Emittent, Fondsart, ETF/ETC). Vorlagen wie „Dividendenstars“, „Günstig bewertet“, „Defensiv“ oder „Hohe Rendite“, Sortierung nach jeder Kennzahl (auf- oder absteigend), Trefferzahl; die Heatmap zeigt nur die gefilterten Aktien. Filter und Sortierung merkt sich der Browser je Klasse. Läuft komplett im Browser – keine zusätzlichen Anfragen.
  - Markt-Heatmap (Markt → Aktien → Heatmap): Fläche = Börsenwert, Farbe = Tagesveränderung, nach Branchen gruppiert. Je Takt werden nur Farben gesetzt, spürbare Sprünge leuchten kurz auf.
  - Fabrik-Bauplatz: Kapazitätsmodelle zeigen ihre Ausbaustufen als Grundstücke (gebaut, im Bau mit Fortschritt, geplant) samt Auslastung.
  - Erfolgs-Moment: Aufstieg oder Allzeithoch lösen einmal kurz Konfetti aus (1,6 s, nicht bei reduzierter Bewegung).
  - Orderbuch im Order-Sheet: Geld- und Briefseite als Tiefenbalken aus der Preisfunktion des Spiels; deine Menge bzw. dein Limit wird im Buch markiert.
  - Nachrichten-Pins im Kurschart: Meldungen mit Kurswirkung als Punkte (Farbe = Richtung, Größe = Stärke), Schlagzeile im Tooltip.
  - Makro-Cockpit: Zeiger für Leitzins, Inflation und Marktphase plus Markterwartung zum nächsten Zinsentscheid.
  - News → Strahl: der Börsentag als Zeitstrahl der Meldungen mit Kurswirkung, Filter „Nur mein Depot“.
  - Pulse → Deine Calls live: Wirkung jedes offenen Calls seit dem Posten als Balken.
  - Pulse-Calls mit Handelszeitraum (1–20 Tage): gewertet am Ende des Zeitraums oder beim früheren Ausstieg zum Ausstiegskurs; Pump & Dump nur noch im ersten Teil des Zeitraums. Verlauf der Glaubwürdigkeit mit Grund im Profil, Hinweise bei jedem Abzug; Ankündigungen lassen sich auch per Hebelprodukt einlösen.
  - Launch-Tipp: Gründer kündigen ein offenes Release den anderen Startup-Spielern an; wer mitgeht, shortet den Ziel-Rivalen (max. 10 % des Vermögens) und gibt 10–30 % des Gewinns an den Gründer ab. Abrechnung direkt nach dem Launch, vorzeitiges Schließen möglich; das Teilen erhöht den Compliance-Wert.
  - Tab „Spieler“: öffentliche Kennzahlen aller Mitspieler (Vermögen, Woche, Gesamtrendite, Stufe, Erfolge, Lizenz, Liga-Siege, Startup mit Phase bzw. Börsenkurs, Pulse-Glaubwürdigkeit), sortier- und durchsuchbar; Daten kommen mit der Rangliste, ohne zusätzliche Anfragen.
  - Hebelprodukte zeigen den echten Verkaufswert (inkl. Spanne und Kursbewegung des Basiswerts beim Schließen) statt des Mittelkurs-Werts; die Kauf-Vorschau zeigt, was ein sofortiger Wiederverkauf bringen würde.
  - Turbos mit großem Hebel günstiger: Ab Hebel 50 sinkt die Emittenten-Spanne mit dem Hebel, und die Absicherung bewegt den Basiswert schwächer (Rundreise bei Hebel 500 z. B. −8 % statt −30 %).
  - Ventures: Runway-Uhr in der Prognose; mehrere offene Entscheidungen als wischbarer Stapel.
  - Handy: Kaufen/Verkaufen fest im Daumenbereich, in der Detailansicht seitlich zum nächsten Depotwert wischen, kurzes Vibrieren bei Ausführung (wo verfügbar).
  - Sparmodus (Fortschritt → Darstellung): zeichnet nur alle 15 statt 5 Sekunden, ohne Sparklines und Blinker; „Automatisch“ folgt der Datensparen-Einstellung des Browsers.
  - Gesamtdesign „Broker Plus“: Jedes Spielsystem (Markt, Ventures, Bank, Makro, Pulse) tönt Kopfband, aktiven Reiter und Umschalter in seiner Kennfarbe.
  - Fallblatt-Zahl: Nettovermögen und Kurs in der Detailansicht als Klapptafeln; je Takt klappen nur die Ziffern um, die sich ändern (eine kurze transform-Animation).
  - Spielbrett-Stil nur für Fortschritt und Erfolge: Konturen, harte Schatten, gestreifte Fortschrittsbalken; Stufen- und Rekordmeldungen in Gelb.
  - Profi-Modus (Fortschritt → Darstellung oder Befehlspalette): dichter, Mono-Beschriftung, Bernstein als Signalfarbe, Tastenkürzel 1–8 (Ansichten), B/S (Kaufen/Verkaufen), H (Heatmap).
  - Alles davon rechnet nur im Browser: keine zusätzlichen Anfragen, WebSocket-Felder oder Speicherzugriffe beim Worker.
  - Alles läuft im Browser mit den vorhandenen Daten, ohne zusätzliche Server-Anfragen. Animationen nutzen nur transform/opacity und sind bei „Bewegung reduzieren“ aus.
- **Warum bewegt sich der Kurs?** Jede Aktie zeigt den Grund ihrer Bewegung, z. B. „+6,4 % nach starken Q3-Zahlen“.
- **Quartalszahlen:** Jedes Unternehmen berichtet vierteljährlich (Umsatz, Gewinn je Aktie, Marge, Ausblick) gegen die Erwartung der Analysten. Übertroffen, getroffen oder verfehlt bewegt Kurs und Umsatz. Mit Terminkalender und Balkendiagramm Erwartung gegen Ergebnis.
- **Nachrichten** filterbar nach Mein Portfolio, Quartalszahlen, Makro & Zentralbank, Sektoren, Gerüchten (unbestätigt, mit späterer Auflösung).
- **Wirtschaftszyklen:** Bullenmarkt, Seitwärtsphase, Inflation, Zinswende, Rezession, Erholung. Die Zentralbank entscheidet alle sechs Wochen über den Leitzins, monatlich kommen Inflationsdaten.
- **Geld-System:** Verrechnungskonto mit Zinsen zum Leitzins (täglich berechnet, monatlich gutgeschrieben, bis 10 Mio. €), Festgeld, Fremdwährungskonten (USD, CHF, GBP) mit schwankenden Kursen, Sparpläne, automatische Dividenden-Wiederanlage, Wertpapierkredit mit Risikoanzeige und Zwangsverkauf bei Unterdeckung. Jede Buchung steht im Geldfluss.
- **Stufen:** Kleinanleger → Aktiver Trader → Fondsmanager → Investor → Finanz-Tycoon. Jede Stufe schaltet Werkzeuge, Festgeld-Laufzeiten, Kreditrahmen und niedrigere Gebühren frei.
- **Großaktionär:** Ab 1 %, 5 % und 25 % eines Unternehmens gibt es Vorteile (Analystentendenz, Dividendenbonus).
- **Makro-Dashboard:** BIP, Arbeitslosigkeit, Konsumklima, Geldmenge, Ölpreis, Inflationstrend, Staatsschulden. Alles hängt kausal zusammen und wirkt über Branchen-Sensitivitäten (Zins, Inflation, Konjunktur, Zölle) auf die Kurse. Die Zentralbank folgt der Taylor-Regel, Devisen reagieren auf Zinsdifferenzen und Zölle.
- **Politik & Zölle:** Strafzölle und Gegenzölle, Handelsabkommen, Konjunkturpakete, Steuerreform, Deregulierung, Kartellverfahren, Exportverbote, Verteidigungsetats. Jede Maßnahme kündigt sich vorher an (Gerücht → Gesetzentwurf → Entscheidung) und zeigt eine Markt-Wahrscheinlichkeit. Zölle drücken die Margen in den nächsten Quartalszahlen.
- **Wertpapierkredit:** Beleihungsquote je Anlage (Staatsanleihen 85 %, breite ETFs 70 %, Blue Chips 55 %, Nebenwerte 0–25 %). Dazu ein Live-Monitor mit Auslastung und Puffer. Beim Margin Call bleiben 4 Handelsstunden Frist, danach folgt eine Teil-Liquidation. Den Unternehmenskredit gibt es nach Bonität.
- **Übernahmen:**
  - Ab 5 % kannst du ein Übernahmeangebot mit Prämie abgeben, finanziert aus Cash, Wertpapierkredit und LBO-Kredit.
  - Mit 100 % der Aktien übernimmst du das Unternehmen direkt zum aktuellen Kurs, ohne Angebot.
  - **Aktionärsstruktur:** Aktien, die Mitspieler, Holdings oder Spielerbanken (Pfandaktien) halten, sind über die Börse nicht zu haben. Hält jemand 25 %, kaufst du an der Börse höchstens die übrigen 75 %. Die Detailansicht zeigt alle Spieler-Aktionäre und den Streubesitz.
  - **Stimmrechtsmitteilungen:** Wer 3, 5, 10, 25, 50 oder 75 % über- oder unterschreitet, erscheint im Newsfeed.
  - **Paketverhandlung:** Aus der Aktionärsstruktur heraus bietest du einem Mitspieler an, ein Paket zu kaufen oder zu verkaufen (Stückzahl, Preis je Aktie zwischen 80 und 120 % des Kurses). Die Gegenseite nimmt an, lehnt ab oder macht ein Gegenangebot – bis zu sechs Runden, je 3 Handelstage gültig, höchstens 3 eigene Angebote gleichzeitig. Die Übertragung läuft außerbörslich ohne Kurseffekt (0,1 % Abwicklungsgebühr für den Käufer). Ein laufendes Übernahmeangebot des Käufers wird auf einen höheren Paketpreis nachgebessert.
  - **Mindestpreis (wie im WpÜG):** Ein Übernahmeangebot muss mindestens den 3-Monats-Durchschnittskurs und den höchsten Paketpreis der letzten 6 Monate bieten.
  - **Andienen:** Läuft ein Angebot, entscheiden Mitspieler-Aktionäre unter „Unternehmen → Angebote & Pakete“ (oder in der Detailansicht), ob und wie viel sie andienen – ohne Antwort behalten sie ihre Aktien. Pfandaktien einer Spielerbank werden automatisch zum Angebotspreis verwertet.
  - **Ergebnis:** Erfolg ab 50,1 % (eigene + angediente + annehmender Streubesitz). Der Streubesitz wird abgefunden, angediente Aktien gekauft. Halten danach keine Mitspieler mehr Aktien, geht das Unternehmen von der Börse. Sonst bleibt die Aktie notiert, der Bieter ist Mehrheitsaktionär („beherrscht von …“), der LBO-Teil läuft als Akquisitionskredit beim Bieter. Von der Börse nehmen lässt es sich erst, wenn er alle Aktien hält (über Pakete).
  - Unter „Unternehmen“ führst du es mit Strategien (Kosten senken, F&E-Offensive, Preise erhöhen, Sonderdividende) und steuerst es:
    - **Ausrichtung** (einmal je Quartal): Wachstum (+2 Punkte Wachstum, −1 Punkt Marge), Balance oder Cashflow (+1 Punkt Marge, −1,5 Punkte Wachstum).
    - **Ausschüttungsquote** 0–100 %: Der Rest tilgt Schulden (bei Zinsdeckung unter 3×) oder bleibt in der Firmenkasse (verzinst, zählt zum Eigenkapitalwert) und gibt etwas Wachstum.
    - **Wachstumsprojekte:** Auslandsexpansion (8 % des Umsatzes, mit 70 % Chance 1,5 Jahre +4 Punkte Wachstum), Zukauf/Bolt-on (Umsatz +15 %, Kaufpreis zum eigenen Multiple, 20 % Risiko ausbleibender Synergien), Digitalisierung (4 % des Umsatzes über zwei Quartale, danach Marge +2,5 Punkte). Kosten aus der Firmenkasse, der Rest über Schulden (höchstens 6 × EBIT).
    - **Management & Umbau:** CEO austauschen (1 % des Umsatzes, alle 4 Quartale; Sanierer, Wachstumstreiber, Stratege oder mit 15 % ein Fehlgriff), Carve-out (20 % des Geschäfts verkaufen, anteilige Tilgung, Rest an dich, ab dem zweiten Quartal, alle 4 Quartale).
    - **Finanzierung:** Schulden aus eigenem Guthaben tilgen, Kapital in die Firmenkasse einlegen, Kasse entnehmen, Refinanzieren ab 3× Zinsdeckung (Zinsaufschlag −1,5 Punkte, mindestens 1,5 %, 1 % Gebühr, alle 4 Quartale).
  - Später bringst du es per Börsengang zurück an die Börse.
  - Über 30 Nebenwerte (Börsenwert 0,4 bis 2 Mrd. €) sind realistische erste Ziele, mittelgroße Firmen (2 bis 10 Mrd. €) das nächste Kaliber.
- **Holdings** (Endgame, Ansicht „Holdings“):
  - Eigene Gesellschaft mit eigenem Depot. Sie kauft und verkauft Wertpapiere in ihrem Namen und kassiert Dividenden, Kupons und Zinsen. Gehandelt wird im normalen Order-Sheet, dort wählst du oben das Depot („Privat“ oder die Holding).
  - Gründung nur mit Stufe Börsenlegende, mindestens einer übernommenen Firma und einem börsennotierten Startup oder einer eigenen Bank.
  - Mindestkapital 10 Mrd. € liquides Kapital. Als liquide zählt nur freies Euro-Guthaben, also keine Wertpapiere, kein Kredit, kein Festgeld, keine Fremdwährung, keine Firmen- oder Startupwerte.
  - Gründungsgebühr 250 Mio. €, für jede weitere Holding doppelt so viel. Höchstens 3 Holdings, 4 Wochen Abstand zwischen zwei Gründungen.
  - Laufende Kosten: 0,1 % des Eigenkapitals je Monat. Entnahmen und Auflösung kosten 2 % Ausschüttungsgebühr. Unter 5 Mrd. € Eigenkapital darf die Holding nur noch verkaufen.
  - Holdings zählen nicht als Spieler (keine Rangliste, Liga, Stufen oder Erfolge). Dein Anteil zählt mit dem Eigenkapitalwert zu deinem Vermögen; Einlagen und Entnahmen verändern die Rendite nicht, nur die Gebühren.
  - Einbringen: Wertpapiere (auch Teilmengen, Einstand und Lock-up wandern mit), übernommene Firmen, dein privates Startup und deine Bank – ohne Gebühr und ohne Kursbewegung. Zurückholen kostet 2 % vom aktuellen Wert, bezahlt aus dem Guthaben der Holding.
  - Startup und Bank steuerst du weiter selbst. Gründergehalt, Secondary- und Exit-Erlöse, Einlagen und Bankdividenden laufen über die Holding; ein Börsengang legt die Gründeraktien in ihr Depot.
  - Mit „Als Holding handeln“ gibt die Holding Übernahmeangebote ab (eigene 5 %, Finanzierung aus ihrem Guthaben plus LBO-Kredit, kein Wertpapierkredit), stimmt ab, legt Strategien fest und bringt Firmen an die Börse.
  - Steuervorteil: Gewinne eigener Firmen versteuert die Holding mit 15 % statt 25 %. Die Kartellgrenze (40 % Sektorumsatz) gilt für den ganzen Konzern aus Spieler und Holdings.
  - Kredite: Die Holding hat einen eigenen Wertpapierkredit (1 % Zinsaufschlag) mit Margin Call und kann Unternehmenskredite nach Bonität aufnehmen.
  - Beschränkte Haftung: Wird die Holding überschuldet, verwertet der Insolvenzverwalter alles (Wertpapiere −10 %, Firmen, Startup und Bank −30 %). Startup und Bank fallen an dich zurück, ihren Verwertungswert zahlst du in die Masse. Den Fehlbetrag trägt die Zentralbankreserve – außer die EK-Quote (Eigenkapital ÷ Bruttovermögen) lag zum letzten Monatsstichtag unter 20 %: Dann haftest du persönlich (Durchgriff). Danach vier Wochen Gründungssperre und ein Jahr Ratingmalus.
  - Mitgesellschafter: Der Geschäftsführer lädt Spieler mit einem Betrag ein (ab 1 Mio. €, eine Woche gültig). Wer annimmt, zahlt ein und erhält Anteile zum aktuellen Eigenkapitalwert – niemand wird verwässert. Jeder Gesellschafter darf zum Eigenkapitalwert nachlegen. Geschäftsführer ist immer der größte Gesellschafter. Austritt gegen Abfindung zum Eigenkapitalwert minus 5 % (bleiben in der Holding), sofern die Holding genug freies Guthaben hat. Höchstens 10 Gesellschafter.
  - Tochter-Holdings: Mit „Gründen aus“ gründet eine Holding eine Tochter (bis 3 Ebenen). Kapital und Gebühr kommen aus der Mutter, die Hürden gelten für dich und Töchter zählen zu deinen 3 Holdings. Wertpapiere und Firmen lassen sich zwischen Mutter und Tochter verschieben. Bei einem Durchgriff haftet zuerst die Mutter; eine insolvente Mutter verwertet ihre Töchter mit.
  - Börsengang: ab 250 Mio. € Eigenkapital, vier Wochen nach der Gründung und mit EK-Quote über 20 %. Alle Gesellschafter erhalten Aktien nach Anteil (60 Handelstage Lock-up), 10–40 % neue Aktien bringen frisches Kapital (Abschlag 0–15 % auf das Eigenkapital je Aktie, 3 % Emissionsgebühr). Danach führt die Holding, wer (auch über eigene Holdings) die meisten Aktien hält; der Kurs wird täglich zum Eigenkapital je Aktie gezogen. Keine Übernahmeangebote, Abstimmungen, Einlagen, Entnahmen oder Auflösung mehr; die Holding handelt nicht mit eigenen Aktien. Bei einer Insolvenz erhalten die Aktionäre einen etwaigen Restwert, die Aktie wird eingestellt.
  - Entfernt der Betreiber einen Spieler (Löschen oder Zurücksetzen), verschwinden nur Holdings, die ihm allein gehören (samt Töchtern). An gemeinsamen Holdings wird sein Anteil zum Eigenkapitalwert an die Zentralbank abgefunden, soweit das freie Guthaben reicht; die übrigen Gesellschafter behalten ihren Wert, und der größte von ihnen wird Geschäftsführer. Bei einer börsennotierten Holding übernimmt der größte verbleibende Aktionär.
- **Absicherung & Auto-Orders:** Stop-Loss, Take-Profit und Trailing-Stop lassen sich nachträglich für Aktien, ETFs, Anleihen, Hebelprodukte und Fremdwährung einrichten. Teilmengen und OCO sind möglich. Zielkurs, Abstand und erwarteter Gewinn sind live verknüpft, die Linien erscheinen im Chart.
- **NOVEX Pulse – Social Feed der Börse:**
  - Strukturierte Posts (max. 240 Zeichen): Aktie, Haltung (Bullish, Bearish, Beobachte), optional „Position verifizieren“ (echter Positionswert als Badge) und „Investitionsabsicht ankündigen“. Eigene Ansicht „Pulse“ und ein Abschnitt in jeder Aktien-Detailansicht.
  - Interaktionen: Likes und Dislikes (auch auf Kommentare), flache Antworten (max. 10 je Post, 2 sichtbar), Zitieren, Bearbeiten (still im Korrekturfenster, danach „Bearbeitet“ mit Originaltext; Haltung nachträglich drehen kostet Glaubwürdigkeit und zählt nicht rückwirkend) und Zurückziehen. „Ratio'd“ bei mehr als 2:1 Dislikes. „Seit Call“-Performance je Post.
  - Folgen: Spieler, 8 persistente Sim-Trader, Fonds und Medien. Profil mit Followern, Trefferquote, Top-Position, Startup und „Folgt dir“. Filter Alle, Folge ich, Meine Posts, Whales & News, Sortierung Neueste/Top. Sim-Trader folgen nach mehreren Likes zurück und reagieren auf Dislikes als Rivalen. Interaktionsliste (letzte 20) mit Zähler am Pulse-Tab.
  - Fame-Stufen nach Followern: Retail-Rookie, Rising FinFluencer (1.000), Market Voice (10.000), Alpha-Caller (100.000), FinTwit-Ikone (1 Mio.). Follower kommen durch Treffer-Calls, Engagement, virale Posts und Startup-Erfolge; Fehl-Calls (−10 %), Ratios und Pump & Dump kosten sie. Gute Calls (≈ 65 % Treffer) erreichen Market Voice nach etwa einem Monat, die Million nach rund vier Monaten.
  - Fame-Vorteile: Kurswirkung = Kapital × Reichweite, im Startup −4 % Kundenkosten, +2 % VC-Bewertung und +4 Pkt. IPO-Nachfrage je Stufe, ab Market Voice wöchentliches Creator-Einkommen. Nebenwirkungen ab Alpha-Caller: Hater, Parodie-Account, Short-Seller.
  - Whale-Effekt: Market Clout wächst mit dem Nettovermögen (inkl. Startup) und der Reichweite. Ohne Follower wirkt Kapital gedämpft; ab einigen Millionen und einer echten Community bist du ein Market Mover. Kurswirkung: Overshoot nach etwa 30 Minuten, danach klingt sie ab (nur transient). Angekündigte Orders preist der Markt sofort teilweise ein – die eigene Order wird teurer.
  - Glaubwürdigkeit (Start 60 %): Calls werden nach 5 Tagen ausgewertet; Treffer bringen Glaubwürdigkeit und Follower.
  - Pump & Dump: Wer kurz nach einem Hype-Post in die eigene Rally verkauft, wird von NPCs entlarvt, verliert Glaubwürdigkeit und landet bei der Finanzaufsicht (Bußgeld, Handelsstopp, Postingsperre).
  - NPCs (Fonds, Retail-Trader, Medien, CEOs/Analysten) reagieren nur auf Ereignisse: große Kursbewegungen, Makro-News, Börsengänge und Durchbrüche von Spieler-Firmen, Posts mit hohem Clout, Bear-Posts gegen ihre Firma.
- **Benachrichtigungen:**
  - Glocke mit Verlauf der letzten 30 Ereignisse, die ohne eigenes Zutun passieren: Margin Calls, Notverkäufe, Knock-outs, Zwangsschließungen, ausgeführte Limit- und Stop-Orders, Dividenden, Kupons, neue Startup-Entscheidungen.
  - Frühwarnungen: Kredit über 90 % des Beleihungswerts, Turbo weniger als 3 % vor der Knock-out-Schwelle, CFD mit 30 % Margin-Verlust, noch 1 Handelsstunde bis zum Ende eines Margin Calls.
  - Nach dem Login: Zusammenfassung „Während du weg warst“, bei Risiko-Meldungen öffnet sich der Verlauf automatisch. Ungelesene Meldungen stehen auch im Tab-Titel.
  - Optional Systembenachrichtigungen des Browsers (Nur Risiko oder Alles), solange NOVEX im Hintergrund offen ist. Mit offenem Kredit oder Hebelprodukten bleibt die Verbindung dann bis zu 30 statt 2 Minuten aktiv. Bei geschlossener Seite ruht die Simulation für dich und holt beim nächsten Besuch nach.
- **Ventures – eigenes Startup:**
  - Gründung ab 2.500 € in sechs Geschäftsmodellen: SaaS, B2C-Plattform, Fintech, DeepTech, CleanTech, Biotech. Hyperscaling ist nur bei digitalen Modellen möglich, physische wachsen über CapEx und Patente.
  - Autopilot im Tagesgeschäft: Umsatz, Kosten und Kunden laufen stündlich in 14 Teilschritten über den Handelstag (Reglerwechsel wirken innerhalb einer Stunde), Projekte, Fokus und Ereignisse einmal je Handelstag zur Eröffnung. Board-Meeting jedes Startup-Quartal (eine Woche, rund um den Börsengang langsamer), ruhige Entscheidungs-Inbox.
  - Phasen: Traction ab 100.000 € ARR, Scale-Up ab 10 Mio. €, börsenreif ab 60 Mio. € (je nach Modell und Fokusbaum weniger) und 4 Quartalen – geprüft beim Board-Meeting, bei Unterschreiten droht der Rückfall. Der Startup-Kopf zeigt den Fortschritt zur nächsten Phase.
  - Unit Economics: CAC, LTV, Churn, Product-Market Fit, Burn, Runway. Die PMF-Kachel zeigt Ziel, Richtung und Haupttreiber (Decke aus dem Fokusbaum, Produktqualität oder zu wenig F&E).
  - Strategy War Room: Regler für Vertrieb, F&E, Effizienz, Preisniveau und Gründergehalt plus Schnellwahl (Freemium, Enterprise, Marge). Die Prognose-Bandbreiten (ARR-Wachstum, Burn, Runway, PMF, Qualität, Marktanteil) rechnet der Browser live; erst „Kurs setzen“ schickt eine Aktion.
  - Prognose-Genauigkeit als Hebel: Garage ±30 %, ab Traction ±16–18 %, ein CFO halbiert die Abweichung, Hyperscaling +10 Punkte. Die echten Quartale streuen in dieser Spanne. Board-Berichte zeigen Plan vs. Ist samt Wachstum zum Vorquartal; als verfehlt bzw. übertroffen gilt der Plan erst außerhalb des Korridors (mit Begründung). Der Plan ist eine reine Prognose ohne Spielwirkung (Board-Stimmung, Autorität und Mandat hängen am echten Wachstum) und wird nach Reglerwechseln und Einlagen neu berechnet. Nach dem Börsengang entscheidet der Guidance-Puffer über Beat oder Miss.
  - Drei Bereiche: Cockpit & Produkt · Markt & Rivalen · Team, Cap Table & Finanzen. Fokus-Leiste (max. 6 + 2 je weiterem Projekt-Slot, Aufladung +2 + 0,5 je weiterem Slot) bezahlt sofortige Züge; ein Hinweis zeigt den nächsten sinnvollen Schritt.
  - Fokusbaum: radialer Baum mit vier Bereichen – drei je Geschäftsmodell (z. B. SaaS: Produkt, Go-to-Market, Infrastruktur; Biotech: Pipeline, Klinik & Zulassung, Kommerzialisierung) plus „Organisation & Kapital“ – mit je 12 Projekten bis Tiefe 6. Projekte haben Voraussetzungen, auch über Querverbindungen in andere Bereiche (gestrichelt), an Gabelungen schließt die Wahl den anderen Weg aus (teuer umbaubar). „Sauber“ oder „MVP“ (Tech Debt). Der Kunden-Radar aus Makro und Politik belohnt passende Entwicklungen; die ersten drei gelaunchten Produkt-Projekte heben die PMF-Decke um je 17 Punkte, jedes weitere aktive Projekt um 1,5 und jede weitere aktive Stufe die Abschlussquote um 1,5 % (bis 30).
  - Product-Market Fit im Cockpit: aktueller PMF, Ziel und Decke als Balken, Tempo je Tag, Engpass (F&E-Reife oder Decke, mit fehlender F&E-Summe), Qualitätsabschlag, Zusammensetzung der Decke und die drei wirksamsten nächsten PMF-Projekte. Im Fokusbaum markiert ein violettes „P“ Projekte, die den PMF erhöhen (Radar-Treffer, eines der ersten drei Produkt-Projekte, eigener PMF-Effekt, Biotech-Bonus); im Detailblatt steht, wie. Filter „Verbessert:“ zeigt nur Projekte, die einen bestimmten Wert verbessern (PMF, Kundenkosten, Umsatz je Kunde, Abwanderung, Abschlüsse, Marge, Netzwerkeffekt, Kapazität, Fixkosten, Studientempo, Fokus, Slots & Tempo, Börsengang, Patente) – im Baum werden die übrigen ausgeblendet, die Liste zeigt die Wirkung je Projekt.
  - Fokusbaum 3.0 – dauerhaft etwas zu tun: fertige Projekte lassen sich in Ausbaustufen I–V verstärken (II ab Traction, III ab Scale-Up, IV als AG, V ab Kategorie „Plattform“; Features wirken erst nach dem Launch der neuen Stufe), je Bereich öffnen sich drei äußere Ringe mit vier stärkeren Projekten (ab Scale-Up, Börsengang, „Plattform“), und ganz außen läuft je Bereich ein endloses Meisterprojekt. Viele Stufen wirken abnehmend (weiche Obergrenze je Größe). Der Baum bleibt nach dem Börsengang im CEO-Cockpit aktiv (3 Slots, 4 ab „Plattform“, höchstens 7).
  - Pacing: kürzere Projekte (Tiefe 1: 3 Tage), Fokus-Maximum 8 und +3 je Tag, Push +1,5 Schritte, Durchbrüche 30 % schneller und das AG-Quartal mit 63 Handelstagen (ein echtes Kalenderquartal).
    - Organisation & Kapital: Projektmanagement und Stabschef (+Fokus-Maximum), Rituale und Mitarbeiterbeteiligung (+Aufladung), Engineering-Hubs (+1 Slot, zweimal), Talent-Programme (Tempo), Investor-Relations und IPO-Readiness (IPO-Schwelle bis −20 %).
    - Parallele Projekte: beliebig viele je Bereich, Slots nach Phase (Garage 1, Traction 2, ab Scale-Up 3), Team (+1 CTO, +1 COO) und Engineering-Hubs, höchstens 6. Das F&E-Budget versorgt nach dem Wasserfall-Prinzip zuerst die günstigeren Projekte voll; erst wenn es nicht reicht, werden alle anteilig langsamer. Bedienung: Knoten antippen öffnet ein Detailblatt; Zoom, Verschieben und eine Listenansicht für kleine Bildschirme.
    - Launch-Strategie: Interne Projekte wirken sofort, kundensichtbare Features landen im Launch-Backlog. „Sofort launchen“ bringt jedes Feature im nächsten Release-Fenster, „Sammeln & bündeln“ hält sie zurück für ein großes Update: +35 % Wirkung je weiterem Feature (bis ×2,4), +1 % Hype je Tag (bis +30 %), nur eine Fast-Follower-Kopie je Launch. Dagegen stehen Leak-Risiko (0,6 % je Feature und Tag), ein Rivale, der zuvorkommt (Wirkung −25 %), und Board-Druck nach 45 Tagen.
    - Hype aufbauen: Neben dem Warten (+1 % je Tag, bis +30 %) gibt es drei Hype-Aktionen für Features im Backlog, jede einmal je Feature und mit Kosten je Aktion (nicht je Feature): Teaser-Kampagne (+8 %, 2,5 % der Kasse, mind. 2.000 €), Closed Beta (+6 %, 1 Fokus, Qualität +1) und Keynote-Ankündigung (+12 %, 2 Fokus, aber +10 Punkte Risiko, dass ein Rivale zuvorkommt). Ein Leak setzt auch den gekauften Hype zurück.
  - Uhren: laufende Maßnahmen (Entwicklung, Ausbau, Attacke, Integration) mit Fortschritt und „+1 Schritt“, Hintergrund-Uhren (Board-Meeting, Rivalen-Kopie, Kartellprüfung, Insolvenzfrist, Tech Debt, Moral, Patente).
  - Branchen: Biotech mit befristeten Patenten in der Bewertung, DeepTech mit Verschleiß und Komplexitätsstrafe ohne Plattform, CleanTech mit Förder-Synergien aus Energie- und Konjunktur-Storylines.
  - 3-Runden-Verhandlungen (Term Sheets, Großdeals, Führungskräfte mit Gegenangebot eines Börsenkonzerns): Interesse, Geduld, Stress – der Server spielt die Züge nach. Board-Mandate und Autorität beeinflussen IPO und Übernahmeangebote.
  - Startup 4.0 – Tempo bei aktivem Spiel 12–16 Wochen bis zum Börsengang, dafür deutlich mehr Entscheidungen pro Woche:
    - Release-Fenster alle 2–3 Wochen (4–5 Launches bis zum IPO): 6 Punkte auf Qualität, Skalierung und Hype verteilen, dann drei Live-Signale am Launch-Tag mit bis zu zwei Reaktionen (Hotfix, Kapazität, Promo). Ein guter Launch kostet den Ziel-Rivalen Marktanteil und Kurs.
    - Cross-Play mit dem Depot: Launches werden vorher angekündigt. Wer auf fallende Kurse des Ziel-Rivalen setzt, füllt den verdeckten Compliance-Meter (Bußgeld, 3 Tage Handelsstopp). Beteiligungen an Zulieferern (≥ 3 %) beschleunigen die Entwicklung und verbilligen Ausbau, Beteiligungen an Rivalen (≥ 5 %) dämpfen deren Angriffe.
    - Rivalen-Archetypen: Legacy-Konzern (Klagen ab 15 % Marktanteil), Cash-Burn-Disruptor (Rabattschlachten, Abwerbung), Fast-Follower (kopiert neue Produkte nach 3–4 Wochen ohne Burggraben).
    - Ereignis-Deck mit 1–2 Entscheidungen pro Woche: vertuschbare Sicherheitslücken (Whistleblower-Risiko), Talent-/ESOP-Dilemmata, Vertriebspartner. VC-Archetypen Shark (Covenant mit Straf-Verwässerung) und Smart Money (Kunden-Boost).
    - IPO-Bookbuilding (konservativ, marktgerecht, aggressiv) mit Überzeichnung, First-Day-Pop oder Broken IPO; Büro-Stufen von WG bis Campus; Kennzahl „Gründer vs. Markt“ gegen ein passives Indexinvestment.
  - Startup 5.0 – mehr zu tun in jeder Phase, gleiches Tempo (Vielspieler höchstens ca. eine Woche schneller):
    - Gründer-Alltag: täglich bis zu 8 Ein-Klick-Aufgaben passend zur Phase (Interviews, Bugfixes, Vertrieb, Roadshow, Investor Relations nach dem IPO) plus Extra-Schichten mit abnehmendem Nutzen und Moral-Kosten. Tagesdeckel für PMF, Qualität und Kunden; je 6 Aufgaben +1 Fokus (höchstens 1 am Tag).
    - Wochen-Agenda: jede Woche drei Ziel-Karten, eine wählen (1 Fokus), Auswertung nach 7 Tagen.
    - **Deep Work · Lastspitze** (Geschicklichkeitsspiel, 30–75 s): Du lenkst den Deploy-Kopf mit Maus oder Finger (träge, mit Schwung) durch Datenpakete zu den Server-Racks, kühlst überhitzte Racks im Scrubber, weichst Firewalls aus und gehst im richtigen Moment in die Release-Zone. Je länger die Runde, desto höher der Multiplikator (×1 → ×2), aber ein Absturz kostet 75 % des Scores. Thema und Physik passen zum Geschäftsmodell (Digital, Fintech, DeepTech, CleanTech, Biotech).
      - Belohnung nur als Fokus-Splitter (10 = 1 Fokus): Score ÷ 90, höchstens 12 Splitter je Runde, mit weicher Abnahme über den Tag (Tag nähert sich 5 Fokus, Woche höchstens 25). Deep-Work-Fokus darf bis zu 5 über das Maximum steigen („Überstunden“).
      - Die Runde wird ausschließlich auf dem Server gewertet: Server-Seed je Runde, der Browser schickt nur das Eingabe-Protokoll (60 Hz), der Server spielt es mit derselben deterministischen Simulation nach (`public/mg-sim.js`) und prüft Echtzeit, Reaktionszeiten, Bewegungsbahn und echte Zeiger-Ereignisse (`src/mgcheck.js`). Bei geringem Vertrauen gibt es halbe oder keine Gutschrift, Auffälligkeiten sieht der Admin.
      - Last: zwei Anfragen und eine Schreibzeile je Runde, mindestens 20 s zwischen Runden, höchstens 30 je Stunde. Das Spiel zeichnet nur, solange das Fenster offen ist; der Markt-Takt läuft unverändert weiter.
    - Asymmetrische Wachstums-Engine: B2B mit Vertriebs-Pipeline (Demo, Pilot, Rabatt, Abschluss), B2C mit Kanal-Mix und Ermüdung, Biotech mit Studienzentren. Hardware bestellt Bauteile zum Rohstoffpreis (Lager, Lieferzeit 1 Tag bei DeepTech und 2 Tage bei CleanTech, Autobestellung), Software wählt On-Demand- oder reservierte Server.
    - Earnings-Duell: Angriffe und Launches wirken in den 7 Tagen vor den Quartalszahlen eines Rivalen ×1,3, die Kursreaktion landet im Firmen-Ticker.
    - Krisen-Ketten über mehrere Stufen (Datenleck, Lieferantenausfall, viraler Hit, Ausfall, Studienpanne), Board mit Stimmrecht und Investoren-Präferenzen (Board-Memo, Abberufung als CEO möglich), Secondary-Verkauf eigener Anteile in Finanzierungsrunden.
    - Expansion nach EU, USA und Asien (größerer Markt, neue Rivalen, regionale Risiken), Gerüchteküche (gezielt durchstechen oder dementieren).
    - Nach dem Börsengang geht es weiter: Releases, Ereignisse, Short-Seller, aktivistische Investoren, Analyst Day, Lock-up-Ende; Erfolg „Besser als der Markt“.
  - Kategorie-Durchbrüche: Ein herausragendes Produkt (sehr hoher PMF, hohe Qualität, ≥ 25 % Marktanteil) vergrößert seinen eigenen Markt in Stufen – Nische, Segment (×6), neue Kategorie (×30), Plattform (×150, nur als AG), Weltstandard (×600, AG mit drei Regionen). Der Durchbruch passiert sofort, automatisch und kostenlos, sobald alle Bedingungen erfüllt sind. Neue Nachfrage nimmt Rivalen kaum etwas weg; das Bewertungs-Multiple sinkt mit der Größe. Obergrenze: 40 % des Sektor-Umsatzes – damit sind Bewertungen in Billionenhöhe möglich, aber selten. Nach dem Börsengang holt der Kurs eine deutliche Unterbewertung bei jedem Quartalsbericht schrittweise auf.
  - Schutzregeln: Kartellgrenze 40 % je Sektor, Solvenzsperre für Ausschüttungen, kein Relisting vor zwei Quartalen und nicht über Übernahmepreis × Wachstum, CEO-Aktionen ab 25 % Eigenanteil, Integrationsstress nach Übernahmen.
  - Unterschiedlich lange Wege zur Börse: B2C und Fintech schnell (ca. 3–4 Monate), SaaS mittel, DeepTech und CleanTech länger (Fabriken, Anlagen), Biotech lang und riskant (Studien mit Mindestdauer, Wirkstoffe können scheitern).
  - Pleite durch Fehlentscheidungen möglich: verfrühtes Hyperscaling, aggressives Tempo ohne Unit Economics, zu früher Kapazitätsausbau (laufende Anlagenkosten), ignorierte Inbox. Bestandsinvestoren bieten notfalls eine teure Brückenfinanzierung an.
  - Markt-Duell gegen gelistete Konzerne: Deren Quartalszahlen und Kurse leiden real.
  - Rivalen reagieren (Preiskampf, Kopie, Lobby, Übernahmeangebot), bei Marktdominanz greift die Regierung ein.
  - VC-Runden mit Term Sheets, Cap Table, Führungskräfte gegen Gehalt oder ESOP, Gründerkredit über das Depot.
  - **Auszahlung aus der Firmenkasse** (Tab „Team, Cap Table & Finanzen“, nur vor dem Börsengang): Geld aus der Kasse aufs Privatkonto (oder an die Holding). In der Kasse bleibt eine Reserve aus offenen Bankkrediten, verplantem Quartalsbudget und zwei Quartalen Fixkosten. Alle Gesellschafter erhalten anteilig: Du bekommst deinen Betrag, Mitspieler-Beteiligungen ihren Anteil bar (gepfändete Anteile gehen an die Bank), VC- und ESOP-Anteile verlassen die Kasse mit. Sitzen Investoren im Board, braucht es eine Mehrheit („Ausschüttung aus der Firmenkasse“). Die Auszahlung mindert den eingelegten Betrag (Einstand beim Exit und Börsengang).
  - Börsengang als echte Aktie im Depot (Lock-up, Beleihung 55 %), danach CEO mit Guidance, Rückkauf und Dividende.
  - Kapazitätsmodelle (DeepTech, CleanTech, Biotech) bauen auch nach dem Börsengang weiter aus: in der CEO-Ansicht oder über den Kurs-Regler, Bauzeit 29 Tage je Stufe (statt 91 Tagen Quartalstakt). Die Prognose rechnet mit derselben Bauzeit.
  - Im Nettovermögen zählt das Startup bis zum Börsengang mit Illiquiditätsabschlag (60 / 75 / 85 %).
- **Startup-Börse – Anteile an Startups von Mitspielern:**
  - Gründer bieten im Tab „Team, Cap Table & Finanzen“ Anteile an: neue Anteile (Geld in die Firmenkasse, alle werden verwässert) oder eigene Anteile (Geld aufs Privatkonto). Die Bewertung setzt der Anbieter selbst, erlaubt sind 50–150 % des Spielwerts.
  - Grenzen: 0,5–20 % je Angebot, höchstens 3 offene Angebote je Startup, Mitspieler zusammen höchstens 49 %, der Gründer behält mindestens 25 %. Angebote laufen 7 Handelstage; Teilkäufe ab 0,5 % sind möglich.
  - Alle sehen die Angebote im Abschnitt „Startup-Börse“ auf der Ventures-Seite (mit ARR, Wachstum, PMF, Phase und Runway), auch ohne eigenes Startup.
  - Beteiligungen zählen mit dem Liquiditätsabschlag der Phase im Nettovermögen und lassen sich weiterverkaufen. Spätere Finanzierungsrunden verwässern sie. Beim Börsengang werden sie zu Aktien (gleicher Lock-up wie der Gründer), beim Exit wird anteilig ausgezahlt, bei Insolvenz sind sie wertlos.
  - Free-Plan: Angebote liegen im gemeinsamen Marktzustand und gehen nur bei Änderung mit dem Live-Takt mit; Käufer-Abbilder werden zur Eröffnung und zum Schluss nachgezogen (eine Kontoschreibung je Beteiligung und Tag).
- **Startup-Kredite – Spielerbanken leihen Startups Geld:**
  - Gründer fragen ab der Phase „Traction“ im Abschnitt „Bankkredit“ bei einer Spielerbank an (auch bei der eigenen): Betrag, Laufzeit 4 oder 8 Startup-Quartale, Höchstzins (Leitzins + 2 % bis + 25 %). Anfragen laufen 3 Handelstage.
  - Die Bank entscheidet im Bank-Tab „Startup-Kredite“: annehmen (Zins bis zum Höchstzins) oder ablehnen. Grenzen: alle Kredite eines Startups höchstens 40 % des Unternehmenswerts, je Startup höchstens 25 % des Kernkapitals, CET1-Quote danach mindestens 9,5 %, Risikogewicht 150 %.
  - Zinsen gehen jedes Startup-Quartal von der Firmenkasse an die Bank. Bei Fälligkeit wird getilgt, was die Kasse hergibt; der Rest ist überfällig (+3 Prozentpunkte). Vorzeitige Tilgung jederzeit. Börsengang und Exit tilgen automatisch, eine Insolvenz kostet die Bank 75 % des offenen Betrags. Nettoschulden mindern die Startup-Bewertung.
- **Privatkredite – Spielerbanken leihen Spielern Geld:**
  - Im Konto (Tab „Kredit“, Abschnitt „Kredit bei einer Spielerbank“) fragst du bei einer fremden Spielerbank an: Betrag ohne Obergrenze, Laufzeit 7, 30, 90 oder 180 Tage, Höchstzins (bis 50 % p. a.), optional ein Zweck. Anfragen laufen 7 Handelstage, höchstens 3 gleichzeitig.
  - **Organkredit bei der eigenen Bank:** Im Bank-Tab „Privatkredite“ leihst du dir als Inhaber selbst Geld – ohne Anfrage, Betrag, Laufzeit und Zins (0–50 % p. a.) frei. Einzige Grenze ist die CET1-Quote von mindestens 9,5 %. Zinsen gehen an deine Bank, Tilgung und Pfändung laufen wie bei jedem Kunden. Kernkapital darf nicht aus Krediten stammen: Solange Privatkredite (auch Organkredite) offen sind, kannst du per Kapitalerhöhung nur Guthaben über der offenen Kreditsumme einzahlen – auch über eine Holding. Organkredite und das damit finanzierte Kernkapital zählen im Bankwert 1:1 (nicht mit dem Kurs-Buchwert); ihre Zinsen sind eine Umbuchung und zählen nicht als Bankgewinn (Eigenkapitalrendite, Bank-Liga).
  - Die Bank prüft im Bank-Tab „Privatkredite“ selbst: Vermögen, Liquidität, Schulden, Rating und pfändbares Vermögen des Spielers. Sie nimmt an (Zins bis zum Höchstzins) oder lehnt ab. Einzige harte Grenze: CET1-Quote danach mindestens 9,5 % (Risikogewicht 100 %).
  - Zinsen gehen täglich vom Konto an die Bank, Tilgung jederzeit. Bei Fälligkeit wird automatisch getilgt; fehlt Geld, gibt es einen Handelstag Nachfrist.
  - Danach wird gepfändet, bis Schuld plus 10 % Verwertung gedeckt sind: Wertpapiere (zum Kurs, ohne Lock-up-Aktien), Luxusgüter (Rückkaufwert), Startup-Beteiligungen (Cap Table wechselt auf die Bank) und eigene Unternehmen (unteilbar, Überschuss geht bar zurück). Reicht das Vermögen nicht, schreibt die Bank den Rest ab.
  - Gepfändetes ist Bankeigentum: täglich neu bewertet, zählt zu den Aktiva. Der Bankeigentümer kann es verwerten (Abschlag 2 %, Unternehmen und Startup-Anteile 10 %) oder zum Marktwert privat übernehmen.
- **Emittenten-Derivate:** Drei KI-Investmentbanken (Novadex Capital Markets, RheinMain Investment, Nordic Quant Bank) emittieren Turbos, Optionsscheine, Faktor-, Discount- und Bonus-Zertifikate. Jede Aktie hat in der Detailansicht den Abschnitt „Derivate auf $TICKER“.
  - Höchstens 40 aktive Produkte, aufgelegt auf liquide Werte und Pulse-Hype-Werte.
  - Das Emittenten-Rating (AAA–CCC) folgt der Kernkapitalquote. Schlechte Bonität bedeutet einen Kursabschlag, eine Pleite einen Haircut.
  - Bankauswahl im Hebel-Rechner: Bei Turbo, Faktor und Option auf Aktien und den Index wählst du immer die Bank (Emittent). Die Karten zeigen Rating, Spread, Finanzierung und den Preis für deinen Betrag. Alle lebenden Spielerbanken erscheinen automatisch.
  - Die Banken hedgen per Delta. Viel einseitige Kundennachfrage erzeugt gedeckelten Gamma-Druck auf den Basiswert.
  - Knock-outs werden je Tick über einen Schwellen-Index geprüft (O(1) je Basiswert).
- **Meine Bank (Endgame):** Lizenz ab 500 Mio. € Nettovermögen und eigenem Börsengang oder 10.000 Pulse-Followern. Gegründet wird mit mindestens 200 Mio. € Kernkapital.
  - *Bilanz & Zinsen:*
    - T-Konto: Zentralbank-Reserve, Staatsanleihen, IG/HY-Kredite, Margin, Eigenbestand gegenüber Einlagen, Repo, Anleihen und Kernkapital.
    - Giralgeldschöpfung begrenzt durch 8,5 % CET1 und 2 % Mindestreserve.
    - Vier Regler, Stresstest, Bank Run und Rückkopplung auf die Geldmenge M2.
    - Stündliche Rechnung: je Handelsstunde 1/14 Tag, Nacht und Wochenende zur Eröffnung. Live-Tagesbilanz mit Stundenbalken und Ticker.
    - Bank-Ereignisse (etwa eines je Handelstag): Entscheidungskarten wie Großkredit, Prüfung, Hackerangriff oder Fusion. Nach 6 Stunden gilt die erste Option.
  - *Ziele & Liga:*
    - Ränge Volksbank → Regionalbank → Privatbank → Großbank → Systembank nach Bilanzsumme und Ruf. Höhere Ränge schalten mehr Desk-Produkte und ETFs frei.
    - Drei Wochenziele mit Kapitalbonus.
    - Bank-Liga nach Wochen-Eigenkapitalrendite mit Prämien (250.000 / 100.000 / 50.000 €).
  - *Tutorial:* sechs kurze Schritte beim ersten Öffnen, jederzeit neu startbar. Info-Zeichen an allen Kennzahlen.
  - *Research Desk:* Ratings mit Kursziel, Horizont und Investment-Case bewegen den Kurs und erscheinen als News und Pulse-Post. Trefferquote und Research-Ruf werden mitgeführt. Chinese Walls ahnden Interessenkonflikte mit Bußgeldern.
  - *Produkt-Fabrik:*
    - Eigene ETFs (3–8 Aktien, TER 0,15–1,20 %), handelbar für alle, mit AUM-Flüssen.
    - Bank-Anleihen, deren Kupon vom Rating abhängt.
    - Derivate-Desk: eigene Turbos und Zertifikate mit Risikolimit sowie Voll- oder Teil-Hedge.
    - Hebelprodukte: Jede Spielerbank bietet automatisch Turbos, Faktoren und Optionsscheine auf alle Aktien und den WELTIX an und erscheint im Hebel-Rechner aller Spieler als wählbare Bank. Spread und Finanzierung stellt sie selbst ein.
  - *Investment Banking:*
    - Mandate für Börsengänge und Kapitalerhöhungen der KI-Firmen (etwa alle 4–6 Wochen) und für Spieler-Startups. Neue Aktien kommen in den Markt.
    - Prime Brokerage (Anteil an allen Lombard- und Kreditzinsen) und Vermögensverwaltungs-Mandate.
  - Der Bankwert (Kurs-Buchwert aus ROE und Ruf) zählt zum Nettovermögen.
- **Depot-Analyse:** Aufteilung, Währungen, Streuung, Beta, Schwankung und Vergleich mit dem WELTIX (zeitgewichtete Rendite).

Neue Produkte, die nach dem ersten Start hinzukommen, werden beim nächsten Deploy automatisch in den laufenden Markt eingefügt. Konten und Kurse bleiben dabei erhalten.

## Admin-Konsole

Wer als `ADMIN_USER` eingetragen ist (siehe Einstellungen), sieht in der Navigation den Tab **Admin**. Alle Eingriffe prüft der Server und schreibt sie ins Admin-Protokoll.

- **Spieler:**
  - Suchen und Details ansehen.
  - Geld gutschreiben oder abziehen, Passwort neu setzen, sperren oder entsperren, Konto zurücksetzen, löschen.
  - **Alle Daten** eines Spielers erscheinen als aufklappbarer Baum. Jedes Zahlen-, Ja/Nein- oder Textfeld ist direkt editierbar; Positionen lassen sich setzen.
  - **Startup:** Kennzahlen (Kasse, PMF, Qualität, Kunden, Fokus, Moral …) und Phase setzen, Krise auslösen, Börsengang auslösen, schließen. Deep Work: Runden, Bestwert und auffällige Runden mit Begründung.
  - **Bank:** Bilanzposten ändern (Gegenbuchung über die Zentralbank-Reserve, die Bilanz bleibt ausgeglichen), Ruf und Regler setzen, Stresstest, Bank Run auslösen, abwickeln.
  - **Als Spieler ansehen:** zeigt alle Seiten genau so, wie der Spieler sie sieht, nur lesend.
- **Startups:** Übersicht aller Spieler-Startups (Bewertung bzw. Marktkapitalisierung, ARR, Wachstum, EBIT, Kasse, Runway, PMF, Kunden), sortierbar.
  - Ein Klick zeigt den Verlauf als Diagramm.
  - **Treiber des Geschäftsmodells:** Hyperscaling (bereit oder verfrüht), LTV/CAC, Churn, Marge, Marktanteil und -grenze, Kapazität, Studienphase, IPO-Schwelle.
  - **Prognose berechnen** (4, 8 oder 12 Quartale, Szenario „Aktueller Kurs“, „Hyperscaling an/aus“, „Kapazität bei Bedarf ausbauen“ (mehrfach, ab 85 % Auslastung) oder **„Optimal“**, VC-Runden annehmen ja/nein):
    - Rechnet mit dem echten Spielmodell, Tag für Tag mit Zufallsschwankungen, B2B-Verträgen, Produkt-Releases, Bauteilen und Studienausgängen.
    - Diagramm mit Median und Spanne P10–P90; Tabelle für alle Kennzahlen; Insolvenzrisiko.
  - **Optimal:** sucht die Strategie (Vertriebs- und F&E-Budget, Preis, Effizienz, Hyperscaling- und Ausbau-Regel) mit dem höchsten Wert des Gründeranteils bei höchstens 10 % Insolvenzrisiko. Angezeigt werden die Einstellungen und ein Vergleich mit dem aktuellen Kurs.
  - **Perfekte Entscheidungen heute** (Tagesplan):
    - Prüft jede heute mögliche Entscheidung: Inbox und Verhandlungen, Release-Verteilung, Fokus-Züge, Leads, Aufgaben und Extra-Schichten, Regler, Hyperscaling, Kapazität, Betrieb, Personal, Expansion, Privates.
    - Jede läuft auf einer Kopie im echten Spielmodell (inklusive laufender Uhren und verzögerter Folgen wie Krisen, Whistleblower und Covenants), verglichen mit „nichts tun“.
    - Ergebnis: der beste Plan im Rahmen des verfügbaren Fokus, mit Alternativen. Spiel und Markt bleiben unberührt.
  - **Wachstumspfad und Weg zur Spitze:**
    - Das Szenario „Wachstumspfad“ spielt den Fokusbaum (parallele Projekte nach Slots, Features gebündelt bis 2 Stück oder 21 Tage), Kapazität, Expansion (USA → Asien → EU), Kategorie-Durchbrüche und Börsengang so, wie ein aktiver Spieler sie nutzt.
    - Nach dem Börsengang folgt der Kurs wie im Spiel nur schrittweise mit jedem Quartalsbericht.
    - „Weg zur Spitze“ zeigt, ob und wann ein Startup die Bewertung des wertvollsten Konzerns (oder eines anderen Ziels) erreicht, mit Meilensteinen und Engpässen.
    - Der Treiber-Kasten zeigt Kategorie, Bedingungen für den nächsten Durchbruch und die Bewertungsdecke.
  - **Börsengang realistisch:** in wie vielen Quartalen (Median und Spanne, mit Datum) und mit welcher Chance innerhalb von 40 Quartalen.
  - Gerechnet wird im Browser, ohne Serverlast.
- **Markt:**
  - Kurs eines Werts um bis zu ±50 % bewegen (optional mit Schlagzeile), Crash oder Rally, Marktphase starten.
  - Leitzins setzen, eigene Breaking News.
  - Handelsstopp: Kurse stehen, Orders werden abgelehnt.
- **Inhalte:** News und Pulse-Beiträge nachträglich bearbeiten.
  - **News:** Schlagzeile, Text und Ton ändern oder Meldung löschen; Suche nach Text oder Kürzel. Kurswirkung bleibt, bei allen Spielern sofort sichtbar.
  - **Pulse:** Text eines Beitrags (auch von NPCs) ändern – Marke „Moderiert“ – oder ihn entfernen.
- **Monitoring:** Cloudflare-Verbrauch des Tages, Online-Spieler, Größe von Marktzustand und Konten, Admin-Protokoll.
- **Einstellungen (ohne neuen Deploy):** Startkapital, Tagesbonus, Insolvenzhilfe, maximale Spielerzahl, Registrierung offen/geschlossen, neuer Einladungscode, Ankündigung an alle Spieler (Banner, mit Ablaufzeit).

## Was du brauchst

- Ein kostenloses Cloudflare-Konto
- Node.js 18 oder neuer

Der kostenlose Workers-Plan reicht. Die Börse ist darauf ausgelegt, dessen Tageslimits nicht zu überschreiten (siehe „Im Free-Plan bleiben“).

## Am einfachsten: Doppelklick (Windows)

1. Node.js installieren (nodejs.org, „LTS“).
2. **Erstes Mal:** `1-einrichten.bat` doppelklicken. Das Fenster führt durch Anmeldung, Einladungscode und Hochladen.
3. **Jede neue Version:** neue ZIP entpacken und `2-aktualisieren.bat` doppelklicken. Spielstand, Konten und Einladungscode bleiben erhalten.

## Von Hand (alle Systeme)

```bash
npm install
```

```bash
npx wrangler login
```

Einladungscode festlegen (nur wer ihn kennt, kann sich registrieren):

```bash
npx wrangler secret put INVITE_CODE
```

Optional: In `wrangler.jsonc` bei `ADMIN_USER` deinen künftigen Spielernamen eintragen. Damit bekommst du den Tab „Admin“ mit der Admin-Konsole (siehe oben). Registriere dieses Konto als allererstes. Gibt es schon Spieler, lege zuerst einen eigenen Code fest (`npx wrangler secret put ADMIN_CODE`) und gib ihn bei der Registrierung als Einladungscode ein.

```bash
npx wrangler deploy
```

Wrangler zeigt am Ende die Adresse, z. B. `https://novex-boerse.<dein-name>.workers.dev`. Diese Adresse und den Einladungscode schickst du deinen Freunden. Eine eigene Domain kannst du im Cloudflare-Dashboard unter Workers → novex-boerse → Domains hinzufügen.

## Mit GitHub automatisch veröffentlichen

1. Im Cloudflare-Dashboard: **Workers & Pages → novex-boerse → Settings → Builds → Connect** und das GitHub-Repository `novex-boerse` wählen, Branch `main`.
2. Ab dann wird jeder Push auf `main` automatisch gebaut und veröffentlicht. Konten und Kurse bleiben erhalten.
3. Geheimnisse (`INVITE_CODE`, optional `ADMIN_USER`) bleiben wie bisher unter **Settings → Variables and Secrets**.

## Nach Code-Änderungen

Prüfe zuerst die Spielregeln (dauert etwa eine halbe Minute, ohne Installation):

```bash
npm test
```

Erhöhe in `public/version.js` die Kennung `BUILD`. Offene Browser-Tabs merken so nach dem Deploy, dass es eine neue Version gibt, und laden einmal neu – sonst würde alter Browser-Code mit neuem Server weiterrechnen.

## Lokal ausprobieren

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run dev
```

Dann http://localhost:8787 öffnen. Der Einladungscode steht in `.dev.vars`.

## Einstellungen (`wrangler.jsonc` → `vars`)

| Variable | Standard | Bedeutung |
|---|---|---|
| `START_CAPITAL` | 1000000 | Startkapital je neuem Konto |
| `BANK_RESERVE` | 100000000 | Feste Reserve der Zentralbank, aus der alle Prämien kommen |
| `DAILY_BONUS` | 25000 | Tagesbonus bei voller Reserve |
| `RELIEF_AMOUNT` | 200000 | Insolvenzhilfe |
| `MAX_USERS` | 30 | Maximale Spielerzahl |
| `LEAGUE_SHARE` | 0.01 | Anteil der Reserve als wöchentliches Preisgeld |
| `ADMIN_USER` | JJC | Spielername mit Verwaltungsrechten. Der Name ist reserviert: Registrieren kann ihn nur das allererste Konto oder wer `ADMIN_CODE` kennt |
| `ADMIN_CODE` | – | **Secret**, optional. Eigener Einladungscode nur für den Namen aus `ADMIN_USER` |
| `INVITE_CODE` | – | **Secret**, nicht in die Datei schreiben |

`BANK_RESERVE` wirkt nur beim allerersten Start. Danach lebt die Reserve im Spielstand.

## Erfolge und Prestige

Erfolge sind in Kategorien mit Stufen organisiert (Bronze, Silber, Gold, Platin, Diamant):
- **Kategorien:** Vermögen, Trading, Einkommen, Startup, Bank, Pulse, Konzern & Markt.
- **Spannweite:** von 100 Tsd. € bis 1 Bio. € Vermögen und vom ersten Trade bis zur Billionen-Firma.
- **Startup-Stufen:** Kategorie-Durchbrüche bis Weltstandard; „Weltspitze“, wenn das eigene Unternehmen das wertvollste an der Börse ist.
- **Bank-Stufen:** Bilanzsumme, Research-Trefferquote, ETF-Vermögen, Emissions-Mandate, AAA-Rating.

**Prestige-Punkte und Prämien:**
- Jede Stufe bringt Prestige-Punkte (10 / 25 / 60 / 150 / 400) und einen Rang: Neuling, Trader, Profi, Legende, Ikone.
- Die Rangliste zeigt die Punkte.
- Geldprämien gibt es nur bis Gold (25.000 € / 100.000 € / 250.000 €) und nur, solange die Reserve der Zentralbank reicht.
- Bisherige Erfolge behalten ihre Prämien; schon erreichte Stufen werden ohne doppelte Auszahlung übernommen.

## Wie man an Spielgeld kommt

Geld ist knapp. Neues Geld entsteht nur auf diesen Wegen:

1. **Startkapital** beim Eröffnen des Kontos. Die Anzahl der Konten ist begrenzt (`MAX_USERS`), und man braucht den Einladungscode.
2. **Tagesbonus**: einmal pro Kalendertag abholen. Eine Serie an Folgetagen steigert ihn bis zum 1,9-Fachen ab Tag 7. Ein verpasster Tag setzt die Serie zurück.
3. **Erfolge**: einmalige Prämien von 50.000 € bis 5 Mio. €, z. B. erste Kuponzahlung, Hebelgewinn über 50 %, Millionär.
4. **Wochenliga**: Jeden Montag um 0:00 Uhr bekommen die drei besten Wochenrenditen 50/30/20 % des Topfs. Teilnahme ab 3 Trades, Preisgeld nur bei positiver Rendite. Boni und Ausgaben zählen nicht zur Rendite.
5. **Insolvenzhilfe**: unter 100.000 € Vermögen (Festgeld und Gildeneinlage zählen mit) und ohne offene Hebelpositionen, höchstens einmal pro Woche.
6. **Handeln**: Gewinne am Markt. Das ist der einzige unbegrenzte Weg, aber er braucht Können und birgt Risiko.

Die Wege 2 bis 5 zahlen aus der **festen Reserve der Zentralbank**:
- Jede Auszahlung macht sie kleiner. Alle Prämien schrumpfen mit ihrem Füllstand.
- Ist sie leer, gibt es keine Prämien mehr.
- Zurück fließen Ordergebühren, Ausgabeaufschläge, Lizenzen und Luxuskäufe.

**Wofür sich Geld lohnt:**
- **Handelslizenzen:**
  - Derivate-Lizenz (250.000 €): Turbos bis Hebel 50, Faktor bis 10, Optionsscheine, CFDs bis 1:30.
  - Profi-Lizenz (2,5 Mio. €): Turbos bis Hebel 500, Faktor bis 20, CFDs bis 1:200.
  - Ohne Lizenz gelten Turbo-Hebel 10, Faktor 3 und CFDs bis 1:5.
- **Limitierte Luxusgüter**: Uhr, Börsenglocke, Sportwagen, Penthouse, die einzige Yacht, die einzige Privatinsel. Jedes gibt es nur in fester Stückzahl. Sie stehen in der Rangliste neben deinem Namen und lassen sich für 80 % an die Bank zurückverkaufen; erst dann kann jemand anderes zugreifen.
- **Rangliste** nach Gesamtvermögen und Wochenrendite.

## Im Free-Plan bleiben

Die Börse ist auf die Tageslimits des kostenlosen Plans für Durable Objects ausgelegt. Angenommen sind 100.000 Anfragen, 100.000 geschriebene Zeilen und 13.000 GB-s Laufzeit pro Tag (Rücksetzung um 0:00 UTC) sowie höchstens 2 MB je gespeicherter Zeile. Die aktuellen Zahlen stehen in der Cloudflare-Dokumentation unter „Durable Objects → Pricing“. Ändern sie sich, passt du `BUDGET` oben in `src/worker.js` an.

So wird gespart:
- **Schlafen statt Warten:** WebSockets laufen im Hibernation-Modus. Offene Tabs halten den Server nicht wach, Pings beantwortet Cloudflare selbst.
- **Takt nur bei Bedarf:** Live-Kurse alle 5 Sekunden gibt es nur zu Börsenzeiten und nur, wenn jemand online ist. Nach Börsenschluss (22:00) schläft der Server bis zur Eröffnung am nächsten Morgen; eine Nacht kostet 1 Anfrage.
- **Hintergrund-Tabs trennen sich** nach 2 Minuten und verbinden sich beim Zurückkehren neu. Pro Spieler sind höchstens 3 Tabs gleichzeitig verbunden.
- **Sparsam speichern:** Gespeichert wird nur Geändertes. Der Marktzustand alle 2 Minuten (nach Trades spätestens nach 10 Sekunden), News und Pulse in einer eigenen Zeile nur bei Änderungen, Kerzen alle 30 Minuten, zum Börsenschluss und vor dem Einschlafen. Vor dem Einschlafen wird immer alles gesichert.
- **Kompakte Kerzen** (`public/pack.js`): Zeit als Abstände, Preise als ganze Zahlen mit einer Nachkommastelle mehr als angezeigt, Volumen mit 3 gültigen Stellen – rund 3× kleiner. Zeilen über 1,5 MB werden automatisch geteilt. Ältere Spielstände werden beim ersten Start umgeschrieben. Auch die Startdaten für den Browser gehen kompakt über die Leitung.
- **Aufwachen ohne Großschreiben:** Beim Aufwachen werden die Kerzen nur gesichert, wenn beim Nachholen ein Börsenschluss lag.
- **Nachholen in groben Schritten:** War niemand online, rechnet der Server verpasste Zeit in 5- bzw. 15-Minuten-Schritten nach.
- **Selbstbremse:** Ab 50 % des Tageskontingents (Anfragen, Zeilen oder geschätzte Laufzeit) wird der Takt langsamer (15 s, dann 60 s, dann 5 min) und es wird seltener gespeichert.

Gemessener Verbrauch, wenn den ganzen Handelstag (14 Stunden) jemand online ist. Die Limits gelten pro Tag; weil die Börse jetzt täglich öffnet, verbraucht ein Samstag oder Sonntag mit Spielern genauso viel wie ein Werktag – am Tageslimit ändert das nichts:

| | pro Handelstag | Anteil am Free-Limit |
|---|---|---|
| Anfragen (vor allem der 5-Sekunden-Takt) | ca. 10.100 | ca. 10 % |
| Geschriebene Zeilen (inkl. Takt-Wecker) | ca. 11.000 | ca. 11 % |
| Laufzeit (aktiv, 128 MB) | ca. 6.300 GB-s | ca. 48 % – das knappste Limit |
| Geschriebene Daten | ca. 300 MB (vorher 1,1 GB) | – |
| CPU-Zeit | ca. 17 s (vorher 37 s) | – |
| Gespeicherter Spielstand | ca. 5 MB (vorher 13 MB), größte Zeile ca. 400 KB | – |
| Nacht (22:00–08:00) | 1 Anfrage | – |

Die stündlichen Startup-Teilschritte kosten bei 30 Startups zusätzlich etwa 420 geschriebene Zeilen (0,4 %), 30 MB und 0,1 s CPU pro Handelstag; Laufzeit und Anfragen bleiben gleich.

Dazu kommen pro Spieler einige Dutzend Anfragen für Anmelden, Orders und Seitenaufrufe. Statische Dateien (HTML, JavaScript) zählen nicht mit.

**Den Verbrauch prüfen:** Als Admin siehst du unter „Bank & Prämien → Verwaltung → Spielerliste laden“ die heutigen Anfragen, geschriebenen Zeilen, die geschätzte Laufzeit (GB-s), die geschriebene Datenmenge und den aktuellen Takt.

**Gut zu wissen:** Im Free-Plan können keine Kosten entstehen. Würde ein Limit trotzdem erreicht, antwortet die Börse bis 0:00 UTC mit Fehlern; danach geht es normal weiter.

## Aufbau

- `public/data.js`: Stammdaten (Unternehmen, Anleihen, Fonds, Stufen, Marktphasen, Erfolge).
- `public/engine.js`: Marktmodell, Orderbuch, Preisbildung, Derivate und Kontologik.
- `public/events.js`: Marktphasen, Zentralbank, Inflation, Quartalszahlen, Dividenden, Gerüchte.
- `public/wealth.js`: Zinsen, Festgeld, Sparpläne, Devisentausch, Stufen, Depot-Analyse.
- `public/macro.js`: Volkswirtschaft (BIP, Arbeitsmarkt, Konsumklima, Inflationstrend, Devisen).
- `public/politics.js`: Politik-Storylines, Zölle, Steuern, Regulierung.
- `public/credit.js`: Wertpapierkredit, Margin Call, Unternehmenskredit.
- `public/ma.js`: Beteiligungen, Übernahmen (Andienen, Mindestpreis), Paketverhandlung, eigene Unternehmen, Börsengang.
- `public/holders.js`: Aktionärsregister (Spieler, Holdings, Pfandaktien der Banken), Kaufgrenze an der Börse, Stimmrechtsmitteilungen.
- `public/peops.js`: Steuerung eigener Unternehmen (Ausrichtung, Ausschüttungsquote, Projekte, CEO, Carve-out, Finanzierung).
- `public/company.js`: gemeinsames Unternehmens-Fundament (Sektor-Umsätze, Peer-Multiples, Rivalen-Profile, Index-Bereinigung).
- `public/holding.js`: Holdings der Spieler (Gründung, Kapital, Bewertung, Verwaltungsgebühr, Einbringen und Zurückholen von Wertpapieren, Firmen, Startup und Bank, Haftung und Insolvenz, Mitgesellschafter, Tochter-Holdings, Börsengang). Holdings liegen in einer eigenen Tabelle `holdings`.
- `public/venture.js`: Startup-Simulation (Ventures); `public/venture-play.js` und `public/venture-ops.js`: reine Spielregeln (Launches, Gründer-Alltag, Betrieb, Krisen, Board).
- `docs/ARCHITEKTUR.md`: Architektur und Umsetzungsplan.
- Diese Module laufen im Browser (Vorschauen) und im Worker (verbindliche Ausführung) identisch.
- `public/app.js`, `public/ui/`: Oberfläche (eine Datei je Ansicht), `public/index.html`: Gestaltung.
- `src/worker.js`: Worker und Durable Object `Exchange`. Es enthält Konten, Sitzungen, Zentralbank, Wochenliga und Echtzeit-Verteilung per WebSocket (alle 5 Sekunden, nur solange jemand online ist).

**Markt:**
- Läuft in Berliner Echtzeit: jeden Tag 08:00–22:00 Uhr, auch am Wochenende und an Feiertagen. Kursschwankungen, Konjunktur und Ereignisse sind auf 365 Handelstage im Jahr umgerechnet, damit das Tempo im Kalender gleich bleibt.
- Fonds werden um 17:30 Uhr abgerechnet.

**Sicherheit:**
- Passwörter mit PBKDF2-SHA-256 (100.000 Runden) gehasht.
- Sitzungs-Cookies HttpOnly, Secure und SameSite=Strict; Sitzungen nur als Hash gespeichert.
- Herkunftsprüfung gegen CSRF, Sperre nach 8 Fehlversuchen beim Login.
- Strenge Content-Security-Policy (`public/_headers`).
- Alle Orders prüft der Server.
- Deep-Work-Runden wertet nur der Server (Seed, Nachspielen des Eingabe-Protokolls, Telemetrie); ein vom Browser gemeldeter Score zählt nie.

## Neue Saison starten

In `src/worker.js` den Namen in `idFromName('novex')` ändern (z. B. `'novex-2027'`) und neu deployen. Das startet einen frischen Markt; alle registrieren sich neu. Der alte Spielstand bleibt gespeichert, ist aber nicht mehr erreichbar.
