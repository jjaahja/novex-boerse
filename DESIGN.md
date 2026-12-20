# NOVEX – Design-System „Broker 2.0“ (Redesign Phase 6)

Vanilla-JS, kein Build. Schrift **Geist** (Text) und **Geist Mono** (Zahlen, Beschriftungen). Warmes Grau, 1-px-Linien, Kennfarbe je Spielsystem.

## Dateien
| Datei | Zweck |
|---|---|
| `public/index.html` | Basis-CSS und **Tokens** (`:root`, ein einziger Dunkel-Block `:root[data-theme="dark"]`) |
| `public/ui/redesign.css` | Neue Komponenten und Themes (lädt nach dem Inline-CSS). Neue Stile gehören hierher |
| `public/ui/theme-boot.js` | Blockierend im `<head>`: setzt Theme-Attribute vor dem ersten Zeichnen (CSP erlaubt kein Inline-Script) |
| `public/ui/theme.js` | Umschalten und Speichern der Darstellung, Vermögensstufen-Rahmen |
| `public/ui/nav.js` | **Zentrale NAV-Konfiguration** (Gruppen, `registerView`) |

## Tokens
- Flächen/Text: `--bg --bg2 --fg --fg2 --mute --line --line2`; Bedienelemente-Rand `--ctl` (≥ 3:1 Kontrast, WCAG 1.4.11). `--mute` ist AA (≥ 4,5:1) auf `--bg`.
- Zustände: `--up --dn --warn` und Hintergründe `--upbg --dnbg --warnbg`.
- Kennfarben je Spielsystem: `--sys-mkt` (Petrol), `--sys-ven` (Violett), `--sys-bank` (Blau), `--sys-mac` (Bernstein), `--sys-pulse` (Magenta). Zone der Ansicht: `--zone` (`data-zone` am `<html>`).
- Akzent `--acc` (Standard = `--fg`, Saison-Look färbt ihn; Primärbuttons `--btn`).
- Casino: `--cs-red --cs-black --cs-green --cs-felt --cs-gold`. Medaillen: `--med-bronze|silver|gold|plat|dia` (+ `-fg`). Stufenrahmen: `--frame-gold --frame-plat`.
- Quellen-Diagramm: `--src0 … --src7`.
- **Regel:** keine neuen Hex-Farben in Komponenten – Token anlegen (hell + dunkel).

## Themes (Attribute am `<html>`)
`data-theme="light|dark"` (immer aufgelöst, nie `auto`), `data-contrast="hi"`, `data-oled="1"` (nur dunkel), `data-season="0–3"`, `data-fs="115|130"`, `data-calm="1"`. Es gibt **keinen** `@media (prefers-color-scheme)`-Pfad im CSS; das System-Theme löst `theme.js` per `matchMedia` auf.

## Komponenten
- Navigation: Top-Leiste mit Gruppen-Dropdowns (`.ng`, `.ng-menu`), mobil unten 5 Einträge + Kachel-Hub „Mehr“ (`.hub-t`). Badges: `.badge` (Punkt), `.pcnt` (Zahl).
- Cockpit: Widgets `.wd[data-w]` (Reihenfolge per CSS `order`), Leiste `.next`, Checkliste `.chk`, Banner `.upd`.
- Tabellen: `ui/table.js` (`.stbl`, sortierbar, mobil Karten über `data-l`).
- Avatare: `ui/profile.js` (`.avp`, Rang-Symbol, Rahmen `.frame-gold|plat` über `S.tierFrame(tierIndex)` – **nur** Rang in `TIERS`, nie Eurobeträge).
- Palette (`Strg+K`): Gruppen, zuletzt benutzt, Rechenmodus.

## Do / Don't
- Do: Zahlen in `var(--fn)`; Farbe nie allein als Information (Vorzeichen/Pfeil dazu); Fokus sichtbar lassen.
- Do: Animationen nur transform/opacity und hinter `calm()` (`ui/fx.js`) bzw. `data-calm`.
- Do: Neue Ansichten über `registerView` anmelden, Routen-Schlüssel nie umbenennen.
- Don't: eigene `prefers-color-scheme`-Blöcke, hartcodierte Farben, `overflow:auto` auf Containern mit Dropdowns, Inline-Skripte (CSP).
