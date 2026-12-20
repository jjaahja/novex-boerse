# NOVEX – Großes Update „Kapital“ (Plan, noch nichts umgesetzt)

Stand: Entwurf nach Analyse durch 5 Agenten (Geld/Admin, Bank/Übernahmen, Features, Design, Recherche).
Entscheidungen des Auftraggebers:

| Thema | Entscheidung |
|---|---|
| Cheat-Geld | zählt **voll mit** (Rangliste, Liga, Erfolge). Wird nur protokolliert (Admin-Log), keine Sonderbehandlung |
| Geld-Niveau normaler Spieler | **ca. 100×** (Start, Einnahmen, Prämien). Limits/Preise wachsen prozentual mit |
| Vermögenssteuer | **nur auf das Verrechnungskonto** (freies Cash), nicht auf Depot, Firmen, Bank |
| Umfang | Bank & Firmen-Perks, Geld-Senken & Endgame, Welt & Events, Mehrspieler-Tiefe |
| Design | **Komplett-Redesign** |
| Bestehende Konten | **bleiben reich, kein Reset** (siehe Phase 1, Punkt 4) |
| Spielerbanken | **echte Einlagen mit Einlagensicherung; jeder Spieler und jedes Startup wählt eine Hausbank** (siehe Phase 2) |
| Länder-Makro | **verschoben** in ein Folgeupdate |
| Vermögenssteuer-Freibetrag | **an das Medianvermögen gekoppelt** |

Randbedingungen: Vanilla-JS ohne Build, Cloudflare Free-Plan (Laufzeit heute ~48 % des Tageslimits, jede neue Rechnung im Tick muss billig sein), jede neue Struktur braucht `buildMissing()`-Migration und `BUILD`-Erhöhung in `public/version.js`, Spiellogik läuft identisch im Browser und Worker.

---

## Phase 0 – Fundament: große Zahlen und Admin-Geld (zuerst, alles baut darauf auf)

**Status: umgesetzt (Branch `claude/busy-thompson-nzovuy`).** Erledigt: `round9` speichert große Beträge mit 16 Stellen (Cent exakt bis ~9·10¹³ €), Admin-Geld bis ±9·10¹³ € je Buchung und Konto-Cap 9·10¹³ €, „Bargeld setzen" und „Position setzen" laufen als saubere Buchung (Rendite/Wochenfluss bleiben konsistent), Schnellwahl + Vorschau im Admin, `fmtBig` bis Billiarde/Trillion, `fmtMoney`, Eingabe „Brd./Trio.", NaN-Schutz beim Konto-Laden, Hero/Karten/Chart-Achse für große Zahlen. **Verschoben nach Phase 1:** Tageslimit für Überweisungen (`season.js:100`, gehört zur ×100-Skalierung), Holding-`cash` per `hset` (roh), Anheben der `adminSet`-Deckel (1e15) für Nicht-Geldfelder, Messung der Datenbankzeilengröße.

1. **Admin „Unendlich Geld“** (`src/worker.js:533-539`, `:488`, `public/ui/views/admin.js`, `public/admin.js`)
   - Limit ±1 Mrd. je Aufruf entfernen. Eingabe versteht „3 Mrd“, „5e12“, „1 Bio“.
   - Schnellwahl: 1 Mio / 1 Mrd / 1 Bio / „Max“. Vorschau in Kurzform, Bestätigungsdialog (`confirmRun`), Admin-Log.
   - **Technische Grenze, ehrlich:** JS-Zahlen sind ab ca. 9·10¹³ € nicht mehr centgenau (2⁵³ Cent). „Max“ = 9·10¹³ € als Hardcap je Konto; darüber wird nicht gebucht. Echtes „unendlich“ wäre nur mit BigInt-Umbau der gesamten Engine möglich und steht nicht im Plan.
   - Weiterhin `bank.minted`/`extFlow` mitbuchen, damit Rendite-Rechnungen (Liga) nicht durch Einzahlungen verzerrt werden.
   - Test mit 1e13–9e13: `totals()`, `unitNav` (`engine.js:526`), `r2`, Order-Rundung, Kredit- und Bank-Rechnungen.
   - **Kritischer Fund: `round9` (`src/worker.js:58`)** rundet beim Speichern und Senden jede Nicht-Ganzzahl auf 9 signifikante Stellen. Ab ~1e9 € mit Cent geht Geld nach jedem Reload verloren (1,23456789e12 statt exakter Wert). Muss vor allem anderen für Geldfelder (cash, qty, cost, Reserve) auf 15 Stellen bzw. ganze Cent umgestellt werden. Dazu NaN/Infinity-Schutz beim Laden (`normalizeAccount`, `engine.js:529`).
   - Cheat-Weg vereinheitlichen: Nur `money` bucht sauber (`extFlow`, `week.flow`, `minted`). `adminSet(cash)` und `adminPos` buchen nichts gegen und verzerren `unitNav`/Liga. Beide werden für Geldfelder über die saubere Buchung geleitet; Deckel in `admin.js:35` (1e15) und `:44` (1e12) angepasst. Weil Cheat-Geld voll mitzählt, bleibt so wenigstens die Rendite-Liga fair.
   - Überweisungen (`season.js:100`, 5 %/Tag) würden Cheat-Geld an Mitspieler verteilen: absolutes Tageslimit zusätzlich zum Prozentlimit.
2. **Zahlenformat** (`engine.js:62` `fmtBig`, 256 × `fmtE`)
   - Zentrale `fmtMoney(n,{compact})`: Kurzform ab 1 Mio in Listen/Karten, Vollwert im Tooltip/Detail; Stufen bis Billiarde; Nutzer-Umschalter Voll/Kurz.
   - Fallblatt-Hero (`ui/fx.js`), Chart-Achsenränder (`ui/chart.js`, `padR`), `.val`-Spalten anpassen. Log-Achse im Vermögenschart.

## Phase 1 – Geld-Skalierung ×100 und Vermögenssteuer

1. **Konstanten-Pass** (Liste wird nach Abschluss des Geld-Audits vervollständigt). Bereits bekannt:
   - Start 10.000 €, Tagesbonus 250 €, Zentralbank-Reserve 1 Mio. (`wrangler.jsonc`, `BANK_RESERVE`), Liga-Anteil, `TIER_REWARD` (`data.js:499`), `TIERS` (`data.js:486-497`, endet bei 5 Mrd. → neue Stufen darüber), Erfolgs-Prämien (`achievements.js`), Casino-Caps (`casino.js:10`), Eingabegrenzen im Worker (Sparrate 1e7, Festgeld 1e10, FX 1e12: `worker.js:93,104,121`), `CASH_RATE_CAP` 100.000 € (`data.js:522`), Lizenzpreise (`data.js:217`), Luxusgüter (`data.js:222`), Bank: `FAB.seed`, `LIGA.prize`, Zielboni, Desk-Limits, Mindestkapital, `HOLD.minCap`, Duell-/Überweisungsgrenzen (`season.js:61,100`).
   - Regel: wo möglich **prozentual** (Vermögen, Marktkap., Median-Vermögen) statt Festbetrag.
2. **Zentralbank-Reserve entkoppeln und mitwachsen lassen.** Fast jede Prämie hängt an der Reserve (1 Mio.): Tagesbonus, Liga, Saison, Erfolge, Stufen, Bank-Liga, Festgeld-/FX-Zinsen (`worker.js:293` `credit()`, `wealth.js:35-43`). Ein reicher Spieler leert sie mit einem Zinslauf, danach gibt es für alle keinen Bonus mehr. Maßnahmen: Reserve ×100, Zinsen auf Festgeld/FX als Geldschöpfung statt aus der Reserve, Prämien relativ zu Medianvermögen/Geldmenge, Admin-Feld für Reserve und Liga-Pool. Casino-Bankroll an Gesamtvermögen koppeln (`casino.js:41`), nicht an `Reserve·0,02`.
3. **Marktmodell bei viel Geld** (`engine.js:143`, `:735`): Mit ≥1e12 € lässt sich fast jede der 138 Aktien (Gesamt ~3,2e13) komplett aufkaufen. Positionsobergrenze/Meldepflicht je Aktie, Tageslimit am Marktvolumen, Kartell-/Konzentrationsregeln auch für Beteiligungen, Nachschub an neuen Börsengängen. Tiers über 5 Mrd. ergänzen (`data.js:486`), `fmtBig` bis Billiarde.
3. **Vermögenssteuer auf das Verrechnungskonto**
   - Progressiv auf freies Cash oberhalb eines Freibetrags (z. B. Staffel je Vielfachem des Medianvermögens), Abrechnung täglich/wöchentlich im `open`-Hook, Ertrag in die Zentralbank-Reserve (`ENV.fee`). Politik kann den Satz verändern (`M.pol.tax` existiert).
   - Wirkung: Cash horten lohnt nicht, Geld muss arbeiten (Depot, Firmen, Bank, Immobilien). Steuersätze und Freibeträge werden mit Simulation kalibriert, nicht geraten.
4. **Migration bestehender Konten (kein Reset):** Bargeld, Festgeld, Firmen- und Startup-Kassen, Schuldlimits und alle Prämien-/Reserve-Werte einmalig ×100, damit Altspieler nicht gegenüber neuen Konten verarmen. **Wertpapier-Stückzahlen bleiben unverändert**, weil der Aktienmarkt (138 Aktien, Gesamtwert ~3,2e13 €) nicht ×100 wächst; sonst würde `buyRoom` greifen. Gekaufte Firmen (`A.pe`), Startups und Banken behalten ihre Kennzahlen, nur die Kassen werden skaliert. Einmalig über Migrationsschritt in `normalizeAccount` mit Versionsmarke (`A.mig`), vorher Sicherung der Zeilen (Export im Admin). Vor dem Livegang Testlauf auf einer Kopie des Spielstands.
   - Ungeklärt, wird in der Umsetzung geprüft: Kredite (Lombard, LBO, Startup-/Privatkredite) werden mitskaliert, sonst sind sie sofort getilgt.

## Phase 2 – Bank & Firmen-Perks (Kern der Ideenliste)

1. **Branchen-Perks bei Übernahme**: `SECTOR_PERKS[sector]` wird in `complete()` (`ma.js:195`) gesetzt, wirkt in `quarter()` (`ma.js:231`) und `peFx`/`peAct` (`peops.js`), UI in `ui/views/companies.js`. Je Perk eine passive Fähigkeit, eine aktive Aktion mit Cooldown, Synergie bei Sektorbesitz, additiv und gedeckelt:
   - Finanzen: eigene Beteiligungsbank, senkt Bank-Lizenzschwelle. Energie/Versorger: stabiler Cashflow erhöht Kreditrahmen (`credit.js:82-96`), Preis-Hedging. Pharma: Pipeline mit Patentablauf. Tech/Semi: Kooperation mit eigenem Startup. Telekom/Medien: Reichweiten-Bonus in Pulse. Chemie/Industrie: Zulieferer-Vorteile für Startups. Auto/Konsum: Marken, Leasing. Immobilien: Sicherheit für Bankkredite.
2. **Bank ↔ Firma verbinden**: Spielerbank finanziert Übernahmen (LBO-Anteil heute „aus dem Nichts“, `ma.js:149`), Firmenkonto bei der Bank, Bank kennt `A.pe`.
3. **Bank-Ausbau** (`bank.js`, `bank-play.js`, `ui/views/bank.js`): Lizenzen je Geschäftsfeld (Konsortialführung, Verbriefung, Versicherung, Zahlungsverkehr, Custody), Zahlungsverkehr/Wechselgebühren (billig), Leasing, M&A-Beratung, Unternehmensanleihen-Platzierung, schärfere Aufsicht (LCR, Einlagensicherung, ansteckender Bank Run).
   - **Entschieden: Hausbank-Pflicht und echte Einlagen.** Jeder Spieler und jedes Startup wählt eine Hausbank (KI-Bank oder Spielerbank; Standard: eine KI-Bank, wechselbar mit Wartezeit). Das Verrechnungskonto und Startup-Kassen sind dort Einlagen: Zins nach `dr` der Bank, Bank hat eine echte Verbindlichkeit (`k.cust`), Einlagenmenge hängt an Ruf, Rating und Zinsvorsprung. Zahlungsverkehr und Wechselgebühren fließen an die Hausbank.
   - **Einlagensicherung:** Fonds aus einer Umlage auf alle Banken (Prozent der Kundeneinlagen, ENV.fee/ENV.collect). Fällt eine Bank, zahlt der Fonds Einlagen bis zu einer Grenze je Kunde (Medianvermögen-gekoppelt), darüber droht Verlust. Bank Run (CET1 < 8,5 % oder Pulse-Gerücht) betrifft echte Kunden; Auszahlungsstopp und Abwicklung brauchen klare UI und Warnungen. Altkonten werden bei der Migration einer KI-Bank zugeordnet.
   - Weiterhin offen für später: Versicherungssparte (Exploit-Gefahr, braucht Selbstbehalt und Wartezeit) und Bankenübernahme.
4. Mehr Tiefe für gekaufte Firmen: Standorte, Marke, Personal, Firmen-Ereignisdeck.

## Phase 3 – Geld-Senken & Endgame
Immobilienmarkt (neue Klasse `prop`, Bewertung in `totals()`, Lombard-fähig), Auktionshaus (Luxus, Pakete, Startup-Anteile; Gebühr als Sink; ersetzt starren 80 %-Rückkauf), viel mehr Luxus und Prestige (Sportteams, Stiftungen, Museen, Raumfahrt) mit neuen Erfolgsstufen oberhalb 1 Bio., High-Roller-Casino mit mitwachsenden Caps, VIP-Tischen, Jackpot und Lotterie, Broker-Upgrades (Gebühr sinkt gegen dauerhafte Zahlung), Blocktrade/OTC als Ventil für Marktimpact bei Großorders, Kartell-/Machtreaktion des Staates bei Marktdominanz.

## Phase 4 – Welt & Events
Event-Pool vervielfachen (Katastrophen, Skandale, Cyberangriffe, Pandemien, Wahlen; heute nur 4 Gerüchte, 11 Sektor-Termine, 11 Policies, 5 Makro-Meldungen), Krisen als Storylines (Staatsschulden-, Banken-, Währungskrise), Rating-Agenturen (Länder, Firmen, Spielerfirmen), Krypto-Klasse mit Regulierungsrisiko, physischer Rohstoffhandel/Futures, ~~Länder-Makro je Region~~ (verschoben in ein Folgeupdate, belastet das Free-Plan-Laufzeitbudget).

## Phase 5 – Mehrspieler-Tiefe
Gilden/Allianzen (auf Holdings-Mitgesellschaftern aufbauen), Übernahme-Abwehr (Giftpille, Weißer Ritter, feindliches Angebot mit Frist, KI-Gegenbieter), Insiderhandel-Aufsicht und Whistleblower (Aufsichts-Score aus `pulse.js` erweitern), Wirtschaftsspionage/Aktivisten, spielbare Zentralbank (Lobbying, Personalien), Optionsstrategien (Straddle, Spreads, Collar), Duell-/Überweisungsgrenzen skalieren.

## Phase 6 – Komplett-Redesign
1. Navigation nach Spielsystem gruppieren (Markt, Ventures, Bank, Makro/News, Pulse/Spieler, Spiel) statt 14 Tabs; mobil „Mehr“ als Kachel-Hub.
2. Tokens bereinigen (3 Dark-Mode-Pfade zusammenlegen, hartcodierte Casino-/Medaillen-Farben in Tokens), `DESIGN.md`.
3. Cockpit-Dashboard mit konfigurierbaren Widgets und „Nächste Aktion“-Leiste; Vermögen-nach-Quelle-Chart.
4. Themes inkl. Saison-Themes, Kontrast-Hoch; Vermögensstufen-Rahmen (Gold/Platin) für sehr reiche Konten.
5. Avatare/Profile mit Rang-Rahmen und Titeln; Share-Cards (Canvas→PNG); Sounds (opt-in, WebAudio) und Mikroanimationen/Skeletons.
6. Onboarding-Tour, „Neu im Update“-Banner, Leerzustände mit Handlungsaufforderung.
7. Ausgebaute Befehlspalette (gruppiert, Aktionen je System, zuletzt benutzt, Rechenmodus), sortierbare Tabellen-Komponente, Heatmap-Ausbau, Chart-Zugänglichkeit (Tastatur, Tabellenansicht), Kontrast-/A11y-Paket.

---

## Reihenfolge und Lieferung
Phase 0 → 1 → (2 ∥ 6.1–6.2) → 3 → 6 (Rest) → 4 → 5. Jede Phase als eigener Branch/PR mit eigener `BUILD`-Erhöhung und Migration, damit das Spiel zwischendurch lauffähig bleibt. Pro Phase: lokaler Test mit `wrangler dev`, Prüfung mit Extremwerten (1e13–9e13), Screenshot-Check Desktop und Handy, Laufzeit-Messung gegen das Free-Plan-Budget.

## Risiken
- Float-Genauigkeit ab ~9·10¹³ € (siehe Phase 0). Durch Hardcap begrenzt.
- Tick-Laufzeit im Free-Plan: Länder-Makro, Krypto, Immobilien nur mit billigen, seltenen Updates.
- Spielerzeilen im Durable-Object-Storage (größte heute ~0,72 MB bei 2 MB Limit): neue Felder sparsam.
- Balance: Bei „Cheat zählt voll mit“ kann ein Admin-Konto Rangliste und Übernahmen dominieren. Der Admin-Log macht es nachvollziehbar, die Vermögenssteuer und die prozentuale Skalierung dämpfen es.
- Gelände mit Spieler-gegen-Spieler-Verlust (Spielereinlagen, Versicherung) kann Frust erzeugen und wird deshalb als Option am Ende von Phase 2 entschieden.

## Entschieden (vorher offen)
Altkonten bleiben reich (kein Reset, Migration siehe Phase 1.4), Spielereinlagen mit Einlagensicherung und Hausbank-Pflicht auch für Startups, Länder-Makro verschoben, Steuer-Freibetrag am Medianvermögen.

## Noch offen
1. Anzahl aktiver Spieler (Limit 30) für Gilden/Auktionshaus.
2. Versicherungssparte und Bankenübernahme: später entscheiden.

## Phase 1 – Umsetzungsstand (Branch worktree-agent-a6621edd380de4851)
Umgesetzt: Konstanten ×100 (Start 1 Mio., Bonus 25.000, Hilfe 200.000, Reserve 100 Mio., Lizenzen, Luxus, Erfolge/Stufen/Prämien, Casino-Caps und Bankroll am Gesamtvermögen, Holding-/Bank-Konstanten, Überweisungen mit Tageslimit 1 Mrd.), 4 neue Stufen (1/3/10/30 Bio.), Zinsen auf Guthaben/Festgeld/FX und Creator-Einkommen als Geldschöpfung statt aus der Reserve, Admin-Felder Reserve und Ligapool, Tagesbonus wächst mit √(Medianvermögen/Start) (max. ×10), Migration (`public/scale.js`, `A.mig`/`bank.mig`/`M.mig`), Vermögenssteuer (`public/wtax.js`), Positionsobergrenze 35 % je Aktie und Tageslimit 3 × Tagesumsatz (min. 2 Mio. €) je Konto und Aktie bei Kauf/Leerverkauf (`engine.js`, `MKT`).
Vermögenssteuer, Staffel in Vielfachen des Medians (Freibetrag = 3 × Median, Median mind. 1 Mio.), Sätze p. a. auf den Teil darüber: 3–10× → 1 %, 10–50× → 3 %, 50–500× → 6 %, >500× → 10 %; × (M.pol.tax/30). Beispiel Median 10 Mio.: Guthaben 50 Mio. → 0,4 %, 100 Mio. → 0,7 %, 1 Mrd. → 4,3 %, 50 Mrd. → 9,6 % effektiv. Läuft täglich auf, Abbuchung zum Wochenwechsel (max. 50 % des Guthabens), Ertrag in die Reserve.
Migration: Bargeld (nur positiv), Festgeld, FX, Firmen- und Startup-Kassen, Sparpläne, Duell-Treuhand, Zentralbank ×100; Schulden und Wertpapier-Stückzahlen unverändert (sonst Margin Call). Sprung wird als Einzahlung gebucht (Rendite unverändert). Getestet mit einem Altstand (Konto 10.000 → 1.000.000, Rendite/Wochenliga unverändert).

## Status nach dem Zusammenführen (2026-12-20)
Alle Phasen (0–6) sind auf `claude/busy-thompson-nzovuy` zusammengeführt, BUILD `2026-12-20.1`. Geprüft: `node --check` auf allen JS-Dateien, `wrangler dev`, Registrierung, alle 23 registrierten Ansichten laden ohne Konsolenfehler (Desktop 1280 px und 390 px), Cockpit und Startwert 1 Mio € sichtbar. **Nicht gedeployt.**

Offen (aus den Agentenberichten): Schulden/Startup-Bewertungen/Bankbilanz nicht ×100 skaliert; alte `eq`-Verlaufshistorie nicht umgerechnet; Bank-UI zeigt rohe `BANK.licNW`; Reserve kann bei großen Pleiten oder Casino-Bankroll negativ werden; Median zählt Cheat-Konten mit; keine Admin-UI für Einlagensicherung/`x2`; Auktion, Abwehr, Aufsicht, Aktivisten, Zentralbank nur offline getestet; Balance nicht kalibriert; Laufzeit im Free-Plan ungemessen; Safari/Firefox ungetestet. Später: Länder-Makro, Versicherungssparte, Bankenübernahme.
