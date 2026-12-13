# NOVEX – Architektur und Umsetzungsplan (Ausbau Makro, Politik, Kredit, Übernahmen)

## Bestand (Analyse)

| Bereich | Umsetzung |
|---|---|
| Tech-Stack | Vanilla-JS-ES-Module ohne Build-Schritt. Cloudflare Worker + Durable Object (SQLite-Storage, WebSocket-Hibernation). |
| Ordner | `public/` (Browser + gemeinsame Logik), `public/ui/` (Ansichten), `src/worker.js` (Server). |
| State | Ein Markt-Objekt `M` (Kurse, Nachrichten, Termine) im Durable Object. Konten `A` getrennt je Spieler. Geheimes liegt in `M.sec` und geht nie an den Browser. |
| Simulations-Loop | `advanceTo()` → `step()` (Faktormodell: Markt × Beta + Sektor + Einzelwert, Phasen-Drift). Dazu die Hooks `gap`, `open`, `close`, `step` und `mark`, über die die Module angebunden sind. |
| Module | `engine.js` (Markt, Orderbuch, Derivate, Konten), `events.js` (Marktphasen, Zentralbank, Inflation, Quartalszahlen, Dividenden, Gerüchte), `wealth.js` (Zinsen, Festgeld, Sparpläne, Devisen, Kredit, Analyse). |
| UI | `store.js` (Zustand, Aktionen), `parts.js` (Zeilen, News), `chart.js`, `glossary.js` (Info-Popover), je Ansicht eine Datei unter `views/`. |

## Neue Module

1. **`public/macro.js`** – kausale Volkswirtschaft (`M.mac`), täglich bei Börsenöffnung:
   - BIP-Wachstum ← Marktphase, Konjunkturpakete, Zölle, Realzins, Konsumklima
   - Arbeitslosigkeit ← Okun-Gesetz
   - Konsumklima ← BIP, Inflation, Arbeitslosigkeit, Börse
   - Geldmenge ← Leitzins
   - Energie ← Ölpreis
   - Inflationstrend ← Konjunktur, Geldmenge, Energie, Zölle. Daraus kommen die Erwartung und das Ergebnis der VPI-Termine.
   - Taylor-Regel ← Inflation, BIP, Arbeitslosigkeit. Sie bestimmt die Wahrscheinlichkeiten beim Zinsentscheid.
   - Je Aktie wirken Sensitivitäten (Zins, Inflation/Preissetzungsmacht, Konjunktur, Zölle) als laufende Drift und als Schock bei Terminen.
   - Devisen reagieren auf die Zinsdifferenz, Zölle und das Konsumklima (Franken als sicherer Hafen).
2. **`public/politics.js`** – Politik-Storylines mit Vorlauf: Gerücht/Entwurf (mit Wahrscheinlichkeit) → Termin im Kalender → Entscheidung. Die Arten:
   - Zölle und Gegenzölle
   - Konjunkturpaket
   - Steuerreform
   - Deregulierung
   - Kartellverfahren
   - Exportverbot
   - Verteidigungsetat
   - Handelsabkommen

   Zölle sind dauerhafter Zustand (`M.pol.tar`) und wirken auf Margen (EPS der nächsten Quartalszahlen), Inflation, BIP und Devisen.
3. **`public/credit.js`** – Lombardkredit:
   - Beleihungsquote je Wert: Staatsanleihen 85 %, breite ETFs 70 %, Blue Chips 55 %, volatile Nebenwerte 0–25 %
   - Live-Monitor
   - Margin Call mit Frist (240 Handelsminuten), danach Teil-Liquidation auf 85 % Auslastung
   - Notbremse bei 125 %
   - Unternehmenskredit ab „Fondsmanager“, mit Bonität aus Verschuldung und Cashflow
4. **`public/ma.js`** – Beteiligungen und Übernahmen:
   - Ab 5 % Bilanz-Einblicke, ab 25 % Abstimmung Dividende/Reinvestition
   - Übernahmeangebot mit Prämie, finanziert aus Cash, Lombard und LBO-Kredit. Die Annahmefrist läuft bis zur nächsten Börseneröffnung.
   - Mindestpreis `minPrice(x)`: 3-Monats-Durchschnitt und höchster Paketpreis der letzten 6 Monate (`M.ma.minP`)
   - Andienen: `tender` setzt `bid.tn[uid]`. Auswertung zur Eröffnung: reach = (eigene + angediente + Annahmequote × Streubesitz) / Aktien; Pfandaktien der Banken werden über `ENV.bkTender` (ploan.js) verwertet
   - Bei Erfolg ohne verbliebene Mitspieler: Delisting (Index, ETFs und Fonds werden bereinigt, Derivate ausgezahlt). Mit verbliebenen Mitspielern: Aktie bleibt notiert, `M.ma.ctrl[id]`, LBO als Akquisitionskredit in `A.loans`
   - Paketverhandlung `M.ma.pk` (`pkOffer`, `pkCounter`, `pkAccept`, `pkDecline`): außerbörsliche Übertragung, Gegenangebote, Ablauf im `open`-Hook
   - „Meine Unternehmen“ mit Quartalsrechnung, Strategien und Börsengang (IPO); Steuerung in **`public/peops.js`** (`peAct`, `peFx` vor und `peAfter` nach der Gewinnrechnung in `quarter()`), Firmenkasse `co.cash` zählt in `coValue`
4c. **`public/ploan.js`** – Privatkredite der Spielerbanken (`M.pl`, `A.bl`, Kreditbuch `k.pln`). Organkredit `plOwn`: Inhaber leiht bei der eigenen Bank ohne Anfrage (Datensatz mit `own: 1`, Grenze nur `bankCanLendPl`/CET1), gleicher Helfer `grant` wie `plAccept`.
4b. **`public/holders.js`** – Aktionärsregister: Der `step`-Hook (nur Server, `ENV.srv`) schreibt `M.sh = { id: [[uid, Name, Stück]] }` (Spieler, Holdings, Pfandaktien `bk:uid`) und meldet Stimmrechtsschwellen (`A.ms`). `othersQty` (Server exakt über `ENV.accounts()`, Browser aus `M.sh`) begrenzt `buyRoom`/`fillRoom` in `engine.js` über `ENV.othersQty`. `M.sh` geht im Takt mit (`g.sh`, nur bei Änderung).

## Holdings (`public/holding.js`)

Umsetzung in Phasen. Phase 1 (fertig): Gründung, Einlage/Entnahme, Auflösung, Handel als Holding, Bewertung, Verwaltungsgebühr. Phase 2 (fertig): Wertpapiere, übernommene Firmen, Startup und Bank einbringen und zurückholen, Übernahmen durch die Holding, Steuervorteil. Phase 3 (fertig): Kredite, Insolvenz, Durchgriffshaftung, Admin-Werkzeuge. Phase 4: Mitgesellschafter, Holding in Holding, Börsengang.

- Eine Holding `H` ist ein kontoähnliches Objekt (`newAccount` + `kind: 'hold'`, `own`, `gf`, `fd`, `hs`). Deshalb laufen Orders, Dividenden, Kupons, Zinsen, Squeeze-out und Bezugsrechte ohne Sonderfall.
- Gespeichert in der SQLite-Tabelle `holdings(id, v)`. `ENV.accounts()` liefert Spieler **und** Holdings; Rangliste, Liga, Saison und `MAX_USERS` sehen nur `this.accts`.
- Kennung `H.uid = 'h' + id` (Spieler-uids sind Zahlen). `ENV.dirty(H)` → eigene Dirty-Menge, `ENV.note(H)` → Verlauf der Holding und Meldung an den Geschäftsführer, `ENV.event(H)` wird ignoriert (keine Erfolge/Stufen). Der 15-Minuten-`mark`-Hook läuft für Holdings nicht.
- Bewertung: Plug-in `ENV.holdVal(A)` in `totals()` (Feld `hold`) = Anteil × Eigenkapital (nie negativ). Der Wert zählt zur Kernrendite; Einlagen/Entnahmen sind für den Spieler vermögensneutral (Kategorie `hold`), für die Holding Ein-/Auszahlungen (`extFlow`, Kategorie `cap`).
- Aktionen: `hfound`, `hdep`, `hwd`, `hclose`, `hname`, `hdrip`. Für `order`, `cancel`, `fund`, `corp`, `watch` wählt das Feld `as` die Holding; der Server prüft Geschäftsführer, Leerverkaufsverbot und Mindest-Eigenkapital (`holdOrderCheck`).
- Einbringen/Zurückholen (`hput`/`htake` Wertpapiere, `hputpe`/`htakepe` Firmen, `hputl`/`htakel` mit `k: 'v'|'b'` Startup/Bank): nur Alleingesellschafter und Geschäftsführer. Für den Spieler vermögensneutral, für die Holding Kapitalfluss (`cap`). Zurückholen: `HOLD.backFee` (2 %) vom aktuellen Wert aus dem Guthaben der Holding.
- Startup und Bank bleiben in `A.venture`/`A.bk` (Steuerung über `A.uid`), Eigentum über den Verweis `o.hold = H.hid` und `H.lnk = { v, b }`. `holding.js` umhüllt `ENV.ventVal`, `ENV.bankVal`, `ENV.ventLV` (Wert zählt genau einmal, Kreditsicherheit nur ohne Verweis). `ENV.payee(A, 'v'|'b')` lenkt Gehalt, Secondary, Exit, Einlage, Börsengang (Gründeraktien) und `bankCapital` an die Holding; `ENV.unlink` löst den Verweis nach Exit/Börsengang, veraltete Verweise räumt der `open`-Hook auf. Beim Einbringen gleicht `coreFlow` die Kernrendite des Spielers aus.
- Übernahmen: `bid`, `vote`, `strat`, `ipo` gehen mit `as` an die Holding (`ma.js` arbeitet mit jedem kontoähnlichen Objekt). `taxOf(A)`: 15 % (`PE_TAX_HOLD`) statt 25 % (`PE_TAX`). `sectorControl` summiert über `ENV.group(A)` (Spieler + Holdings). Ereignisse `takeover`/`ipo` einer Holding zählen für den Geschäftsführer.
- Kredite: `credit`, `loan`, `repay` mit `as`. `creditRate` schlägt für Holdings `HOLD_CREDIT_ADD` auf; Margin Call (`credit.js`) und Zinsen (`wealth.js`) laufen über `ENV.accounts()`. `ENV.insMalus` verschlechtert das Rating (`bonity`) ein Jahr nach einer Insolvenz.
- Haftung: Monatlich (mit der Verwaltungsgebühr) wird `H.ekq = { t, q }` gespeichert. Der `step`-Hook von `holding.js` (nach dem Margin Call) löst bei `totals(H).total < 0` `holdInsolvency` aus: verwerten (`realize`), Kredite tilgen, Fehlbetrag an den Geschäftsführer (Durchgriff bei `ekq.q < HOLD.pierce`) oder an die Reserve (`ENV.loss`), Rest an die Gesellschafter, dann `dropHold`; beim Gründer `hft` (Sperrfrist) und `hIns` (Malus).
- Gesellschafter (Phase 4): `H.own = [{ o: 'u<uid>' | 'h<hid>', s, n }]`. `issue(H, E, amt)` gibt neue Anteile zum NAV aus (Einlage, Beitritt), `holdExit` findet zum NAV minus `HOLD.exitDisc` ab. `fixGf(H)` macht den größten Gesellschafter zum Geschäftsführer (Anteile einer Mutter-Holding zählen für deren Geschäftsführer) und läuft rekursiv in die Töchter. Einladungen liegen in `H.inv` und gespiegelt beim Eingeladenen in `A.hinv`. `seatOf(A, H)` liefert die Einheit, über die ein Spieler beteiligt ist (er selbst oder seine Mutter-Holding); Einbringen und Einlage laufen von dort.
- Tochter-Holdings: `hfound` mit `as` = Mutter; `H.parent`, Register `[{ o: 'h<mutter>', s: 1 }]`, die ID steht in `Mutter.hs`. `holdVal` bewertet rekursiv über `hs`. Der Worker schickt mit `holdsFor(A)` alle Nachfahren und pusht an `holdPeople(H)` (alle Spieler hinter dem Register plus Geschäftsführer). Durchgriff zahlt zuerst die Mutter; `realize` löst Töchter vorher mit `holdForceClose` auf.
- Börsengang: `holdIpo` legt mit `addStock` eine Aktie an (`x.hold = hid`, `x.player = H.uid`), verteilt Aktien an die Gesellschafter und leert `H.own`; `H.listed` ist der Ticker. `ENV.ventReport` liefert für Holding-Aktien die NAV-Veränderung je Aktie (keine Überraschung, `gap` holt große Abstände auf), der `open`-Hook zieht `x.f` zum NAV je Aktie (`anchor`) und setzt den Geschäftsführer nach dem größten Aktienbesitz. `placeBid` und `vote` lehnen Holding-Aktien ab. Bei Insolvenz verteilt `settle` den Rest je Aktie, `delist` bucht alle Stücke aus.
- Startup- und Bankwert für Mitgesellschafter: Der Browser kennt nur das eigene Konto; der Server legt `H.ext = { v, b }` als Schnappschuss in die Holding (`snapExt`, bei jeder Eigenkapital-Marke).
- Spieler entfernt (Admin `delete`/`reset`): Der Worker ruft vorher `holdLeave(uid)` auf. Alleingehörte Holdings verschwinden samt Töchtern (`purge`), bei gemeinsamen wird der Anteil zum NAV an die Reserve abgefunden (`ENV.fee`), Einladungen und Verweise werden gelöst. `fixGf(H, 0, skip)` bestimmt den neuen Geschäftsführer ohne den entfernten Spieler (Mütter zuerst). Bei einer Liquidation deckt `shortTakeover(x, 0, true)` Leerverkäufe als „Liquidation“ ein.
- Admin (`/api/admin`): `holds`, `hold`, `hset`, `hpos`, `hins` (Insolvenz), `hdrop` (`holdForceClose`, ohne Durchgriff und Malus); Tab „Holdings“ in der Admin-Konsole.
- Browser: `S.H` (Holdings des Spielers) aus `/api/state`, Aktionsantworten (`holds`) und WebSocket `{ type: 'hold' }`; `ENV.hold` zeigt darauf, damit `totals()` im Browser gleich rechnet.

## Vermögensmodell

`Nettovermögen = Verrechnungskonto + Depot + Hebelprodukte + Fremdwährung + Festgeld + Beteiligungen (Eigenkapitalwert) + Holding-Anteile + Luxus − Unternehmenskredite`

Der Lombardkredit ist ein negatives Verrechnungskonto. Alle Buchungen laufen über den Geldfluss (`book`), neu dazu kommen die Kategorien `pe` und `loan`.

## UI

- Neue Ansichten **Makro** und **Unternehmen**
- Neuer Konto-Reiter **Kredit**
- In der Detailansicht: Beteiligungsleiter und Übernahme-Ablauf
- News-Kategorien: Alle, Mein Portfolio, Quartalszahlen, Politik & Zölle, Makro & Zentralbank, M&A & Übernahmen
- Bernstein (`--warn`) nur für Kredit-Risiko und Marktstatus

## Persistenz und Migration

Alle Init-Hooks ergänzen fehlende Felder bestehender Märkte und Konten. Neue Nebenwerte kommen über `buildMissing()` dazu. Der Browser lädt nach Delisting oder IPO neu (`resync`).

## Ausbau 2: Auto-Orders, Detailansicht, mehr Unternehmen

Analyse:
- Navigation läuft über `app.js` (Hash-Routen, `S.UI.back`).
- Positionen liegen in `A.pos[id] = { qty, cost, t0, inc, rz }`.
- Die Order-Engine `executeMarket`/`placeOrder` kennt Limit- und Stop-Orders mit Reservierung.
- Der Chart (`chart.js`) zeichnet Linie oder Kerzen mit Fadenkreuz.

Umsetzung:
1. **`public/auto.js`**: Stop-Loss, Take-Profit und Trailing-Stop für Wertpapiere, Hebelprodukte (auf den Basiswert) und Fremdwährung.
   - Die Menge wird als Anteil der Position gespeichert. Manuelle Verkäufe verkleinern die Order automatisch, es bleiben keine Geister-Orders.
   - OCO-Gruppen.
   - Prüfung bei jedem Markt-Schritt. Bei einer Kurslücke wird zum Marktpreis ausgeführt, mit Hinweis.
   - Persönliche Meldungen im News-Feed.
   - Fonds und eigene Unternehmen sind ausgeschlossen, mit Begründung.
2. **Detailansicht**:
   - Eigene Position oben (Wert, Rendite, Tag, Gewichtung, Einstand gegen Kurs, Erträge).
   - Zeiträume 1T/1W/1M/1J/Max, im Chart Einstand-, SL-, TP- und Trailing-Linien sowie Kauf- und Verkaufsmarker.
   - Produktspezifische Kennzahlen (Wachstum, Zins- und Zollempfindlichkeit, LTV, Restlaufzeit, ETF-Schwerpunkte).
   - Gefilterte News, Aktionsleiste mit „Absichern“.
3. **Navigation**:
   - Detailansichten bekommen einen eigenen Verlaufseintrag.
   - Scroll-Position und Filter bleiben beim Zurückgehen erhalten.
   - Schnellaktionen in der Depotliste.
4. **40 weitere Unternehmen**, zwei neue Branchen (Versorger, Immobilien), Heimatregion Fernost.

## Effizienz (Cloudflare Free)

Gemessen mit 123 Instrumenten:

| Messgröße | Vorher | Nachher |
|---|---|---|
| Live-Takt | ca. 92 KB | ca. 16 KB |
| Startdaten | ca. 8,7 MB | ca. 1,2 MB |

So wurde das erreicht:
- Kompakter Takt: Arrays, gemeinsame Kerzenminute, nur geänderte Felder, neue Umsätze und News als Delta, 7 Stellen Genauigkeit.
- Fortlaufende Nummer `seq`: Verpasst der Browser einen Takt, lädt er den Stand neu.
- Lange Kursverläufe kommen erst bei Bedarf über `/api/hist`.

Weitere Werte:
- CPU je 5-Sekunden-Takt: unter 1 ms
- Geschriebene Zeilen: ca. 830 pro Stunde bei offener Börse (Limit: 100.000 pro Tag)
- Größte Speicherzeile: ca. 0,72 MB (Limit: 2 MB)
- Stundenkerzen für „1W“ liegen in den vorhandenen Kerzenzeilen.
