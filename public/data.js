// NOVEX Börse – Stammdaten und Spielregeln (gemeinsam für Browser und Server). Alles frei erfunden.

/* ---------- Stammdaten ---------- */
export const SECTORS = { tech: 'Software & Internet', semi: 'Halbleiter', auto: 'Automobil', fin: 'Finanzen', cons: 'Konsum', energy: 'Energie', health: 'Gesundheit', ind: 'Industrie', tel: 'Telekom', chem: 'Chemie', util: 'Versorger', realty: 'Immobilien' };
export const CSECT = { prec: 'Edelmetalle', ener: 'Energie', metal: 'Industriemetalle', agri: 'Agrar' };
export const STOCKS = [
  ['MVDA', 'Mvidia Corp.', 'semi', 168.40, 24.4, 1.6, 0.50, 0.0070, 46, 0.0003, 'Weltmarktführer für KI-Beschleuniger und Grafikprozessoren.'],
  ['PEAR', 'Pear Inc.', 'tech', 212.80, 15.0, 1.1, 0.26, 0.0030, 33, 0.0045, 'Smartphones, Tablets und ein geschlossenes App-Ökosystem.'],
  ['MHRD', 'Macrohard Corp.', 'tech', 405.10, 7.4, 1.0, 0.24, 0.0030, 35, 0.0075, 'Betriebssysteme, Büro-Software und Cloud-Infrastruktur.'],
  ['ABET', 'Alphabeat Inc.', 'tech', 252.30, 12.1, 1.1, 0.30, 0.0030, 24, 0.0035, 'Suchmaschine, Werbenetzwerk und Videoplattform.'],
  ['AMZS', 'Amazonas Retail', 'cons', 198.60, 10.6, 1.2, 0.32, 0.0040, 38, 0, 'Online-Versandhandel und Cloud-Dienste.'],
  ['TSLR', 'Tesler Motors', 'auto', 365.20, 3.2, 2.0, 0.60, 0.0200, 120, 0, 'Elektroautos, Batteriespeicher und Robotaxi-Pläne.'],
  ['MTVR', 'Metaversum Platforms', 'tech', 590.50, 2.5, 1.3, 0.38, 0.0050, 27, 0.0034, 'Soziale Netzwerke, Messenger und VR-Brillen.'],
  ['SAPF', 'Sapfire Software', 'tech', 205.40, 1.23, 0.9, 0.28, 0.0030, 42, 0.0110, 'Unternehmenssoftware für Buchhaltung und Logistik.'],
  ['SIMZ', 'Siemenz AG', 'ind', 218.30, 0.79, 1.0, 0.25, 0.0030, 19, 0.0240, 'Automatisierung, Zugtechnik und Medizintechnik.'],
  ['ALNX', 'Allianx SE', 'fin', 345.60, 0.385, 0.8, 0.20, 0.0025, 13, 0.0460, 'Versicherungen und Vermögensverwaltung.'],
  ['DBNK', 'Deutsche Bunk AG', 'fin', 26.42, 1.95, 1.4, 0.35, 0.0060, 10, 0.0260, 'Universalbank mit großem Investmentbanking.'],
  ['VWGN', 'Volkswagon AG', 'auto', 92.18, 0.50, 1.2, 0.30, 0.0050, 4.5, 0.0680, 'Massenhersteller von Pkw und Nutzfahrzeugen.'],
  ['BMVW', 'BMV Motorenwerke', 'auto', 78.04, 0.64, 1.1, 0.28, 0.0040, 6, 0.0560, 'Premium-Autos und Motorräder.'],
  ['ADBS', 'Adibas AG', 'cons', 182.50, 0.178, 1.0, 0.30, 0.0060, 32, 0.0110, 'Sportartikel, Schuhe und Bekleidung.'],
  ['NSTL', 'Nestlo SA', 'cons', 81.20, 2.6, 0.5, 0.17, 0.0020, 17, 0.0380, 'Nahrungsmittel, Kaffee und Tiernahrung.'],
  ['KOKA', 'Koka-Kolo Co.', 'cons', 63.10, 4.3, 0.6, 0.16, 0.0020, 24, 0.0300, 'Erfrischungsgetränke in über 200 Ländern.'],
  ['EXXF', 'Exxoff Energy', 'energy', 104.30, 4.3, 0.8, 0.25, 0.0030, 13, 0.0350, 'Öl- und Gasförderung, Raffinerien.'],
  ['SHLL', 'Shall plc', 'energy', 31.55, 6.1, 0.8, 0.24, 0.0030, 11, 0.0400, 'Integrierter Energiekonzern mit Flüssiggasgeschäft.'],
  ['PFZR', 'Pfizzer Inc.', 'health', 24.80, 5.7, 0.6, 0.22, 0.0040, 9, 0.0650, 'Impfstoffe und verschreibungspflichtige Medikamente.'],
  ['NVNO', 'Novanordo A/S', 'health', 54.10, 4.4, 0.9, 0.38, 0.0060, 18, 0.0250, 'Diabetes- und Abnehmmedikamente.'],
  ['ABZZ', 'Airbuzz SE', 'ind', 196.20, 0.79, 1.1, 0.28, 0.0030, 28, 0.0100, 'Verkehrsflugzeuge, Hubschrauber und Raumfahrt.'],
  ['TTEL', 'Telekom Teutonia', 'tel', 30.20, 4.98, 0.5, 0.18, 0.0020, 14, 0.0300, 'Mobilfunk, Festnetz und Glasfaser.'],
  ['QNTX', 'Quantix Computing', 'tech', 14.20, 0.30, 2.4, 0.95, 0.0500, -1, 0, 'Quantencomputer-Start-up, noch ohne Gewinn.'],
  ['SOLR', 'Solaris Energie', 'energy', 7.82, 0.50, 1.6, 0.70, 0.0200, 31, 0, 'Solarparks und Heimspeicher, hoch verschuldet.'],
  // ab hier: nicht im WELTIX 24 enthalten
  ['NTFX', 'Netflux Inc.', 'tech', 612.40, 0.43, 1.2, 0.36, 0.0050, 41, 0, 'Streamingdienst mit eigenen Serien und Filmen.'],
  ['JPMG', 'JP Morgen Chase', 'fin', 218.70, 2.85, 1.1, 0.24, 0.0030, 13, 0.0220, 'Größte Bank des Landes: Privatkunden, Investmentbanking, Vermögensverwaltung.'],
  ['VIZZ', 'Vizza Payments', 'fin', 286.30, 1.95, 0.9, 0.20, 0.0025, 30, 0.0075, 'Kreditkarten-Netzwerk und digitale Zahlungen.'],
  ['HRMZ', 'Hermez SCA', 'cons', 2210.00, 0.105, 0.9, 0.27, 0.0020, 52, 0.0080, 'Luxusmode, Lederwaren und Seidentücher mit langen Wartelisten.'],
  ['RHST', 'Rheinstahl Defence', 'ind', 548.00, 0.0435, 0.7, 0.42, 0.0120, 38, 0.0090, 'Panzer, Munition und Flugabwehr – profitiert von steigenden Verteidigungsetats.'],
  ['LUFZ', 'Lufthanza AG', 'ind', 6.84, 1.2, 1.4, 0.38, 0.0080, 6, 0.0440, 'Fluggesellschaft mit Drehkreuzen in Frankfurt und München.'],
  ['BSFA', 'Basfa SE', 'chem', 44.30, 0.89, 1.1, 0.26, 0.0040, 21, 0.0770, 'Chemiekonzern: Kunststoffe, Agrarchemie und Batteriematerialien.'],
  ['CBZE', 'Coinbaze Global', 'fin', 245.60, 0.25, 2.2, 0.80, 0.0300, 45, 0, 'Kryptobörse – schwankt mit dem Bitcoin-Kurs.'],
  // Nebenwerte – realistische Übernahmeziele
  ['KRNH', 'Brauerei Kranich AG', 'cons', 3.80, 0.0032, 0.5, 0.30, 0.0040, 14, 0.045, 'Familienbrauerei mit drei Biermarken und eigener Mälzerei.'],
  ['RTST', 'Ruhrtal Stahl AG', 'ind', 12.40, 0.0068, 1.3, 0.45, 0.0060, 9, 0.030, 'Spezialstahl für Maschinenbau und Windkraft aus dem Ruhrgebiet.'],
  ['MDVO', 'Medivio Diagnostics', 'health', 21.50, 0.0075, 0.9, 0.48, 0.0060, 28, 0, 'Schnelltests und Labordiagnostik für Kliniken.'],
  ['NWDT', 'Nordwind Turbinen', 'energy', 9.60, 0.0350, 1.3, 0.55, 0.0080, 35, 0, 'Baut Windkraftanlagen für Nord- und Ostsee.'],
  // Erweiterung: weitere Konzerne aus aller Welt
  ["OKRL", "Orakel Systems", 'tech', 168.00, 2.8, 1.0, 0.28, 0.003, 32, 0.01, "Datenbanken und Cloud-Infrastruktur für Großkonzerne."],
  ["SLSF", "Salesfarce Inc.", 'tech', 268.00, 0.96, 1.1, 0.3, 0.004, 45, 0.006, "Kundenmanagement-Software aus der Cloud."],
  ["ADOB", "Adobo Systems", 'tech', 480.00, 0.44, 1.1, 0.3, 0.004, 38, 0, "Software für Bildbearbeitung, Design und PDF."],
  ["SPTF", "Spotifly Technology", 'tech', 420.00, 0.2, 1.3, 0.42, 0.008, 80, 0, "Musik- und Podcast-Streaming."],
  ["UBRX", "Uba Technologies", 'tech', 72.00, 2.1, 1.3, 0.4, 0.006, 30, 0, "Fahrdienste und Essenslieferung per App."],
  ["ZLND", "Zalandi SE", 'cons', 31.00, 0.26, 1.4, 0.42, 0.008, 28, 0, "Online-Modehändler für ganz Europa."],
  ["TSMK", "Taiwan Semikon", 'semi', 168.00, 5.2, 1.3, 0.38, 0.004, 24, 0.014, "Auftragsfertiger für fast alle Hochleistungs-Chips."],
  ["ASMR", "ASMR Lithography NV", 'semi', 690.00, 0.39, 1.3, 0.38, 0.005, 36, 0.009, "Einziger Hersteller von EUV-Belichtungsmaschinen."],
  ["INTL", "Intal Corp.", 'semi', 24.00, 4.3, 1.1, 0.4, 0.007, -1, 0.02, "Prozessoren für PCs und Rechenzentren, im Umbau."],
  ["AMDX", "AMB Devices", 'semi', 152.00, 1.62, 1.7, 0.5, 0.009, 110, 0, "Prozessoren und KI-Beschleuniger."],
  ["INFN", "Infinion AG", 'semi', 34.00, 1.3, 1.4, 0.38, 0.006, 24, 0.01, "Leistungshalbleiter für Autos und Energietechnik."],
  ["MBNZ", "Merzedes-Benz Group", 'auto', 62.00, 1.0, 1.1, 0.28, 0.004, 6.5, 0.085, "Premium-Autos und Transporter."],
  ["PRSH", "Porsha AG", 'auto', 64.00, 0.91, 1.1, 0.3, 0.004, 15, 0.036, "Sportwagen mit Kultstatus."],
  ["BYDX", "BYT Auto", 'auto', 32.00, 2.9, 1.2, 0.45, 0.006, 22, 0.01, "Größter Hersteller von E-Autos und Batterien."],
  ["GSAC", "Goldmann Sax", 'fin', 560.00, 0.32, 1.3, 0.28, 0.003, 16, 0.02, "Investmentbank und Vermögensverwalter."],
  ["BRKS", "Berkshore Hathaway", 'fin', 470.00, 2.16, 0.8, 0.16, 0.002, 22, 0, "Beteiligungsholding mit Versicherungen und Industrie."],
  ["MCHR", "Münchner Rück", 'fin', 470.00, 0.13, 0.7, 0.19, 0.002, 13, 0.033, "Rückversicherer für Naturkatastrophen und Großrisiken."],
  ["PAYP", "PayPall Holdings", 'fin', 68.00, 1.0, 1.3, 0.38, 0.007, 15, 0, "Online-Bezahldienst."],
  ["MCDO", "McDonalt's Corp.", 'cons', 290.00, 0.72, 0.6, 0.17, 0.002, 25, 0.023, "Größte Schnellrestaurant-Kette der Welt."],
  ["LVMX", "LVHM Moët Hennessy", 'cons', 640.00, 0.5, 1.0, 0.3, 0.004, 24, 0.02, "Luxuskonzern: Mode, Champagner, Schmuck."],
  ["WMRT", "Wallmarkt Inc.", 'cons', 92.00, 8.0, 0.5, 0.18, 0.002, 38, 0.011, "Supermärkte und Onlinehandel in den USA."],
  ["NKEE", "Nikke Inc.", 'cons', 74.00, 1.5, 1.0, 0.3, 0.005, 26, 0.02, "Sportschuhe und Sportbekleidung."],
  ["STBX", "Starbacks Corp.", 'cons', 95.00, 1.13, 0.9, 0.28, 0.004, 30, 0.025, "Kaffeehaus-Kette mit 40.000 Filialen."],
  ["TTEN", "TotalErgies SE", 'energy', 58.00, 2.3, 0.8, 0.24, 0.003, 8, 0.055, "Öl, Gas, Flüssiggas und Strom."],
  ["NEXE", "NextEra Grün", 'util', 72.00, 2.05, 0.8, 0.26, 0.004, 22, 0.028, "Größter Betreiber von Wind- und Solarparks."],
  ["EONX", "E.ON-Netz AG", 'util', 13.40, 2.6, 0.6, 0.18, 0.003, 13, 0.04, "Stromnetze und Energievertrieb."],
  ["RWEX", "RWE Kraft AG", 'util', 33.00, 0.74, 0.7, 0.26, 0.004, 9, 0.033, "Stromerzeugung aus Wind, Solar und Gas."],
  ["LLLY", "Lilly & Söhne", 'health', 820.00, 0.95, 0.7, 0.3, 0.004, 60, 0.007, "Diabetes- und Abnehmmedikamente."],
  ["JNJX", "Jonson & Jonson", 'health', 158.00, 2.4, 0.5, 0.16, 0.002, 15, 0.032, "Medikamente und Medizintechnik."],
  ["BAYR", "Beyer AG", 'health', 26.00, 0.98, 1.0, 0.4, 0.007, 6, 0.004, "Pharma, Pflanzenschutz und Saatgut."],
  ["MRCK", "Merk KGaA", 'health', 150.00, 0.13, 0.8, 0.26, 0.003, 18, 0.015, "Pharma, Laborbedarf und Spezialchemie."],
  ["CATX", "Caterpiller Inc.", 'ind', 360.00, 0.48, 1.1, 0.28, 0.003, 17, 0.016, "Bagger, Bergbau- und Baumaschinen."],
  ["BOEG", "Boing Co.", 'ind', 175.00, 0.75, 1.3, 0.38, 0.006, -1, 0, "Verkehrsflugzeuge und Rüstung."],
  ["DHLX", "DHL Logistik", 'ind', 38.00, 1.2, 1.0, 0.26, 0.004, 13, 0.05, "Paket- und Expresslogistik weltweit."],
  ["SCHN", "Schnyder Electric", 'ind', 236.00, 0.57, 1.1, 0.26, 0.003, 30, 0.016, "Elektrotechnik für Rechenzentren und Gebäude."],
  ["VZNX", "Verizan Comm.", 'tel', 40.00, 4.2, 0.4, 0.17, 0.002, 9, 0.066, "Mobilfunk und Glasfaser in den USA."],
  ["LINX", "Lindt Gas plc", 'chem', 430.00, 0.48, 0.8, 0.2, 0.002, 33, 0.013, "Industriegase für Stahl, Medizin und Chips."],
  ["VNVX", "Vonovio SE", 'realty', 28.00, 0.82, 1.0, 0.3, 0.005, 14, 0.04, "Größter Wohnungsvermieter Europas."],
  ["PLDX", "Prologix Inc.", 'realty', 112.00, 0.93, 1.0, 0.26, 0.003, 30, 0.034, "Logistikhallen und Lagerzentren."],
  ["DWNX", "Deutsche Wohnwert AG", 'realty', 22.00, 0.4, 1.0, 0.32, 0.006, 16, 0.03, "Wohnungen in Berlin und Großstädten."],
  // Erweiterung: Herausforderer in den Startup-Branchen (Software, Fintech, Chips, Energiewende, Biotech)
  ["SNWF", "Snowfluke Inc.", 'tech', 165, 0.33, 1.5, 0.55, 0.008, -1, 0, "Daten-Cloud für Analysen und KI-Training, wächst schnell, noch ohne Gewinn."],
  ["SHPY", "Shopifly Inc.", 'tech', 98, 1.29, 1.6, 0.55, 0.007, 70, 0, "Software für Onlineshops von Händlern jeder Größe."],
  ["ATLS", "Atlassen Corp.", 'tech', 190, 0.26, 1.3, 0.45, 0.006, 90, 0, "Projekt- und Teamsoftware für Entwickler."],
  ["SRVN", "ServiceNau Inc.", 'tech', 860, 0.21, 1.1, 0.35, 0.004, 60, 0, "Workflow- und KI-Plattform für Konzern-IT."],
  ["PNTR", "Pinterrest Inc.", 'tech', 32, 0.68, 1.3, 0.45, 0.007, 22, 0, "Bilder-Netzwerk für Ideen, Einkauf und Werbung."],
  ["DLVR", "DeliveryHelden SE", 'tech', 34, 0.29, 1.5, 0.6, 0.01, -1, 0, "Essens- und Lebensmittellieferung per App in Europa und Asien."],
  ["TMVW", "TeamWjuer AG", 'tech', 11.5, 0.16, 1.2, 0.42, 0.008, 14, 0, "Fernwartungs-Software für Unternehmen – Nebenwert."],
  ["ADYN", "Adyan NV", 'fin', 1450, 0.031, 1.4, 0.48, 0.006, 45, 0, "Zahlungsabwicklung für Onlinehändler und Plattformen."],
  ["KLRN", "Klarno AB", 'fin', 38, 0.38, 1.7, 0.65, 0.012, -1, 0, "„Jetzt kaufen, später zahlen“ – Ratenkauf per App."],
  ["SQRB", "Blöck Inc.", 'fin', 70, 0.62, 1.7, 0.55, 0.009, 18, 0, "Kassensysteme für Händler und eine Bezahl-App für Privatkunden."],
  ["RVLT", "Revolutt Group", 'fin', 42, 0.9, 1.6, 0.6, 0.008, 35, 0, "Neobank mit Konto, Krypto und Aktienhandel in einer App."],
  ["HYPP", "Hypoport Digital AG", 'fin', 28, 0.007, 1.3, 0.5, 0.008, 40, 0, "Online-Plattform für Baufinanzierungen – Nebenwert."],
  ["QLCM", "Kwalkomm Inc.", 'semi', 160, 1.1, 1.2, 0.35, 0.005, 16, 0.021, "Smartphone-Chips und Funkpatente."],
  ["ARMH", "Arn Holdings", 'semi', 135, 1.06, 1.8, 0.6, 0.009, 150, 0, "Chip-Architekturen, die in fast jedem Handy stecken."],
  ["AIXT", "Aixtronik SE", 'semi', 16, 0.113, 1.6, 0.55, 0.012, 15, 0.009, "Anlagen zur Herstellung von Leistungs- und LED-Chips – Nebenwert."],
  ["VSTS", "Vestaz Wind A/S", 'energy', 14, 1.0, 1.3, 0.45, 0.008, 25, 0, "Weltgrößter Hersteller von Windkraftanlagen."],
  ["SMEN", "Siemenz Energie AG", 'energy', 55, 0.8, 1.4, 0.45, 0.008, 45, 0, "Gasturbinen, Stromnetze und Windkraft."],
  ["ENPH", "Enphaze Energy", 'energy', 60, 0.13, 1.8, 0.7, 0.015, 30, 0, "Wechselrichter und Heimspeicher für Solaranlagen."],
  ["PLUG", "Plag Power Inc.", 'energy', 2.1, 0.9, 2.3, 1.0, 0.04, -1, 0, "Wasserstoff und Brennstoffzellen, schreibt seit Jahren Verluste."],
  ["NELH", "Nell Hydrogen ASA", 'energy', 0.38, 1.7, 2.0, 0.8, 0.02, -1, 0, "Elektrolyseure zur Wasserstoff-Herstellung – Nebenwert."],
  ["BNTX", "BioNTeck SE", 'health', 105, 0.24, 1.0, 0.45, 0.006, -1, 0, "mRNA-Impfstoffe und Krebs-Immuntherapien."],
  ["MODR", "Modernna Inc.", 'health', 35, 0.39, 1.6, 0.65, 0.012, -1, 0, "mRNA-Medikamente, hohe Forschungskosten."],
  ["VRTX", "Vertecs Pharma", 'health', 450, 0.26, 0.7, 0.26, 0.003, 30, 0, "Medikamente gegen seltene Erbkrankheiten."],
  ["QIAG", "Kiagen NV", 'health', 40, 0.22, 0.7, 0.26, 0.004, 22, 0.006, "Labortests und Probenvorbereitung für Diagnostik."],
  ["EVTC", "Evotech SE", 'health', 7.5, 0.18, 1.5, 0.55, 0.01, -1, 0, "Wirkstoff-Forschung als Dienstleister für Pharmakonzerne – Nebenwert."],
  // Erweiterung: Small & Mid Caps – Nebenwerte und mittelgroße Firmen aus allen Branchen (realistische Übernahmeziele)
  ["SFWN", "Softwerk Nord AG", 'tech', 18.4, 0.045, 1.2, 0.4, 0.007, 24, 0.012, "Branchensoftware für Handwerksbetriebe und Kommunen – Nebenwert."],
  ["KRNS", "Kernsicht Security AG", 'tech', 27.0, 0.03, 1.4, 0.5, 0.009, 40, 0, "Cybersecurity-Dienste für den Mittelstand – Nebenwert."],
  ["STRX", "Stratex Gaming SE", 'tech', 9.8, 0.06, 1.4, 0.55, 0.01, -1, 0, "Browser- und Handyspiele, setzt alles auf den nächsten Hit – Nebenwert."],
  ["SLTW", "Siltronik Wafer AG", 'semi', 58.0, 0.03, 1.6, 0.5, 0.008, 18, 0.02, "Siliziumscheiben für Chiphersteller in aller Welt – Nebenwert."],
  ["ELMR", "Elmar Mikrochips AG", 'semi', 72.0, 0.017, 1.5, 0.48, 0.008, 16, 0.012, "Sensor- und Steuerchips für Autos – Nebenwert."],
  ["JNOP", "Jenaoptik AG", 'semi', 27.0, 0.057, 1.3, 0.4, 0.007, 17, 0.013, "Laser, Optiken und Messtechnik für Chipfabriken – Nebenwert."],
  ["PFVK", "Pfeilner Vakuum AG", 'ind', 142.0, 0.0099, 1.0, 0.32, 0.004, 22, 0.025, "Vakuumpumpen für Chipfabriken und Labore – Nebenwert."],
  ["HDDM", "Heidelfeld Druckmaschinen AG", 'ind', 1.45, 0.3, 1.6, 0.6, 0.015, -1, 0, "Druckmaschinen im Umbau zur Ladetechnik für E-Autos – Nebenwert."],
  ["HKLB", "Hafenkrane Lübeck AG", 'ind', 19.0, 0.042, 1.0, 0.32, 0.005, 14, 0.04, "Containerterminals und Hafenlogistik an der Ostsee – Nebenwert."],
  ["ELRD", "Elring Dichtungen AG", 'auto', 6.9, 0.063, 1.3, 0.42, 0.007, 8, 0.03, "Dichtungen und Brennstoffzellen-Teile für Autozulieferer – Nebenwert."],
  ["GRNL", "Grenkel Leasing AG", 'fin', 14.2, 0.046, 1.3, 0.45, 0.008, 9, 0.035, "Leasing von Computern und Kopierern für kleine Firmen – Nebenwert."],
  ["FLTS", "Finanzlotsen AG", 'fin', 7.1, 0.11, 1.0, 0.32, 0.005, 12, 0.045, "Finanzberatung für Ärzte und Akademiker – Nebenwert."],
  ["BRGQ", "Bergquell Mineralbrunnen AG", 'cons', 34.0, 0.012, 0.5, 0.26, 0.003, 17, 0.03, "Mineralwasser und Limonaden aus dem Schwarzwald – Nebenwert."],
  ["FNKL", "Spielwaren Funkel AG", 'cons', 12.3, 0.032, 1.0, 0.4, 0.007, 15, 0.025, "Holzspielzeug und Modelleisenbahnen – Nebenwert."],
  ["CMPG", "Compugrupp Medical SE", 'health', 23.5, 0.053, 0.9, 0.38, 0.006, 19, 0.02, "Praxis- und Kliniksoftware für Ärzte und Apotheken – Nebenwert."],
  ["LBLM", "Lichtblick Laser Medizin AG", 'health', 48.0, 0.019, 1.2, 0.46, 0.008, 30, 0, "Augenlaser und Geräte für die Augenchirurgie – Nebenwert."],
  ["BVRS", "Biovaris Biosimilars AG", 'health', 32.0, 0.017, 1.4, 0.6, 0.01, -1, 0, "Nachahmer-Präparate teurer Biotech-Medikamente – Nebenwert."],
  ["GRKF", "Grünkraft Biofuels AG", 'energy', 11.8, 0.063, 1.6, 0.6, 0.012, -1, 0, "Biodiesel und Biomethan aus Reststoffen – Nebenwert."],
  ["KRNW", "Kornwerk Saaten KGaA", 'chem', 52.0, 0.033, 0.6, 0.24, 0.003, 18, 0.016, "Zuckerrüben-, Mais- und Getreidesaatgut aus eigener Züchtung – Nebenwert."],
  ["SDCH", "Südchemie Spezial AG", 'chem', 31.0, 0.028, 1.1, 0.34, 0.005, 16, 0.03, "Pigmente, Lacke und Spezialklebstoffe – Nebenwert."],
  ["ALPW", "Alpenstrom Wasserkraft AG", 'util', 24.0, 0.04, 0.5, 0.18, 0.003, 15, 0.042, "Wasserkraftwerke in Bayern und Tirol – Nebenwert."],
  ["STBL", "Stadtwerke Bergland AG", 'util', 11.6, 0.06, 0.45, 0.16, 0.003, 12, 0.05, "Strom, Gas und Wasser für eine Mittelgebirgsregion – Nebenwert."],
  ["KBFK", "Kabelfunk Regional AG", 'tel', 9.4, 0.11, 0.6, 0.24, 0.005, 11, 0.06, "Kabelnetz und Glasfaser in Mitteldeutschland – Nebenwert."],
  ["HHLF", "Hamburger Hafenlofts AG", 'realty', 7.2, 0.09, 0.9, 0.3, 0.006, 12, 0.045, "Büros und Lofts in umgebauten Speichern am Hafen – Nebenwert."],
  ["WSCD", "Wohnscout Digital AG", 'tech', 68.0, 0.075, 1.2, 0.38, 0.005, 35, 0.01, "Online-Portale für Immobilien und Autos."],
  ["NMTB", "Nemetschi Bausoftware SE", 'tech', 76.0, 0.115, 1.2, 0.36, 0.005, 45, 0.006, "Software für Architekten, Bauplaner und Ingenieure."],
  ["HSNS", "Hensold Sensorik AG", 'ind', 34.0, 0.115, 1.0, 0.48, 0.009, 30, 0.012, "Radare und Optronik für Verteidigung und Luftfahrt."],
  ["TLNV", "Talentia Versicherung AG", 'fin', 92.0, 0.058, 0.8, 0.2, 0.003, 11, 0.04, "Industrie- und Rückversicherung für den Mittelstand."],
  ["FLMO", "Fellmann Optik AG", 'cons', 44.0, 0.084, 0.6, 0.22, 0.003, 24, 0.025, "Brillen und Hörgeräte in über 900 Filialen."],
  ["PUMO", "Pumo SE", 'cons', 28.0, 0.15, 1.2, 0.42, 0.007, 18, 0.02, "Sportschuhe und Trikots – die ewige Nummer drei."],
  ["GRHM", "Gerrenheim Glas AG", 'health', 62.0, 0.035, 1.0, 0.36, 0.006, 15, 0.02, "Spritzen, Fläschchen und Pens für Pharmakonzerne."],
  ["ENKV", "Enkavia Solarparks AG", 'energy', 16.5, 0.16, 1.1, 0.34, 0.005, 26, 0.015, "Betreibt Solar- und Windparks in ganz Europa."],
  ["LEXW", "LEX Wohnen AG", 'realty', 78.0, 0.074, 1.0, 0.3, 0.005, 15, 0.04, "170.000 Mietwohnungen in Nordrhein-Westfalen."],
  ["WCKL", "Wackerland Chemie AG", 'chem', 96.0, 0.05, 1.2, 0.34, 0.005, 14, 0.03, "Silikone und Reinst-Silizium für Solar und Chips."],
  ["VRNT", "Vereinte Netze AG", 'tel', 21.0, 0.19, 0.9, 0.3, 0.005, 16, 0.025, "Mobilfunk, DSL und Webhosting unter mehreren Marken."],
  ["HLMN", "Hellmann Lichttechnik KGaA", 'auto', 84.0, 0.11, 1.1, 0.3, 0.005, 18, 0.016, "Scheinwerfer und Elektronik für Autohersteller."],
  ["SXTA", "Sixtra Autovermietung SE", 'auto', 78.0, 0.047, 1.2, 0.36, 0.006, 14, 0.035, "Autovermietung an Flughäfen in Europa und den USA."]
];
export const CORE = new Set(STOCKS.slice(0, 24).map(d => d[0])); // Bestandteile des WELTIX 24
export const BONDS = [
  ['TEUT29', 'Teutonien 2,10 % 2029', 'Bundesrepublik Teutonien', 2.10, [2029, 4, 15], 'AAA', 0, 1500, null],
  ['TEUT34', 'Teutonien 2,60 % 2034', 'Bundesrepublik Teutonien', 2.60, [2034, 2, 15], 'AAA', 0, 1200, null],
  ['TEUT54', 'Teutonien 3,25 % 2054', 'Bundesrepublik Teutonien', 3.25, [2054, 8, 15], 'AAA', 8, 400, null],
  ['HISP31', 'Hispalia 3,15 % 2031', 'Königreich Hispalia', 3.15, [2031, 10, 31], 'A', 55, 600, null],
  ['LOMB33', 'Lombardia 3,85 % 2033', 'Republik Lombardia', 3.85, [2033, 9, 1], 'BBB', 110, 800, null],
  ['MVDA30', 'Mvidia 3,40 % 2030', 'Mvidia Corp.', 3.40, [2030, 6, 1], 'AA-', 45, 120, 'MVDA'],
  ['TSLR32', 'Tesler 5,75 % 2032', 'Tesler Motors', 5.75, [2032, 3, 15], 'BB+', 250, 90, 'TSLR'],
  ['DBNK28', 'Deutsche Bunk 4,50 % 2028', 'Deutsche Bunk AG', 4.50, [2028, 1, 19], 'BBB', 130, 150, 'DBNK'],
  ['VWGN31', 'Volkswagon 3,875 % 2031', 'Volkswagon AG', 3.875, [2031, 11, 30], 'BBB+', 105, 110, 'VWGN'],
  ['SOLR29', 'Solaris Energie 8,25 % 2029', 'Solaris Energie', 8.25, [2029, 7, 1], 'B', 560, 15, 'SOLR'],
  ['TEUT27', 'Teutonien 2,00 % 2027', 'Bundesrepublik Teutonien', 2.00, [2027, 6, 15], 'AAA', 0, 2000, null],
  ['TEUT31', 'Teutonien 0 % 2031 (Nullkupon)', 'Bundesrepublik Teutonien', 0, [2031, 8, 15], 'AAA', 0, 700, null],
  ['JPMG29', 'JP Morgen 4,20 % 2029', 'JP Morgen Chase', 4.20, [2029, 9, 24], 'A+', 70, 200, 'JPMG'],
  ['HRMZ35', 'Hermez 3,10 % 2035', 'Hermez SCA', 3.10, [2035, 5, 7], 'A', 60, 60, 'HRMZ'],
  ['CBZE30', 'Coinbaze 9,50 % 2030', 'Coinbaze Global', 9.50, [2030, 10, 1], 'B-', 650, 20, 'CBZE']
];
// Rohstoffe (Notierung in US-Dollar): id, Name, Einheit, Kurs, Vola p.a., Beta, Gruppe, Tagesumsatz (Mrd €), halber Spread, Beschreibung
export const CMDS = [
  ['GOLD', 'Gold', 'Feinunze', 2650, 0.15, -0.05, 'prec', 150, 0.00005, 'Das klassische Krisenmetall. Gefragt, wenn Anleger Sicherheit suchen.'],
  ['SILV', 'Silber', 'Feinunze', 31.20, 0.28, 0.2, 'prec', 20, 0.0002, 'Edel- und Industriemetall, schwankt stärker als Gold.'],
  ['BRNT', 'Rohöl Brent', 'Barrel', 73.40, 0.32, 0.5, 'ener', 100, 0.0002, 'Referenzsorte für Rohöl aus der Nordsee.'],
  ['NGAS', 'Erdgas', 'MMBtu', 3.20, 0.60, 0.3, 'ener', 20, 0.0006, 'US-Erdgas (Henry Hub). Wetter und Speicherstände bewegen den Preis stark.'],
  ['COPR', 'Kupfer', 'Pfund', 4.15, 0.22, 0.7, 'metal', 30, 0.0003, 'Konjunkturmetall für Kabel, Motoren und Stromnetze.'],
  ['WHEA', 'Weizen', 'Scheffel', 5.50, 0.28, 0.1, 'agri', 3, 0.0008, 'Wichtigstes Brotgetreide; Ernten und Wetter treiben den Preis.']
];
export const CMDNEWS = {
  GOLD: [['Zentralbanken kaufen Gold in Rekordmenge', 'Goldpreis steigt nach schwachen US-Daten'], ['Starker Dollar belastet den Goldpreis', 'Anleger ziehen Geld aus Gold-ETCs ab']],
  SILV: [['Solarindustrie treibt Silbernachfrage', 'Silber folgt Gold nach oben'], ['Silberminen fahren Produktion hoch', 'Gewinnmitnahmen bei Silber']],
  BRNT: [['OPEC+ kündigt Förderkürzung an', 'Angriff auf Tanker im Golf treibt Ölpreis'], ['US-Lagerbestände steigen überraschend stark', 'OPEC+ uneinig – mehr Öl kommt auf den Markt']],
  NGAS: [['Kältewelle treibt Gasnachfrage', 'Ausfall eines LNG-Terminals verknappt Angebot'], ['Milder Winter: Gasspeicher randvoll', 'Neue Förderprojekte drücken Gaspreis']],
  COPR: [['Streik in der größten Kupfermine der Welt', 'Netzausbau lässt Kupfernachfrage steigen'], ['Bauwirtschaft schwächelt – Kupfer unter Druck', 'Kupferlager in London füllen sich']],
  WHEA: [['Dürre bedroht die Weizenernte', 'Exportstopp eines großen Anbaulands'], ['Rekordernte drückt Weizenpreise', 'Regen entspannt die Lage auf den Feldern']]
};
export const FXP = [
  ['EURUSD', 'EUR', 'USD', 500, 0.6, 0.065], ['GBPUSD', 'GBP', 'USD', 200, 0.9, 0.075], ['USDJPY', 'USD', 'JPY', 300, 0.8, 0.095],
  ['EURCHF', 'EUR', 'CHF', 60, 1.2, 0.055], ['AUDUSD', 'AUD', 'USD', 90, 0.8, 0.095], ['EURGBP', 'EUR', 'GBP', 70, 0.9, 0.055], ['EURJPY', 'EUR', 'JPY', 70, 1.2, 0.10]
];
export const ETFS = [
  { id: 'WLTX', name: 'iShores WELTIX 24 UCITS ETF', px: 92.40, ter: 0.0007, sprd: 0.0004, adv: 3e8, comp: 'ALLCAP', desc: 'Bildet den Leitindex WELTIX 24 physisch und vollständig nach.' },
  { id: 'TECX', name: 'Vanguardian Global Tech ETF', px: 48.15, ter: 0.0015, sprd: 0.0005, adv: 1.2e8, comp: 'TECHCAP', desc: 'Alle Software-, Internet- und Halbleiterwerte, nach Marktkapitalisierung gewichtet.' },
  { id: 'DIVX', name: 'Xtrakt Europa Dividenden ETF', px: 31.70, ter: 0.0030, sprd: 0.0008, adv: 3e7, comp: { ALNX: 1, SIMZ: 1, TTEL: 1, NSTL: 1, BMVW: 1, VWGN: 1, DBNK: 1, SHLL: 1, ABZZ: 1, SAPF: 1 }, desc: 'Zehn europäische Dividendenwerte, gleichgewichtet.' },
  { id: 'EGOV', name: 'iShores Euro Staatsanleihen ETF', px: 118.30, ter: 0.0009, sprd: 0.00015, adv: 8e7, comp: { TEUT29: 1, TEUT34: 1, TEUT54: 1, HISP31: 1, LOMB33: 1 }, desc: 'Staatsanleihen der Eurozone über alle Laufzeiten.' },
  { id: 'ECRP', name: 'Xtrakt Euro Corporate Bond ETF', px: 54.20, ter: 0.0020, sprd: 0.0003, adv: 2.5e7, comp: { MVDA30: 1, TSLR32: 1, DBNK28: 1, VWGN31: 1, SOLR29: 1 }, desc: 'Unternehmensanleihen von Investment Grade bis High Yield.' },
  { id: 'GLDX', name: 'Xtrakt Physical Gold ETC', px: 24.80, ter: 0.0025, sprd: 0.0003, adv: 1.5e8, comp: { GOLD: 1 }, desc: 'Mit physischem Gold hinterlegt. Notiert in Euro und folgt dem Goldpreis in US-Dollar (nicht währungsgesichert).' },
  { id: 'SLVX', name: 'Xtrakt Physical Silver ETC', px: 28.40, ter: 0.0045, sprd: 0.0006, adv: 3e7, comp: { SILV: 1 }, desc: 'Mit physischem Silber hinterlegt, nicht währungsgesichert.' },
  { id: 'OILX', name: 'WisdomFree Brent Crude Oil ETC', px: 18.60, ter: 0.0049, sprd: 0.0008, adv: 4e7, comp: { BRNT: 1 }, desc: 'Bildet den Ölpreis der Sorte Brent ab, nicht währungsgesichert.' },
  { id: 'CMDX', name: 'iShores Diversified Commodity ETF', px: 36.20, ter: 0.0019, sprd: 0.0006, adv: 3e7, comp: { GOLD: .3, BRNT: .25, COPR: .2, SILV: .1, NGAS: .1, WHEA: .05 }, desc: 'Breiter Rohstoffkorb aus Edelmetallen, Energie, Industriemetallen und Agrar.' },
  { id: 'FINX', name: 'Vanguardian Global Financials ETF', px: 42.90, ter: 0.0018, sprd: 0.0005, adv: 4e7, comp: { JPMG: .3, VIZZ: .25, ALNX: .2, DBNK: .15, CBZE: .1 }, desc: 'Banken, Versicherer und Zahlungsdienstleister.' },
  { id: 'DEFX', name: 'Xtrakt Europe Defence ETF', px: 27.10, ter: 0.0035, sprd: 0.0008, adv: 2e7, comp: { RHST: .4, ABZZ: .35, SIMZ: .25 }, desc: 'Europäische Rüstungs- und Luftfahrtwerte.' },
  { id: 'SMCX', name: 'Xtrakt Europe Small & Mid Cap ETF', px: 24.60, ter: 0.0030, sprd: 0.0010, adv: 1.5e7, comp: { SFWN: 1, KRNS: 1, SLTW: 1, ELMR: 1, PFVK: 1, HKLB: 1, GRNL: 1, BRGQ: 1, CMPG: 1, LBLM: 1, KRNW: 1, ALPW: 1, KBFK: 1, WSCD: 1, NMTB: 1, HSNS: 1, TLNV: 1, FLMO: 1, GRHM: 1, ENKV: 1, LEXW: 1, WCKL: 1 }, desc: 'Zweiundzwanzig europäische Nebenwerte und mittelgroße Firmen aus allen Branchen, gleich gewichtet.' }
];
export const FUNDS = [
  { id: 'DWZT', name: 'DWZ Top Dividende', px: 142.85, aa: 0.05, ter: 0.0145, av: 0.02, type: 'Aktienfonds', comp: { ALNX: .12, NSTL: .12, KOKA: .12, TTEL: .12, EXXF: .10, SHLL: .10, PFZR: .10, SIMZ: .11, MHRD: .11 }, desc: 'Aktiv gemanagter Dividendenfonds mit Fokus auf defensive Substanzwerte.' },
  { id: 'UNIG', name: 'Unidepot Global', px: 386.20, aa: 0.05, ter: 0.0150, av: 0.02, type: 'Aktienfonds', comp: { PEAR: .12, MHRD: .12, ABET: .10, AMZS: .10, MVDA: .10, NSTL: .06, ALNX: .06, SIMZ: .06, NVNO: .06, EXXF: .06, KOKA: .05, SAPF: .05, ABZZ: .06 }, desc: 'Breit gestreuter globaler Aktienfonds.' },
  { id: 'FTIN', name: 'Fidelitas Tech Innovation', px: 27.64, aa: 0.0525, ter: 0.0180, av: 0.03, type: 'Aktienfonds', comp: { MVDA: .25, MTVR: .15, ABET: .15, TSLR: .15, QNTX: .10, SAPF: .10, PEAR: .10 }, desc: 'Konzentrierter Technologiefonds mit hoher Schwankung.' },
  { id: 'HREN', name: 'Hansa Rentenfonds Euro', px: 51.12, aa: 0.03, ter: 0.0090, av: 0.004, type: 'Rentenfonds', comp: { TEUT29: .2, TEUT34: .2, HISP31: .15, LOMB33: .15, DBNK28: .1, VWGN31: .1, MVDA30: .1 }, desc: 'Euro-Anleihen guter Bonität, Staats- und Unternehmensanleihen.' },
  { id: 'MBAL', name: 'Mischfonds Balance 60/40', px: 63.48, aa: 0.04, ter: 0.0135, av: 0.01, type: 'Mischfonds', comp: { PEAR: .1, MHRD: .1, NSTL: .1, ALNX: .1, SIMZ: .1, EXXF: .1, TEUT34: .15, TEUT54: .1, HISP31: .15 }, desc: 'Ausgewogener Mischfonds: 60 % Aktien, 40 % Anleihen.' },
  { id: 'RHGF', name: 'Lazarus Rohstoff & Gold', px: 88.40, aa: 0.05, ter: 0.0175, av: 0.03, type: 'Rohstofffonds', comp: { GOLD: .35, SILV: .1, BRNT: .15, COPR: .1, EXXF: .15, SHLL: .15 }, desc: 'Aktiv gemanagter Rohstofffonds mit Goldschwerpunkt und Energieaktien.' },
  { id: 'GVAL', name: 'Kapital Global Value', px: 156.90, aa: 0.05, ter: 0.0160, av: 0.02, type: 'Aktienfonds', comp: { JPMG: .15, ALNX: .12, NSTL: .12, KOKA: .1, PFZR: .1, BSFA: .1, VWGN: .1, TTEL: .11, HRMZ: .1 }, desc: 'Weltweite Substanzwerte mit niedriger Bewertung.' }
];
export const POSN = ['{n} übertrifft die Gewinnerwartungen deutlich', '{n} hebt die Jahresprognose an', 'Analysten stufen {n} auf „Kaufen“ hoch', '{n} meldet Rekordumsatz im Quartal', '{n} kündigt milliardenschweren Aktienrückkauf an', '{n} gewinnt Großauftrag', 'Übernahmegerüchte um {n}', '{n}: Neues Produkt übertrifft Vorbestellungen'];
export const NEGN = ['{n} verfehlt die Umsatzerwartungen', '{n} senkt die Prognose', 'Kartellbehörde ermittelt gegen {n}', '{n}: Finanzvorstand tritt überraschend zurück', 'Rückrufaktion belastet {n}', 'Analysten stufen {n} auf „Verkaufen“ ab', '{n} warnt vor schwächerer Nachfrage', 'Hackerangriff legt Systeme von {n} lahm'];

/* ---------- Spielökonomie (Definitionen, gemeinsam für Server und Browser) ---------- */
export const LIC = [
  { name: 'Basis', price: 0, ko: 10, fac: 3, cfd: 5, opt: false, desc: 'Aktien, ETFs, ETCs, Fonds, Anleihen. Turbos bis Hebel 10, Faktor bis 3, CFDs und Devisen bis 1:5.' },
  { name: 'Derivate-Lizenz', price: 250000, ko: 50, fac: 10, cfd: 30, opt: true, desc: 'Turbos bis Hebel 50, Faktor bis 10, Optionsscheine, CFDs und Devisen bis 1:30.' },
  { name: 'Profi-Lizenz', price: 2500000, ko: 500, fac: 20, cfd: 200, opt: true, desc: 'Turbos bis Hebel 500, Faktor bis 20, CFDs und Devisen bis 1:200.' }
];
export const LUX = [
  { id: 'uhr', name: 'Rolexx Daytona', price: 1500000, supply: 12, desc: 'Die Uhr, auf die jeder beim Händeschütteln schaut.' },
  { id: 'glocke', name: 'Goldene Börsenglocke', price: 4000000, supply: 8, desc: 'Einmal läuten, und alle wissen: Du hast es geschafft.' },
  { id: 'auto', name: 'Ferrino 812 Superfast', price: 25000000, supply: 5, desc: 'V12, 800 PS, nur fünf Stück für die ganze Börse.' },
  { id: 'penthouse', name: 'Penthouse an der Kaiserstraße', price: 150000000, supply: 3, desc: 'Dachterrasse mit Blick auf die Börse.' },
  { id: 'yacht', name: 'Yacht „Bullenmarkt“', price: 800000000, supply: 1, desc: 'Es gibt genau eine. Wer sie hat, hat sie.' },
  { id: 'insel', name: 'Privatinsel Taleria', price: 2500000000, supply: 1, desc: 'Das Endgame. Steuerfrei und unerreichbar.' }
];
export const LUX_BUYBACK = 0.8;
export const ACH = [
  { id: 'first', name: 'Erster Trade', desc: 'Führe deine erste Börsenorder aus.', reward: 50000 },
  { id: 'divers', name: 'Breit gestreut', desc: 'Halte gleichzeitig Aktie, ETF, Fonds und Anleihe.', reward: 200000 },
  { id: 'coupon', name: 'Kuponjäger', desc: 'Erhalte deine erste Kuponzahlung.', reward: 100000 },
  { id: 'fund', name: 'Sparfuchs', desc: 'Lass eine Fondsorder abrechnen.', reward: 50000 },
  { id: 'fx', name: 'Devisenhändler', desc: 'Eröffne eine Devisenposition oder tausche Währung.', reward: 50000 },
  { id: 'cmd', name: 'Rohstoffhändler', desc: 'Handle ein Rohstoff-ETC oder ein Hebelprodukt auf einen Rohstoff.', reward: 50000 },
  { id: 'lever', name: 'Hebelkünstler', desc: 'Schließe ein Hebelprodukt mit mindestens +50 % Gewinn.', reward: 250000 },
  { id: 'limit', name: 'Geduldig', desc: 'Lass 10 Limit-Orders ausführen.', reward: 100000 },
  { id: 'streak', name: 'Treue', desc: 'Hole den Tagesbonus 7 Tage in Folge ab.', reward: 150000 },
  { id: 'drip', name: 'Zinseszins-Maschine', desc: 'Lass eine Dividende automatisch wieder anlegen.', reward: 50000 },
  { id: 'plan', name: 'Dranbleiben', desc: 'Lass Sparpläne insgesamt 5-mal ausführen.', reward: 100000 },
  { id: 'passive100', name: 'Passives Einkommen', desc: 'Kassiere insgesamt 1 Mio. € Dividenden, Zinsen und Kupons.', reward: 100000 },
  { id: 'league', name: 'Wochensieger', desc: 'Gewinne die Wochenliga.', reward: 500000 },
  { id: 'crisis', name: 'Krisen-Gewinner', desc: 'Beende eine komplette Rezession mit Portfolio im Plus.', reward: 500000 },
  { id: 'tenbagger', name: '10-Bagger', desc: 'Halte eine Position, die das Zehnfache ihres Einstands wert ist (ab 1 Mio. € Einsatz).', reward: 1000000 },
  { id: 'owner', name: 'Großaktionär', desc: 'Besitze 1 % eines Unternehmens.', reward: 500000 },
  { id: 'million', name: 'Hundertmillionär', desc: 'Erreiche 100 Mio. € Gesamtvermögen.', reward: 1000000 },
  { id: 'takeover', name: 'Übernahme-Profi', desc: 'Übernimm ein komplettes Unternehmen und nimm es von der Börse.', reward: 5000000 },
  { id: 'ipo', name: 'Börsengang', desc: 'Bring ein eigenes Unternehmen wieder an die Börse.', reward: 5000000 },
  { id: 'founder', name: 'Gründer', desc: 'Gründe dein eigenes Startup.', reward: 50000 },
  { id: 'pmf', name: 'Product-Market Fit', desc: 'Erreiche 80 % Product-Market Fit.', reward: 250000 },
  { id: 'arr1m', name: 'Erste Million', desc: 'Erreiche 1 Mio. € wiederkehrenden Jahresumsatz (ARR).', reward: 1000000 },
  { id: 'beatmkt', name: 'Besser als der Markt', desc: 'Dein Vermögen als Gründer ist doppelt so viel wert wie ein passives Indexinvestment seit der Gründung.', reward: 500000 },
  { id: 'unicorn', name: 'Einhorn', desc: 'Dein Startup wird mit mindestens 1 Mrd. € bewertet.', reward: 5000000 },
  { id: 'ownipo', name: 'Glocke geläutet', desc: 'Bring dein eigenes Startup an die Börse.', reward: 5000000 },
  { id: 'exit', name: 'Exit', desc: 'Verkaufe dein Startup an einen Konzern.', reward: 2500000 }
];

/* ---------- Fundamentaldaten & Geschichten ----------
   g: Umsatzwachstum p. a., psr: Kurs-Umsatz-Verhältnis, fy: Geschäftsjahres-Versatz in Monaten (verteilt die Berichtstermine übers Jahr) */
export const FUNDA = {
  MVDA: { g: 0.45, psr: 22, fy: 0 }, PEAR: { g: 0.05, psr: 8, fy: 1 }, MHRD: { g: 0.14, psr: 12, fy: 2 }, ABET: { g: 0.11, psr: 6.5, fy: 0 },
  AMZS: { g: 0.11, psr: 3.2, fy: 1 }, TSLR: { g: 0.02, psr: 10, fy: 2 }, MTVR: { g: 0.18, psr: 9, fy: 0 }, SAPF: { g: 0.09, psr: 7, fy: 1 },
  SIMZ: { g: 0.04, psr: 2.0, fy: 2 }, ALNX: { g: 0.05, psr: 1.2, fy: 0 }, DBNK: { g: 0.03, psr: 1.6, fy: 1 }, VWGN: { g: 0.01, psr: 0.15, fy: 2 },
  BMVW: { g: 0.0, psr: 0.35, fy: 0 }, ADBS: { g: 0.10, psr: 1.4, fy: 1 }, NSTL: { g: 0.02, psr: 2.3, fy: 2 }, KOKA: { g: 0.03, psr: 5.8, fy: 0 },
  EXXF: { g: -0.02, psr: 1.3, fy: 1 }, SHLL: { g: -0.01, psr: 0.7, fy: 2 }, PFZR: { g: -0.03, psr: 2.4, fy: 0 }, NVNO: { g: 0.25, psr: 5.5, fy: 1 },
  ABZZ: { g: 0.07, psr: 2.0, fy: 2 }, TTEL: { g: 0.02, psr: 1.3, fy: 0 }, QNTX: { g: 0.60, psr: 40, fy: 1 }, SOLR: { g: 0.15, psr: 1.5, fy: 2 },
  NTFX: { g: 0.15, psr: 8.5, fy: 0 }, JPMG: { g: 0.06, psr: 3.6, fy: 1 }, VIZZ: { g: 0.10, psr: 15, fy: 2 }, HRMZ: { g: 0.14, psr: 13, fy: 0 },
  RHST: { g: 0.30, psr: 2.6, fy: 1 }, LUFZ: { g: 0.04, psr: 0.2, fy: 2 }, BSFA: { g: -0.01, psr: 0.6, fy: 0 }, CBZE: { g: 0.35, psr: 8, fy: 1 },
  KRNH: { g: 0.02, psr: 0.9, fy: 2 }, RTST: { g: 0.03, psr: 0.35, fy: 0 }, MDVO: { g: 0.12, psr: 2.8, fy: 1 }, NWDT: { g: 0.18, psr: 1.1, fy: 2 },
  OKRL: { g: 0.09, psr: 8, fy: 0 }, SLSF: { g: 0.1, psr: 7, fy: 1 }, ADOB: { g: 0.1, psr: 11, fy: 2 }, SPTF: { g: 0.16, psr: 4.5, fy: 0 }, UBRX: { g: 0.17, psr: 3.5, fy: 1 }, ZLND: { g: 0.06, psr: 0.75, fy: 2 }, TSMK: { g: 0.28, psr: 10, fy: 0 }, ASMR: { g: 0.12, psr: 9.5, fy: 1 }, INTL: { g: -0.04, psr: 1.9, fy: 2 }, AMDX: { g: 0.22, psr: 9, fy: 0 }, INFN: { g: 0.05, psr: 2.8, fy: 1 }, MBNZ: { g: -0.01, psr: 0.45, fy: 2 }, PRSH: { g: 0.02, psr: 1.4, fy: 0 }, BYDX: { g: 0.25, psr: 1.1, fy: 1 }, GSAC: { g: 0.06, psr: 3.8, fy: 2 }, BRKS: { g: 0.06, psr: 2.7, fy: 0 }, MCHR: { g: 0.04, psr: 0.9, fy: 1 }, PAYP: { g: 0.07, psr: 2.2, fy: 2 }, MCDO: { g: 0.05, psr: 8, fy: 0 }, LVMX: { g: 0.06, psr: 3.8, fy: 1 }, WMRT: { g: 0.05, psr: 1.0, fy: 2 }, NKEE: { g: 0.03, psr: 2.2, fy: 0 }, STBX: { g: 0.05, psr: 3.0, fy: 1 }, TTEN: { g: 0.0, psr: 0.65, fy: 2 }, NEXE: { g: 0.08, psr: 5.5, fy: 0 }, EONX: { g: 0.03, psr: 0.38, fy: 1 }, RWEX: { g: 0.05, psr: 1.0, fy: 2 }, LLLY: { g: 0.3, psr: 18, fy: 1 }, JNJX: { g: 0.04, psr: 4.3, fy: 2 }, BAYR: { g: -0.01, psr: 0.55, fy: 0 }, MRCK: { g: 0.04, psr: 0.9, fy: 1 }, CATX: { g: 0.03, psr: 2.6, fy: 2 }, BOEG: { g: 0.08, psr: 1.6, fy: 0 }, DHLX: { g: 0.03, psr: 0.55, fy: 1 }, SCHN: { g: 0.1, psr: 3.6, fy: 2 }, VZNX: { g: 0.01, psr: 1.2, fy: 0 }, LINX: { g: 0.05, psr: 6.2, fy: 1 }, VNVX: { g: 0.03, psr: 6.5, fy: 2 }, PLDX: { g: 0.07, psr: 13, fy: 0 }, DWNX: { g: 0.02, psr: 5.5, fy: 1 },
  SNWF: { g: 0.25, psr: 14, fy: 0 }, SHPY: { g: 0.22, psr: 12, fy: 1 }, ATLS: { g: 0.18, psr: 11, fy: 2 }, SRVN: { g: 0.2, psr: 16, fy: 0 }, PNTR: { g: 0.1, psr: 4.5, fy: 1 }, DLVR: { g: 0.15, psr: 0.8, fy: 2 }, TMVW: { g: 0.07, psr: 2.8, fy: 0 }, ADYN: { g: 0.2, psr: 15, fy: 1 }, KLRN: { g: 0.22, psr: 4, fy: 2 }, SQRB: { g: 0.1, psr: 1.8, fy: 0 }, RVLT: { g: 0.35, psr: 7, fy: 1 }, HYPP: { g: 0.08, psr: 2.2, fy: 2 }, QLCM: { g: 0.08, psr: 4.5, fy: 0 }, ARMH: { g: 0.2, psr: 30, fy: 1 }, AIXT: { g: 0.05, psr: 3, fy: 2 }, VSTS: { g: 0.08, psr: 0.8, fy: 0 }, SMEN: { g: 0.12, psr: 1.2, fy: 1 }, ENPH: { g: 0.05, psr: 3.5, fy: 2 }, PLUG: { g: 0.2, psr: 2.2, fy: 0 }, NELH: { g: 0.15, psr: 4, fy: 1 }, BNTX: { g: -0.1, psr: 8, fy: 2 }, MODR: { g: -0.15, psr: 4.5, fy: 0 }, VRTX: { g: 0.1, psr: 10, fy: 1 }, QIAG: { g: 0.05, psr: 4.5, fy: 2 }, EVTC: { g: 0.08, psr: 1.6, fy: 0 },
  SFWN: { g: 0.08, psr: 2.6, fy: 0 }, KRNS: { g: 0.2, psr: 4.0, fy: 1 }, STRX: { g: 0.05, psr: 1.8, fy: 2 }, SLTW: { g: 0.04, psr: 1.2, fy: 0 }, ELMR: { g: 0.07, psr: 2.0, fy: 1 }, JNOP: { g: 0.06, psr: 1.4, fy: 2 }, PFVK: { g: 0.05, psr: 1.5, fy: 0 }, HDDM: { g: -0.02, psr: 0.2, fy: 1 }, HKLB: { g: 0.03, psr: 0.6, fy: 2 }, ELRD: { g: 0.02, psr: 0.25, fy: 0 }, GRNL: { g: 0.06, psr: 1.3, fy: 1 }, FLTS: { g: 0.04, psr: 0.8, fy: 2 }, BRGQ: { g: 0.02, psr: 0.9, fy: 0 }, FNKL: { g: 0.03, psr: 0.8, fy: 1 }, CMPG: { g: 0.05, psr: 1.1, fy: 2 }, LBLM: { g: 0.09, psr: 2.3, fy: 0 }, BVRS: { g: 0.25, psr: 4.5, fy: 1 }, GRKF: { g: 0.04, psr: 0.4, fy: 2 }, KRNW: { g: 0.04, psr: 1.0, fy: 0 }, SDCH: { g: 0.02, psr: 0.6, fy: 1 }, ALPW: { g: 0.03, psr: 2.2, fy: 2 }, STBL: { g: 0.02, psr: 0.7, fy: 0 }, KBFK: { g: 0.02, psr: 1.6, fy: 1 }, HHLF: { g: 0.02, psr: 7.5, fy: 2 }, WSCD: { g: 0.1, psr: 8.0, fy: 0 }, NMTB: { g: 0.12, psr: 9.0, fy: 1 }, HSNS: { g: 0.18, psr: 1.8, fy: 2 }, TLNV: { g: 0.05, psr: 0.5, fy: 0 }, FLMO: { g: 0.05, psr: 1.7, fy: 1 }, PUMO: { g: 0.04, psr: 0.5, fy: 2 }, GRHM: { g: 0.06, psr: 1.0, fy: 0 }, ENKV: { g: 0.08, psr: 5.0, fy: 1 }, LEXW: { g: 0.03, psr: 6.5, fy: 2 }, WCKL: { g: 0.01, psr: 0.8, fy: 0 }, VRNT: { g: 0.03, psr: 0.6, fy: 1 }, HLMN: { g: 0.04, psr: 0.85, fy: 2 }, SXTA: { g: 0.07, psr: 0.9, fy: 0 }
};
export const STORY = {
  MVDA: 'Gegründet von einer Gamerin, die Grafikkarten zu besseren Taschenrechnern umbaute. Heute laufen fast alle KI-Rechenzentren auf Mvidia-Chips – die Lieferzeiten betragen Monate.',
  PEAR: 'Das wertvollste Konsummarkenimperium der Welt. Wächst kaum noch, verdient aber an jedem App-Kauf mit und kauft eigene Aktien in Rekordhöhe zurück.',
  MHRD: 'Vom Büro-Software-Monopol zur Cloud-Supermacht. Jeder zweite Konzern mietet Rechenleistung bei Macrohard.',
  ABET: 'Die Suchmaschine verdient Milliarden mit Werbung. Die große Frage: Ersetzen KI-Chats bald die klassische Suche?',
  AMZS: 'Liefert alles an jede Haustür. Den eigentlichen Gewinn bringt aber die Cloud-Sparte, nicht der Versandhandel.',
  TSLR: 'Mehr Glaubensfrage als Autobauer: Die Bewertung setzt auf Robotaxis, die es noch nicht gibt. Entsprechend wild schwankt der Kurs.',
  MTVR: 'Drei Milliarden Menschen nutzen täglich die Apps. Der Konzern steckt jedes Jahr Milliarden in VR-Brillen, die noch keiner braucht.',
  SAPF: 'Die Buchhaltungssoftware, ohne die kaum ein Großkonzern abschließen kann. Langweilig, profitabel, schwer zu ersetzen.',
  SIMZ: 'Industrie-Urgestein mit Zügen, Fabrikautomatisierung und Medizintechnik. Profitiert von jedem Infrastrukturprogramm.',
  ALNX: 'Versichert halb Europa. Hohe Zinsen freuen den Konzern: Er legt die Beiträge gewinnbringender an.',
  DBNK: 'Nach Jahren der Skandale endlich wieder profitabel. Das Investmentbanking macht die Aktie aber zur Achterbahn.',
  VWGN: 'Größter Autobauer Europas, aber spät dran bei Elektroautos. Billig bewertet, hohe Dividende, viel Skepsis.',
  BMVW: 'Premium-Autos mit treuen Kunden. Hängt stark am Geschäft in Asien.',
  ADBS: 'Sportschuhe und Trikots für die halbe Welt. Nach einem schwachen Jahr läuft das Comeback mit Retro-Sneakern.',
  NSTL: 'Kaffee, Babynahrung, Tierfutter – Dinge, die man auch in der Krise kauft. Der Inbegriff einer defensiven Aktie.',
  KOKA: 'Verkauft seit 130 Jahren Brause mit geheimem Rezept. Erhöht die Dividende seit Jahrzehnten Jahr für Jahr.',
  EXXF: 'Ölmulti mit eigener Förderung und Raffinerien. Verdient prächtig, wenn der Ölpreis steigt – und leidet, wenn er fällt.',
  SHLL: 'Setzt stärker als die Konkurrenz auf Flüssiggas. Zahlt hohe Dividenden, steht aber unter Klimadruck.',
  PFZR: 'Pharmariese nach dem Impfstoff-Boom. Mehrere Patente laufen bald aus – die Pipeline muss liefern.',
  NVNO: 'Die Abnehmspritze ist ein Welterfolg, das Werk kommt kaum hinterher. Jede Studie bewegt den Kurs.',
  ABZZ: 'Baut Verkehrsflugzeuge mit Auftragsbüchern für zehn Jahre. Das Problem sind Lieferketten, nicht die Nachfrage.',
  TTEL: 'Mobilfunk und Glasfaser, solide Dividende. Wächst langsam, aber verlässlich.',
  QNTX: 'Ein Start-up mit dem ersten kommerziellen Quantenchip. Macht Verluste, aber jede Forschungsmeldung kann den Kurs verdoppeln.',
  SOLR: 'Baut Solarparks auf Pump. Steigende Zinsen sind Gift für die Schuldenlast.',
  NTFX: 'Hat das Streaming erfunden und den Abo-Krieg gewonnen. Jetzt kommen Werbung und Live-Sport dazu.',
  JPMG: 'Größte Bank des Landes mit einem legendären Chef. Gilt als sicherer Hafen unter den Banken.',
  VIZZ: 'Verdient an fast jeder Kartenzahlung ein paar Cent. Hohe Margen, kaum Risiko, stetiges Wachstum.',
  HRMZ: 'Handtaschen mit jahrelangen Wartelisten. Die Kundschaft ist so reich, dass Konjunkturflauten kaum stören.',
  RHST: 'Vom Mittelständler zum Rüstungsriesen. Die Auftragsbücher sind voll wie nie.',
  LUFZ: 'Fluglinie mit hohen Kosten und Streiks. Billig, aber Treibstoffpreise und Konjunktur schlagen voll durch.',
  BSFA: 'Größter Chemiekonzern der Welt. Leidet unter hohen Energiepreisen in Europa.',
  CBZE: 'Größte Kryptobörse. Verdient an jedem Bitcoin-Trade – und bricht ein, wenn die Kryptowelt kriselt.',
  KRNH: 'Seit 1874 in Familienhand, solide Dividende, kaum Wachstum. Klein genug, um sie komplett zu kaufen.',
  RTST: 'Zyklischer Stahlkocher: leidet unter Billigimporten aus Fernost und jubelt über jeden Schutzzoll.',
  MDVO: 'Wachsender Diagnostik-Spezialist mit guten Margen. Ein beliebtes Ziel für Finanzinvestoren.',
  NWDT: 'Volle Auftragsbücher dank Energiewende, aber Bauteile kommen aus Asien – Zölle treffen die Marge.',
  OKRL: "Jede Bank und jede Airline speichert ihre Daten in Orakel-Datenbanken. Der Wechsel kostet so viel, dass kaum jemand ihn wagt.",
  SLSF: "Erfand das Abo-Modell für Unternehmenssoftware. Wächst langsamer als früher und kauft dafür ständig Konkurrenten auf.",
  ADOB: "Ohne Adobo-Programme gäbe es keine Werbung und keine Magazine. Die große Sorge: KI-Bildgeneratoren machen das Handwerk billiger.",
  SPTF: "Die Musik-App mit 600 Millionen Nutzern. Nach Jahren mit Verlusten verdient sie endlich Geld – die Börse feiert jede Preiserhöhung.",
  UBRX: "Vom Geldverbrenner zur Gewinnmaschine. Robotaxis könnten das Geschäft revolutionieren – oder überflüssig machen.",
  ZLND: "Bestellt, anprobiert, zurückgeschickt: Retouren sind der größte Kostenblock. Hängt stark an der Kauflaune der Konsumenten.",
  TSMK: "Fertigt die Chips für Mvidia, Pear und Co. Technisch kaum einholbar – aber jede geopolitische Spannung in Fernost drückt auf den Kurs.",
  ASMR: "Baut Maschinen so groß wie ein Bus, ohne die kein moderner Chip entsteht. Exportverbote nach Fernost treffen den Umsatz direkt.",
  INTL: "Der einstige Chip-König kämpft mit Verlusten und baut milliardenschwere Fabriken. Subventionen und Zölle entscheiden über das Comeback.",
  AMDX: "Der ewige Zweite hinter Mvidia und Intal – mit Chips, die immer öfter besser sind. Entsprechend hoch die Erwartungen.",
  INFN: "Steckt in jedem E-Auto und jedem Windrad. Läuft die Autoindustrie schlecht, spürt Infinion das sofort.",
  MBNZ: "Der Stern auf der Haube verkauft sich vor allem in Asien und den USA – genau dort, wo Zölle drohen. Dafür gibt es eine hohe Dividende.",
  PRSH: "Hohe Margen, treue Kunden – aber das Elektro-Geschäft läuft schleppend und China kauft weniger Luxusautos.",
  BYDX: "Baut mehr Elektroautos als jeder andere und drängt nach Europa. Schutzzölle gegen Fernost sind das größte Risiko.",
  GSAC: "Verdient an Börsengängen, Übernahmen und Handel. Gute Börsenjahre sind gute Goldmann-Jahre – und umgekehrt.",
  BRKS: "Der legendäre Investor kauft seit Jahrzehnten ganze Firmen und behält sie für immer. Zahlt nie Dividende – und sitzt auf einem Berg Cash.",
  MCHR: "Versichert die Versicherer. Hohe Zinsen bringen mehr Ertrag auf die Rücklagen, schwere Stürme kosten Milliarden.",
  PAYP: "Fast jeder hat ein Konto, aber Apple Pay und Co. jagen Marktanteile. Billig bewertet, weil keiner an Wachstum glaubt.",
  MCDO: "Burger gehen immer – auch in der Krise. Gehört eigentlich zu den größten Immobilienbesitzern der Welt.",
  LVMX: "Über 70 Marken von Handtaschen bis Champagner. Hängt am Konsum reicher Chinesen und Amerikaner – Zölle treffen voll.",
  WMRT: "Der größte Händler der Welt profitiert, wenn Kunden sparen müssen. Zölle auf Importe aus Fernost verteuern sein Sortiment.",
  NKEE: "Lässt fast alles in Fernost produzieren. Jeder Zoll auf asiatische Importe frisst direkt in die Marge.",
  STBX: "Ein Latte für sieben Euro: Funktioniert, solange die Kunden sich das leisten wollen. Ein neuer Chef soll das Wachstum zurückbringen.",
  TTEN: "Verdient mit Öl und investiert in Wind und Solar. Hohe Dividende, schwankt mit dem Ölpreis.",
  NEXE: "Baut Wind- und Solarparks auf Kredit. Steigende Zinsen machen jedes Projekt teurer – fallende Zinsen beflügeln.",
  EONX: "Betreibt die Stromleitungen in halb Europa. Die Renditen sind vom Staat reguliert – sicher, aber langweilig.",
  RWEX: "Vom Kohlekonzern zum Ökostrom-Riesen. Verdient, wenn der Strompreis hoch ist.",
  LLLY: "Die Abnehmspritze hat Lilly zum wertvollsten Pharmakonzern der Welt gemacht. Jede Studie und jeder Preisdeckel bewegt den Kurs.",
  JNJX: "Erhöht seit über 60 Jahren die Dividende. Klagen wegen Babypuder belasten seit Jahren.",
  BAYR: "Eine teure Übernahme in den USA brachte Tausende Klagen. Die Dividende wurde auf fast null gekürzt – ein Sanierungsfall.",
  MRCK: "Ältestes Pharmaunternehmen der Welt, mehrheitlich in Familienbesitz. Beliefert auch die Chipindustrie.",
  CATX: "Gelbe Bagger auf jeder Baustelle der Welt. Ein Konjunkturbarometer: Läuft der Bau, läuft Caterpiller.",
  BOEG: "Qualitätsprobleme, Streiks, Milliardenverluste – aber die Auftragsbücher reichen für ein Jahrzehnt. Ein Comeback-Kandidat.",
  DHLX: "Transportiert den Welthandel. Zölle und schwacher Handel drücken die Mengen, der Onlinehandel stützt.",
  SCHN: "Liefert Kühlung und Stromverteilung für KI-Rechenzentren. Einer der großen Profiteure des Datenbooms.",
  VZNX: "Hohe Dividende, hohe Schulden, wenig Wachstum. Bewegt sich eher wie eine Anleihe – steigende Zinsen schaden.",
  LINX: "Liefert Sauerstoff und Wasserstoff per Pipeline – mit Verträgen über 15 Jahre. Kann Preissteigerungen fast immer weitergeben.",
  VNVX: "Besitzt über eine halbe Million Wohnungen, finanziert mit viel Schulden. Jede Zinserhöhung drückt auf die Bewertung.",
  PLDX: "Vermietet die Hallen, aus denen der Onlinehandel liefert. Profitiert vom Boom des Versandhandels, leidet unter hohen Zinsen.",
  DWNX: "Ein reiner Berlin-Wert: Mietendeckel-Debatten und Zinsen bestimmen den Kurs.",
  SNWF: 'Hat Datenbanken in die Cloud verlegt und rechnet nach Verbrauch ab. Jedes neue KI-Projekt bringt Umsatz – aber auch harte Konkurrenz von Startups mit günstigeren Angeboten.',
  SHPY: 'Stellt Millionen Händlern ihren eigenen Onlineshop bereit und verdient an jeder Zahlung mit.',
  ATLS: 'Fast jedes Softwareteam plant seine Arbeit mit Atlassen-Tools. Wächst über Selbstbedienung statt teurer Vertriebsteams.',
  SRVN: 'Automatisiert IT- und Personalprozesse in Großkonzernen – extrem treue Kunden, hohe Margen.',
  PNTR: 'Nutzer sammeln Ideen, Werbekunden zahlen dafür. Kämpft mit großen Plattformen um Werbebudgets.',
  DLVR: 'Liefert in über 70 Ländern, kämpft aber in jedem Markt gegen neue Apps und Preiskriege.',
  TMVW: 'Mittelständischer Softwareanbieter aus Süddeutschland: profitabel, aber verwundbar für schnellere Startups.',
  ADYN: 'Wickelt Zahlungen für die größten Plattformen der Welt ab – auf einer einzigen, selbst gebauten Technik.',
  KLRN: 'Hat den Ratenkauf an der Ladenkasse populär gemacht. Steigende Zinsen und Ausfälle sind das große Risiko.',
  SQRB: 'Begann mit einem Kartenleser fürs Smartphone, heute Bank-Ersatz für Millionen kleiner Händler.',
  RVLT: 'Die App-Bank wächst in ganz Europa um Millionen Kunden pro Jahr – Banken und Fintech-Startups jagen ihr Kunden ab.',
  HYPP: 'Verbindet Kreditvermittler und Banken digital. Hängt stark am Immobilienmarkt und an den Zinsen.',
  QLCM: 'Fast jedes Smartphone zahlt Lizenzgebühren an Kwalkomm. Jetzt drängt der Konzern in Auto- und KI-Chips.',
  ARMH: 'Baut selbst keine Chips, sondern verkauft die Baupläne – an Smartphone-, Auto- und Server-Hersteller.',
  AIXT: 'Mittelständischer Maschinenbauer aus Aachen mit Spezialanlagen für Leistungshalbleiter.',
  VSTS: 'Hat in über 80 Ländern Windräder aufgestellt. Lieferketten und Zinsen bestimmen die Marge.',
  SMEN: 'Nach einer Krise im Windgeschäft profitiert der Konzern jetzt vom Ausbau der Stromnetze.',
  ENPH: 'Liefert die Elektronik für Solardächer – sehr zinsempfindlich, weil Hausbesitzer auf Kredit kaufen.',
  PLUG: 'Verspricht seit Jahren den Durchbruch der Wasserstoffwirtschaft und braucht dafür ständig neues Geld.',
  NELH: 'Norwegischer Pionier für Elektrolyse. Jedes Förderprogramm bewegt die Aktie.',
  BNTX: 'Wurde mit einem Impfstoff weltbekannt und investiert das Geld jetzt in Krebs-Therapien.',
  MODR: 'Setzt alles auf die mRNA-Technik. Jede Studie entscheidet über Milliarden.',
  VRTX: 'Beherrscht die Behandlung der Mukoviszidose fast allein – Patente schützen die Gewinne.',
  QIAG: 'Liefert Kliniken und Laboren das Werkzeug für Gentests.',
  EVTC: 'Hamburger Forschungsdienstleister – entwickelt Wirkstoffe im Auftrag großer Pharmakonzerne.'
};

/* ---------- Wirtschaftliche Empfindlichkeiten ----------
   rate: Zinsempfindlichkeit (positiv = leidet unter steigenden Zinsen), infl: Preissetzungsmacht (positiv = profitiert von Inflation),
   cyc: Konjunkturabhängigkeit, home: Heimatmarkt (eu/us), exp: Anteil Auslandsumsatz, sc: Abhängigkeit von Importen/Lieferketten */
export const SECTOR_SENS = {
  tech: { rate: 1.4, infl: -0.3, cyc: 0.8 }, semi: { rate: 1.3, infl: -0.2, cyc: 1.3 }, auto: { rate: 0.6, infl: -0.5, cyc: 1.5 },
  fin: { rate: -0.8, infl: 0.2, cyc: 1.0 }, cons: { rate: 0.4, infl: 0.2, cyc: 0.6 }, energy: { rate: 0.2, infl: 1.2, cyc: 0.7 },
  health: { rate: 0.5, infl: 0.2, cyc: 0.2 }, ind: { rate: 0.5, infl: 0.1, cyc: 1.2 }, tel: { rate: 0.9, infl: 0.1, cyc: 0.3 }, chem: { rate: 0.4, infl: -0.4, cyc: 1.3 },
  util: { rate: 1.1, infl: 0.3, cyc: 0.3 }, realty: { rate: 1.8, infl: 0.4, cyc: 0.7 }
};
export const COMPANY_SENS = {
  MVDA: { home: 'us', exp: 0.55, sc: 0.8 }, PEAR: { home: 'us', exp: 0.5, sc: 0.9 }, MHRD: { home: 'us', exp: 0.4, sc: 0.2 }, ABET: { home: 'us', exp: 0.45, sc: 0.1 },
  AMZS: { home: 'us', exp: 0.3, sc: 0.6 }, TSLR: { home: 'us', exp: 0.4, sc: 0.4, rate: 1.6 }, MTVR: { home: 'us', exp: 0.5, sc: 0.3 }, SAPF: { home: 'eu', exp: 0.6, sc: 0.1 },
  SIMZ: { home: 'eu', exp: 0.6, sc: 0.3 }, ALNX: { home: 'eu', exp: 0.3, sc: 0 }, DBNK: { home: 'eu', exp: 0.3, sc: 0 }, VWGN: { home: 'eu', exp: 0.55, sc: 0.5 },
  BMVW: { home: 'eu', exp: 0.6, sc: 0.5 }, ADBS: { home: 'eu', exp: 0.65, sc: 0.8 }, NSTL: { home: 'eu', exp: 0.7, sc: 0.2, infl: 0.5 }, KOKA: { home: 'us', exp: 0.6, sc: 0.1, infl: 0.6 },
  EXXF: { home: 'us', exp: 0.4, sc: 0.1 }, SHLL: { home: 'eu', exp: 0.5, sc: 0.1 }, PFZR: { home: 'us', exp: 0.45, sc: 0.3 }, NVNO: { home: 'eu', exp: 0.6, sc: 0.2, infl: 0.6 },
  ABZZ: { home: 'eu', exp: 0.6, sc: 0.4 }, TTEL: { home: 'eu', exp: 0.2, sc: 0.3 }, QNTX: { home: 'us', exp: 0.3, sc: 0.5, rate: 2.5 }, SOLR: { home: 'eu', exp: 0.1, sc: 0.9, rate: 2.0 },
  NTFX: { home: 'us', exp: 0.5, sc: 0 }, JPMG: { home: 'us', exp: 0.2, sc: 0 }, VIZZ: { home: 'us', exp: 0.45, sc: 0 }, HRMZ: { home: 'eu', exp: 0.75, sc: 0.1, infl: 0.8 },
  RHST: { home: 'eu', exp: 0.3, sc: 0.2, cyc: 0.2 }, LUFZ: { home: 'eu', exp: 0.4, sc: 0.1, infl: -0.8 }, BSFA: { home: 'eu', exp: 0.55, sc: 0.3 }, CBZE: { home: 'us', exp: 0.3, sc: 0, rate: 1.8 },
  KRNH: { home: 'eu', exp: 0.1, sc: 0.1, infl: 0.3 }, RTST: { home: 'eu', exp: 0.35, sc: 0.3, steel: 1 }, MDVO: { home: 'eu', exp: 0.5, sc: 0.3 }, NWDT: { home: 'eu', exp: 0.4, sc: 0.6, rate: 1.2 },
  OKRL: { home: "us", exp: 0.45, sc: 0.1 },
  SLSF: { home: "us", exp: 0.35, sc: 0.05 },
  ADOB: { home: "us", exp: 0.45, sc: 0.05 },
  SPTF: { home: "eu", exp: 0.75, sc: 0.05 },
  UBRX: { home: "us", exp: 0.35, sc: 0.2 },
  ZLND: { home: "eu", exp: 0.6, sc: 0.7 },
  TSMK: { home: "asia", exp: 0.8, sc: 0.3 },
  ASMR: { home: "eu", exp: 0.85, sc: 0.3 },
  INTL: { home: "us", exp: 0.5, sc: 0.4 },
  AMDX: { home: "us", exp: 0.55, sc: 0.8 },
  INFN: { home: "eu", exp: 0.75, sc: 0.4 },
  MBNZ: { home: "eu", exp: 0.7, sc: 0.5 },
  PRSH: { home: "eu", exp: 0.75, sc: 0.4 },
  BYDX: { home: "asia", exp: 0.35, sc: 0.2 },
  GSAC: { home: "us", exp: 0.4, sc: 0 },
  BRKS: { home: "us", exp: 0.2, sc: 0.1 },
  MCHR: { home: "eu", exp: 0.6, sc: 0 },
  PAYP: { home: "us", exp: 0.45, sc: 0 },
  MCDO: { home: "us", exp: 0.55, sc: 0.1, infl: 0.5 },
  LVMX: { home: "eu", exp: 0.8, sc: 0.2, infl: 0.7 },
  WMRT: { home: "us", exp: 0.15, sc: 0.6 },
  NKEE: { home: "us", exp: 0.6, sc: 0.9 },
  STBX: { home: "us", exp: 0.35, sc: 0.3 },
  TTEN: { home: "eu", exp: 0.6, sc: 0.1 },
  NEXE: { home: "us", exp: 0.05, sc: 0.6 },
  EONX: { home: "eu", exp: 0.2, sc: 0.2 },
  RWEX: { home: "eu", exp: 0.35, sc: 0.4 },
  LLLY: { home: "us", exp: 0.4, sc: 0.2, infl: 0.6 },
  JNJX: { home: "us", exp: 0.45, sc: 0.2 },
  BAYR: { home: "eu", exp: 0.7, sc: 0.3 },
  MRCK: { home: "eu", exp: 0.8, sc: 0.3 },
  CATX: { home: "us", exp: 0.55, sc: 0.4 },
  BOEG: { home: "us", exp: 0.5, sc: 0.4 },
  DHLX: { home: "eu", exp: 0.7, sc: 0.2 },
  SCHN: { home: "eu", exp: 0.75, sc: 0.4 },
  VZNX: { home: "us", exp: 0.0, sc: 0.3 },
  LINX: { home: "eu", exp: 0.7, sc: 0.1, infl: 0.6 },
  VNVX: { home: "eu", exp: 0.0, sc: 0.0 },
  PLDX: { home: "us", exp: 0.3, sc: 0.0 },
  DWNX: { home: "eu", exp: 0.0, sc: 0.0 },
  SNWF: { home: "us", exp: 0.3, sc: 0.05 },
  SHPY: { home: "us", exp: 0.4, sc: 0.2 },
  ATLS: { home: "us", exp: 0.5, sc: 0.05 },
  SRVN: { home: "us", exp: 0.35, sc: 0.05 },
  PNTR: { home: "us", exp: 0.4, sc: 0.05 },
  DLVR: { home: "eu", exp: 0.8, sc: 0.2 },
  TMVW: { home: "eu", exp: 0.7, sc: 0.05 },
  ADYN: { home: "eu", exp: 0.7, sc: 0 },
  KLRN: { home: "eu", exp: 0.6, sc: 0 },
  SQRB: { home: "us", exp: 0.2, sc: 0.1 },
  RVLT: { home: "eu", exp: 0.8, sc: 0 },
  HYPP: { home: "eu", exp: 0.05, sc: 0 },
  QLCM: { home: "asia", exp: 0.75, sc: 0.5 },
  ARMH: { home: "eu", exp: 0.8, sc: 0.2 },
  AIXT: { home: "eu", exp: 0.85, sc: 0.4 },
  VSTS: { home: "eu", exp: 0.7, sc: 0.6 },
  SMEN: { home: "eu", exp: 0.6, sc: 0.4 },
  ENPH: { home: "us", exp: 0.2, sc: 0.8 },
  PLUG: { home: "us", exp: 0.1, sc: 0.5 },
  NELH: { home: "eu", exp: 0.7, sc: 0.4 },
  BNTX: { home: "eu", exp: 0.7, sc: 0.2 },
  MODR: { home: "us", exp: 0.4, sc: 0.2 },
  VRTX: { home: "us", exp: 0.4, sc: 0.2 },
  QIAG: { home: "eu", exp: 0.8, sc: 0.3 },
  EVTC: { home: "eu", exp: 0.75, sc: 0.2 },
  SFWN: { home: "eu", exp: 0.15, sc: 0.05 }, KRNS: { home: "eu", exp: 0.25, sc: 0.05 }, STRX: { home: "eu", exp: 0.6, sc: 0.05 }, SLTW: { home: "eu", exp: 0.85, sc: 0.4 }, ELMR: { home: "eu", exp: 0.75, sc: 0.5 }, JNOP: { home: "eu", exp: 0.65, sc: 0.3 }, PFVK: { home: "eu", exp: 0.75, sc: 0.3 }, HDDM: { home: "eu", exp: 0.8, sc: 0.4 }, HKLB: { home: "eu", exp: 0.3, sc: 0.2 }, ELRD: { home: "eu", exp: 0.6, sc: 0.5 }, GRNL: { home: "eu", exp: 0.4, sc: 0 }, FLTS: { home: "eu", exp: 0.05, sc: 0 }, BRGQ: { home: "eu", exp: 0.1, sc: 0.2 }, FNKL: { home: "eu", exp: 0.45, sc: 0.6 }, CMPG: { home: "eu", exp: 0.5, sc: 0.05 }, LBLM: { home: "eu", exp: 0.7, sc: 0.3 }, BVRS: { home: "eu", exp: 0.6, sc: 0.2 }, GRKF: { home: "eu", exp: 0.3, sc: 0.3 }, KRNW: { home: "eu", exp: 0.65, sc: 0.1 }, SDCH: { home: "eu", exp: 0.6, sc: 0.4 }, ALPW: { home: "eu", exp: 0.2, sc: 0.05 }, STBL: { home: "eu", exp: 0, sc: 0.2 }, KBFK: { home: "eu", exp: 0, sc: 0.1 }, HHLF: { home: "eu", exp: 0, sc: 0 }, WSCD: { home: "eu", exp: 0.2, sc: 0.05 }, NMTB: { home: "eu", exp: 0.6, sc: 0.05 }, HSNS: { home: "eu", exp: 0.55, sc: 0.3 }, TLNV: { home: "eu", exp: 0.6, sc: 0 }, FLMO: { home: "eu", exp: 0.3, sc: 0.4 }, PUMO: { home: "eu", exp: 0.75, sc: 0.8 }, GRHM: { home: "eu", exp: 0.65, sc: 0.3 }, ENKV: { home: "eu", exp: 0.4, sc: 0.2 }, LEXW: { home: "eu", exp: 0, sc: 0 }, WCKL: { home: "eu", exp: 0.75, sc: 0.3 }, VRNT: { home: "eu", exp: 0.1, sc: 0.1 }, HLMN: { home: "eu", exp: 0.7, sc: 0.5 }, SXTA: { home: "eu", exp: 0.5, sc: 0.2 }
};
export const sensOf = x => Object.assign({ home: 'eu', exp: 0.4, sc: 0.3 }, SECTOR_SENS[x.sector] || { rate: 0.5, infl: 0, cyc: 1 }, COMPANY_SENS[x.id] || {}, x.sens || {});
export const REGION = { eu: 'Europa', us: 'USA', asia: 'Fernost' };

/* ---------- Politik: Storylines mit Vorlauf ----------
   p: Grundwahrscheinlichkeit, dass es wirklich kommt; die angezeigte Markt-Einschätzung weicht davon ab */
export const POLICIES = [
  { k: 'tariff', by: 'us', on: 'eu', sectors: ['auto', 'chem', 'ind', 'cons'], rate: [15, 30], p: 0.6, rumor: 'Wahlkampf in den USA: Kandidat droht mit {r} % Strafzöllen auf europäische Autos und Industriegüter', draft: 'US-Handelsministerium legt Zollliste vor: {r} % auf europäische Autos, Chemie und Maschinen', yes: 'USA verhängen {r} % Strafzölle auf europäische Autos und Industriegüter', no: 'USA verschieben die Strafzölle auf europäische Waren' },
  { k: 'tariff', by: 'us', on: 'asia', sectors: 'all', rate: [20, 50], p: 0.6, rumor: 'Washington erwägt {r} % Zölle auf alle Importe aus Fernost', draft: 'Gesetzentwurf: {r} % Importzoll auf Elektronik, Stahl und Konsumgüter aus Fernost', yes: 'USA verhängen {r} % Zölle auf Importe aus Fernost', no: 'Kein Zoll auf Fernost-Importe: Weißes Haus lenkt ein' },
  { k: 'tariff', by: 'eu', on: 'us', sectors: ['tech', 'semi', 'cons', 'auto'], rate: [10, 25], p: 0.5, rumor: 'Brüssel prüft Gegenzölle von {r} % auf US-Waren', draft: 'EU-Kommission veröffentlicht Gegenzoll-Liste: {r} % auf US-Technik, Autos und Konsumgüter', yes: 'EU antwortet mit {r} % Gegenzöllen auf US-Waren', no: 'EU verzichtet vorerst auf Gegenzölle' },
  { k: 'tariff', by: 'eu', on: 'asia', sectors: ['ind', 'energy', 'auto'], rate: [15, 35], p: 0.55, rumor: 'EU erwägt Schutzzölle von {r} % gegen Billigstahl, Solarmodule und E-Autos aus Fernost', draft: 'Antidumping-Verfahren: EU schlägt {r} % Zoll auf Stahl, Solarmodule und E-Autos aus Fernost vor', yes: 'EU verhängt {r} % Schutzzölle auf Stahl, Solarmodule und E-Autos aus Fernost', no: 'EU lässt Schutzzölle gegen Fernost fallen' },
  { k: 'deal', p: 0.55, rumor: 'Hinter verschlossenen Türen: Unterhändler sprechen über ein Ende des Zollstreits', draft: 'Durchbruch in Sicht: Rahmenabkommen zum Abbau der Zölle liegt vor', yes: 'Handelsabkommen unterzeichnet: Zölle werden halbiert', no: 'Zollgespräche ohne Ergebnis abgebrochen' },
  { k: 'stimulus', size: 500, sectors: ['ind', 'semi', 'tech', 'energy'], p: 0.65, rumor: 'Regierung plant angeblich 500-Mrd.-Programm für Infrastruktur und KI', draft: 'Kabinett beschließt Entwurf: 500 Mrd. € für Infrastruktur, Netze und KI-Rechenzentren', yes: 'Parlament verabschiedet 500-Mrd.-Infrastruktur- und KI-Programm', no: 'Konjunkturpaket scheitert im Parlament' },
  { k: 'taxcut', p: 0.55, rumor: 'Koalition diskutiert Senkung der Unternehmenssteuer von 30 auf 25 %', draft: 'Gesetzentwurf: Unternehmenssteuer soll auf 25 % sinken', yes: 'Steuerreform beschlossen: Unternehmenssteuer sinkt auf 25 %', no: 'Steuerreform vertagt' },
  { k: 'dereg', sectors: ['fin', 'energy'], p: 0.6, rumor: 'Regierung will Banken- und Energieregeln lockern', draft: 'Deregulierungspaket für Banken und Energie liegt vor', yes: 'Deregulierung beschlossen: weniger Kapitalvorschriften und schnellere Genehmigungen', no: 'Deregulierung scheitert am Widerstand der Aufsicht' },
  { k: 'antitrust', ids: ['ABET', 'MHRD', 'MTVR', 'AMZS', 'PEAR'], p: 0.5, rumor: 'Wettbewerbshüter nehmen {n} ins Visier', draft: 'Kartellbehörde leitet förmliches Verfahren gegen {n} ein', yes: 'Kartellstrafe: {n} muss Milliarden zahlen und Geschäftsbereiche abtrennen', no: 'Kartellverfahren gegen {n} eingestellt' },
  { k: 'exportban', ids: ['MVDA', 'QNTX'], sectors: ['semi'], p: 0.55, rumor: 'Berichte: Regierung plant Exportverbot für KI-Chips nach Fernost', draft: 'Exportkontrolle: Liste mit verbotenen Chip-Lieferungen nach Fernost veröffentlicht', yes: 'Exportverbot für Hochleistungs-Chips nach Fernost tritt in Kraft', no: 'Exportverbot für KI-Chips abgewendet' },
  { k: 'defense', ids: ['RHST', 'ABZZ', 'SIMZ'], p: 0.7, rumor: 'NATO-Gipfel: Verteidigungsausgaben sollen auf 3,5 % steigen', draft: 'Haushaltsentwurf sieht Verdopplung des Verteidigungsetats vor', yes: 'Parlament beschließt Rekord-Verteidigungsetat', no: 'Verteidigungsetat wird gekürzt' }
];

/* ---------- Vermögensstufen ---------- */
export const TIERS = [
  // Alle Schwellen liegen auf dem ×100-Geldniveau (Start 1 Mio. €); Stufen ab 1 Bio. € sind neu
  { name: 'Kleinanleger', min: 0, credit: 1, acq: 0, margin: 0.030, terms: [3], hint: false, feeRate: 0.0005, perks: ['Sparpläne und Dividenden-Wiederanlage', 'Zinsen auf dein Guthaben', 'Wertpapierkredit zu Leitzins + 3,0 %'] },
  { name: 'Aktiver Trader', min: 2.5e6, credit: 1, acq: 0, margin: 0.025, terms: [3, 6, 12], hint: false, feeRate: 0.0005, perks: ['Wertpapierkredit zu Leitzins + 2,5 %', 'Festgeld über 6 und 12 Monate', 'Erweiterte Risikoanalyse (Beta, Volatilität)'] },
  { name: 'Fondsmanager', min: 25e6, credit: 1, acq: 0.25, margin: 0.020, terms: [3, 6, 12], hint: false, phase: true, feeRate: 0.0004, perks: ['Unternehmenskredit bis 25 % des Vermögens', 'Wertpapierkredit zu Leitzins + 2,0 %', 'Marktphasen-Radar, Ordergebühr 0,04 %'] },
  { name: 'Investor', min: 250e6, credit: 1, acq: 0.5, margin: 0.015, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.0003, perks: ['Unternehmenskredit bis 50 % des Vermögens', 'Analystentendenz vor jeder Quartalsbilanz', 'Wertpapierkredit zu Leitzins + 1,5 %'] },
  { name: 'Finanz-Tycoon', min: 2.5e9, credit: 1, acq: 1, margin: 0.010, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.0002, perks: ['Unternehmenskredit bis 100 % des Vermögens', 'Wertpapierkredit zu Leitzins + 1,0 %', 'Ordergebühr 0,02 %'] },
  // Ab hier zählt nicht nur Vermögen: jede Stufe verlangt zusätzlich einen Meilenstein (req: Text; Prüfung in wealth.js tierReq)
  { name: 'Mogul', min: 10e9, credit: 1, acq: 1.25, margin: 0.009, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00018, req: '15 Erfolge', perks: ['Unternehmenskredit bis 125 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,9 %', 'Ordergebühr 0,018 %'] },
  { name: 'Magnat', min: 25e9, credit: 1, acq: 1.5, margin: 0.008, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00016, req: 'eigenes Startup an der Börse oder eigene Bank', perks: ['Unternehmenskredit bis 150 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,8 %', 'Ordergebühr 0,016 %'] },
  { name: 'Börsenlegende', min: 50e9, credit: 1, acq: 1.75, margin: 0.007, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00014, req: '3 Wochenliga-Siege und Pulse-Glaubwürdigkeit ab 60', perks: ['Unternehmenskredit bis 175 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,7 %', 'Ordergebühr 0,014 %'] },
  { name: 'Dynastie', min: 100e9, credit: 1, acq: 2, margin: 0.006, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00012, req: 'Saisonsieg oder 10 gewonnene Duelle', perks: ['Unternehmenskredit bis 200 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,6 %', 'Ordergebühr 0,012 %'] },
  { name: 'Weltfinanz-Ikone', min: 500e9, credit: 1, acq: 2.5, margin: 0.005, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.0001, req: 'börsennotiertes Startup und eigene Bank, 10 Wochenliga-Siege', perks: ['Unternehmenskredit bis 250 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,5 %', 'Ordergebühr 0,01 %'] },
  // Neue Stufen oberhalb von 500 Mrd. €: Meilensteine in wealth.js (TIER_REQ), Vorteile wachsen nur noch langsam
  { name: 'Wirtschaftsmacht', min: 1e12, credit: 1, acq: 2.75, margin: 0.0045, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00009, req: '40 Erfolge und mindestens 10 Wochenliga-Siege', perks: ['Unternehmenskredit bis 275 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,45 %', 'Ordergebühr 0,009 %'] },
  { name: 'Schattenregent', min: 3e12, credit: 1, acq: 3, margin: 0.004, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00008, req: 'börsennotiertes Startup, eigene Bank und mindestens 2 Saisonsiege', perks: ['Unternehmenskredit bis 300 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,4 %', 'Ordergebühr 0,008 %'] },
  { name: 'Weltkonzern', min: 10e12, credit: 1, acq: 3.5, margin: 0.0035, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00007, req: 'börsennotiertes Startup, eigene Bank und 60 Erfolge', perks: ['Unternehmenskredit bis 350 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,35 %', 'Ordergebühr 0,007 %'] },
  { name: 'Jahrhundertvermögen', min: 30e12, credit: 1, acq: 4, margin: 0.003, terms: [3, 6, 12], hint: true, phase: true, feeRate: 0.00006, req: '5 Saisonsiege, 20 Wochenliga-Siege und 70 Erfolge', perks: ['Unternehmenskredit bis 400 % des Vermögens', 'Wertpapierkredit zu Leitzins + 0,3 %', 'Ordergebühr 0,006 %'] }
];
export const TIER_REWARD = [0, 100000, 500000, 2000000, 5000000, 10000000, 20000000, 40000000, 80000000, 150000000, 250000000, 400000000, 600000000, 1000000000]; // Aufstiegsprämien ×100; ab Stufe 11 aus der Zentralbank-Reserve, begrenzt durch deren Bestand
// Beleihungswerte für den Wertpapierkredit
export const LOMBARD = { stock: 0.5, etf: 0.6, fund: 0.5, bond: 0.8 }; // Grobwerte (für Altdaten); genaue Quoten je Wert in credit.js
// Großaktionärs-Schwellen (Anteil an allen Aktien)
export const OWNER = [
  { min: 0.01, name: 'Investor-Relations-Zugang', div: 0, hint: 0.7, perk: 'Tendenz vor jeder Quartalsbilanz' },
  { min: 0.05, name: 'Meldepflichtiger Großaktionär', div: 0, hint: 0.8, deep: true, perk: 'Tiefere Bilanz-Einblicke und Übernahmeangebot möglich' },
  { min: 0.25, name: 'Sperrminorität', div: 0, hint: 0.9, deep: true, vote: true, perk: 'Aufsichtsratssitz: Du stimmst über Dividende oder Reinvestition ab' },
  { min: 0.501, name: 'Mehrheitsaktionär', div: 0, hint: 0.95, deep: true, vote: true, perk: 'Kontrolle: Übernahme und Rückzug von der Börse möglich' }
];
export const HOLD_CREDIT_ADD = 0.01; // Zinsaufschlag auf den Wertpapierkredit einer Holding
export const PE_TAX = 0.25, PE_TAX_HOLD = 0.15; // Steuer auf den Quartalsgewinn eigener Firmen: privat / in einer Holding (Organschaft)
export const BID_MIN_SHARE = 0.05;    // Übernahmeangebot ab 5 % Beteiligung
export const LBO_SPREAD = 0.045;      // Übernahmekredit: Leitzins + 4,5 %
export const LBO_MAX_X = 4.5;         // höchstens 4,5 × operativer Jahresgewinn (EBIT)
export const LBO_MAX_SHARE = 0.6;     // höchstens 60 % des Kaufpreises
export const PE_STRATS = {
  cost: { name: 'Kosten radikal senken', desc: 'Marge +4 Prozentpunkte über zwei Quartale, Wachstum −3 Punkte für ein Jahr, einmalig 2 % des Umsatzes für Abfindungen.' },
  rnd: { name: 'KI- und F&E-Offensive', desc: 'Marge −3 Punkte für drei Quartale. Mit etwa 70 % Wahrscheinlichkeit danach +6 Punkte Wachstum über anderthalb Jahre.' },
  price: { name: 'Preise erhöhen', desc: 'Marge +3 Punkte, Wachstum −2 Punkte. Bei schlechtem Konsumklima springen Kunden stärker ab.' },
  special: { name: 'Sonderdividende ausschütten', desc: 'Das Unternehmen nimmt Kredit bis 3,5 × EBIT auf und schüttet das Geld an dich aus – zum Beispiel, um deine eigenen Kredite zu tilgen.' }
};
export const DEPOSIT_PREMIUM = { 3: 0.001, 6: 0.0015, 12: 0.002 }; // Aufschlag aufs Festgeld über dem Leitzins – immer unter dem günstigsten Wertpapierkredit (Leitzins + 0,3 %)
export const CASH_RATE_CAP = 10000000; // Guthabenzinsen bis zu diesem Betrag (10 Mio. €)

/* ---------- Marktphasen ---------- */
// mu: Marktrendite p. a., vol: Schwankungsfaktor, infl: Inflationsziel, tilt: Sektor-Rückenwind p. a., dur: Dauer in Handelstagen
export const REGIMES = {
  bull: { name: 'Bullenmarkt', mu: 0.18, vol: 0.85, infl: 2.4, dur: [30, 70], next: { side: 0.5, infl: 0.35, rec: 0.15 }, tilt: { tech: 0.05, semi: 0.1, cons: 0.03, ener: 0, prec: -0.05 }, desc: 'Steigende Kurse, gute Stimmung, niedrige Schwankungen. Wachstumswerte laufen besonders gut.' },
  side: { name: 'Seitwärtsphase', mu: 0.03, vol: 0.85, infl: 2.2, dur: [20, 50], next: { bull: 0.5, infl: 0.25, hike: 0.25 }, tilt: { health: 0.04, tel: 0.04 }, desc: 'Der Markt pendelt ohne klare Richtung. Dividenden und Zinsen tragen den Großteil der Rendite.' },
  infl: { name: 'Inflationsschub', mu: -0.02, vol: 1.1, infl: 5.0, dur: [20, 45], next: { hike: 0.7, side: 0.3 }, tilt: { energy: 0.15, fin: 0.05, tech: -0.1, semi: -0.1, ener: 0.2, prec: 0.15, metal: 0.1, agri: 0.1 }, desc: 'Preise steigen schneller als erwartet. Rohstoffe und Energie profitieren, teure Wachstumsaktien leiden.' },
  hike: { name: 'Zinswende', mu: -0.06, vol: 1.2, infl: 3.0, dur: [15, 35], next: { rec: 0.55, side: 0.45 }, tilt: { fin: 0.08, tech: -0.12, energy: 0.0, ind: -0.04, prec: -0.05, realty: -0.12, util: -0.05 }, desc: 'Die Zentralbank erhöht die Zinsen deutlich. Anleihen verlieren, Banken gewinnen, Hochbewertete fallen.' },
  rec: { name: 'Rezession', mu: -0.28, vol: 1.6, infl: 1.2, dur: [15, 40], next: { recov: 1 }, tilt: { health: 0.1, cons: 0.06, tel: 0.06, util: 0.06, realty: -0.06, auto: -0.15, ind: -0.1, fin: -0.08, ener: -0.2, metal: -0.15, prec: 0.12 }, desc: 'Die Wirtschaft schrumpft, Kurse fallen kräftig. Wer Geld übrig hat, kauft jetzt günstig nach.' },
  recov: { name: 'Erholung', mu: 0.28, vol: 1.1, infl: 1.8, dur: [20, 45], next: { bull: 1 }, tilt: { auto: 0.15, ind: 0.1, semi: 0.1, fin: 0.08, metal: 0.1, ener: 0.08, realty: 0.08 }, desc: 'Nach dem Tief geht es schnell wieder aufwärts. Zyklische Werte erholen sich am stärksten.' }
};

/* ---------- Termine & Nachrichtenvorlagen ---------- */
export const SECTOR_EVENTS = [
  { sector: 'semi', title: 'Halbleiter-Gipfel: Exportregeln für KI-Chips werden neu verhandelt' },
  { sector: 'health', title: 'Gesundheitsbehörde entscheidet über Preisdeckel für Medikamente' },
  { sector: 'auto', title: 'Autogipfel: Regierung berät über neue E-Auto-Prämie' },
  { sector: 'fin', title: 'Bankenaufsicht veröffentlicht Ergebnisse des Stresstests' },
  { sector: 'energy', title: 'OPEC+-Treffen: Förderquoten stehen auf der Tagesordnung' },
  { sector: 'tech', title: 'EU-Kommission entscheidet über Digitalsteuer für Plattformen' },
  { sector: 'ind', title: 'Bundestag stimmt über Infrastruktur- und Verteidigungspaket ab' },
  { sector: 'cons', title: 'Einzelhandelsverband legt Weihnachtsbilanz vor' },
  { sector: 'tel', title: 'Frequenzauktion für den neuen Mobilfunkstandard' },
  { sector: 'util', title: 'Netzagentur legt die erlaubten Renditen für Stromnetze fest' },
  { sector: 'realty', title: 'Bundestag stimmt über schärfere Mietpreisbremse ab' }
];
export const RUMORS = [
  { txt: '{n} prüft angeblich Übernahmeangebot eines Finanzinvestors', yes: '{n} bestätigt Übernahmeangebot mit {p} % Aufschlag', no: '{n} dementiert Übernahmegerüchte', up: [0.04, 0.12] },
  { txt: 'Insider: {n} steht kurz vor einem Großauftrag', yes: '{n} meldet Rekordauftrag', no: '{n}: Großauftrag geplatzt', up: [0.03, 0.06] },
  { txt: 'Medienbericht: {n} plant Sonderdividende', yes: '{n} kündigt Sonderdividende an', no: '{n}: Keine Sonderdividende geplant', up: [0.02, 0.04] },
  { txt: 'Gerücht: {n} droht hohe Strafe der Wettbewerbsbehörde', yes: 'Behörde verhängt Milliardenstrafe gegen {n}', no: '{n}: Wettbewerbsverfahren eingestellt', up: [-0.06, -0.03] }
];



/* ---------- Ventures: Spieler-Startups ----------
   Zeit: ein Startup-Quartal dauert je nach Phase 5–21 Handelstage, nach dem Börsengang gilt der normale Quartalstakt.
   Geldwerte pro Startup-Jahr (ARR = Jahresumsatz aus laufenden Verträgen). */
export const BIZ_MODELS = {
  saas: { name: 'B2B Enterprise SaaS', sub: 'KI & Software für Unternehmen', sector: 'tech', hyper: true, why: 'Software kostet pro zusätzlichem Kunden fast nichts (Grenzkosten nahe null). Wachstum begrenzen nur Vertrieb und Kapital.', pro: 'Treue Kunden (niedriger Churn), hohe Bruttomarge, planbare Umsätze', con: 'Langsame Verkaufszyklen am Anfang, teure Kundengewinnung', gm: 0.80, churn: 0.035, cac: 2400, arpu: 6000, conv: 0.85, net: 0.6, tam: 1.5e9, mult: 7.5, matM: 0.32, moat: 0.35, pace: 1.0, ipoArr: 50000000, sens: { rate: 1.5, cons: 0.2, tar: 0.1, reg: 0.4 } },
  b2c: { name: 'B2C Consumer-Plattform', sub: 'App, Community, Marktplatz für Endkunden', sector: 'tech', hyper: true, why: 'Jeder neue Nutzer macht die Plattform für alle anderen wertvoller (Netzwerkeffekt), Server kosten pro Nutzer nur Cent.', pro: 'Explosives Nutzerwachstum, starke Netzwerkeffekte', con: 'Hoher Marketing- und Server-Burn, Kunden springen bei schlechter Konsumlaune ab', gm: 0.60, churn: 0.16, cac: 8, arpu: 36, conv: 1.0, net: 1.0, tam: 2e9, mult: 6, matM: 0.25, moat: 0.25, pace: 0.8, ipoArr: 40000000, sens: { rate: 1.3, cons: 1.0, tar: 0.1, reg: 0.7 } },
  fintech: { name: 'Fintech / Marktplatz', sub: 'Zahlungen, Kredite, Handel – Verdienst über Transaktionen', sector: 'fin', hyper: true, why: 'Digitale Transaktionen skalieren fast ohne Zusatzkosten. Mehr Händler ziehen mehr Kunden an und umgekehrt.', pro: 'Verdient an jedem Umsatz mit (Take-Rate), profitiert von Zinsen und Boomphasen', con: 'Bei Dominanz drohen Regulierung und Kartellverfahren', gm: 0.55, churn: 0.07, cac: 40, arpu: 220, conv: 0.9, net: 0.8, tam: 1.2e9, mult: 9, matM: 0.30, moat: 0.3, pace: 1.0, ipoArr: 60000000, sens: { rate: -0.2, cons: 0.6, tar: 0.1, reg: 1.0 } },
  deeptech: { name: 'DeepTech / Hardware', sub: 'Chips, Robotik, Sensoren', sector: 'semi', hyper: false, why: 'Jedes Gerät muss gebaut werden: Fabriken, Lieferketten und Importzölle begrenzen das Tempo. Wachstum kommt stufenweise über Investitionen (CapEx).', pro: 'Starke Patente (Burggraben), hohe Margen im Reifestadium, Subventionen', con: 'Kapazität muss erst gebaut werden, Zölle verteuern Bauteile', gm: 0.38, churn: 0.025, cac: 12000, arpu: 30000, conv: 0.8, net: 0.1, tam: 2e9, mult: 18, matM: 0.42, moat: 0.75, cap: { unit: 60, cost: 20000, q: 1 }, subsidy: ['semi', 'ind', 'tech'], pace: 1.25, ipoArr: 40000000, sens: { rate: 0.9, cons: 0.2, tar: 1.0, reg: 0.2 } },
  cleantech: { name: 'CleanTech / Energie', sub: 'Speicher, Wasserstoff, Solar- und Windtechnik', sector: 'energy', hyper: false, why: 'Anlagen und Projekte brauchen Material, Genehmigungen und Finanzierung – Wachstum kommt Projekt für Projekt.', pro: 'Lange Lieferverträge, starke Subventionen, Preissetzungsmacht bei hohen Energiepreisen', con: 'Sehr zinsempfindlich, Zölle auf Komponenten aus Fernost', gm: 0.40, churn: 0.02, cac: 11000, arpu: 40000, conv: 0.8, net: 0.05, tam: 2e9, mult: 16, matM: 0.38, moat: 0.6, cap: { unit: 50, cost: 30000, q: 1 }, subsidy: ['energy', 'ind'], pace: 1.0, ipoArr: 25000000, sens: { rate: 1.6, cons: 0.1, tar: 0.7, reg: 0.3 } },
  biotech: { name: 'Biotech / Pharma', sub: 'Wirkstoffe, Diagnostik, Medizintechnik', sector: 'health', hyper: false, why: 'Klinische Studien und Zulassungen bestimmen das Tempo – kein Geld der Welt beschleunigt eine Studie beliebig.', pro: 'Patentschutz für viele Jahre, sehr hohe Margen nach der Zulassung', con: 'Umsatz erst nach erfolgreicher Studie, Rückschläge möglich', gm: 0.75, churn: 0.02, cac: 20000, arpu: 60000, conv: 0.7, net: 0.05, tam: 1.5e9, mult: 7.5, matM: 0.45, moat: 0.9, cap: { unit: 80, cost: 40000, q: 1 }, trial: true, subsidy: ['health'], pace: 1.0, ipoArr: 40000000, sens: { rate: 1.0, cons: 0, tar: 0.2, reg: 0.5 } }
};
// Phasen: ARR-Schwelle, Liquiditätsfaktor fürs Nettovermögen, Beleihungsquote, Dauer eines Startup-Quartals in Handelstagen
/* ---------- Produktbaum: 3 Stufen à 2 exklusive Pfade je Geschäftsmodell ----------
   fx: Effekte nach Fertigstellung (Multiplikatoren bzw. Punkte) · tags: passende Kunden-Radar-Signale */
const N = (k, name, desc, fx, tags, o = {}) => Object.assign({ k, name, desc, fx, tags, ship: true }, o); // ship: kundensichtbar → braucht einen Launch; I(): internes Projekt, wirkt sofort
const NI = (k, name, desc, fx, tags, o = {}) => N(k, name, desc, fx, tags, Object.assign({ ship: false }, o));
export const PRODUCT_TREE = {
  saas: [
    [N('viral', 'Self-Serve & Viral-Loop', 'Kunden testen selbst und laden Kollegen ein. Günstige Kundengewinnung, kleinere Tickets.', { cac: 0.8, arpu: 0.92 }, ['scale', 'cost']), N('api', 'Enterprise-API & Schnittstellen', 'Tiefe Integration in die IT von Konzernen. Teurer Vertrieb, große und treue Kunden.', { arpu: 1.25, churn: 0.85, conv: 0.9 }, ['security'])],
    [N('agent', 'Autonomer KI-Agent', 'Die Software erledigt Aufgaben selbst. Höhere Preise und mehr Abschlüsse – solange KI gefragt ist.', { arpu: 1.15, conv: 1.1 }, ['ai']), N('onprem', 'Compliance & On-Premise', 'Läuft im eigenen Rechenzentrum der Kunden. Weniger Kündigungen, etwas weniger Marge.', { churn: 0.8, gm: -0.03 }, ['privacy', 'security'])],
    [N('eco', 'Plattform-Ökosystem', 'Partner bauen Apps auf deiner Plattform – Netzwerkeffekte senken die Kundenkosten.', { net: 0.3, cac: 0.85 }, ['scale']), N('suite', 'Vertikale Monopol-Suite', 'Komplettlösung für eine Branche. Höchste Preise, kaum Wechsel.', { arpu: 1.3, churn: 0.85 }, ['cost'])]
  ],
  b2c: [
    [N('social', 'Social Sharing & Referral', 'Nutzer werben Nutzer. Sehr günstiges Wachstum, etwas flüchtigere Kunden.', { cac: 0.75, churn: 1.05 }, ['scale']), N('sub', 'Premium-Abo', 'Bezahlfunktionen statt Werbung: mehr Umsatz je Nutzer, langsameres Wachstum.', { arpu: 1.25, conv: 0.9 }, ['cost'])],
    [N('aifeed', 'KI-Personalisierung', 'Jeder sieht genau, was ihn interessiert. Mehr Abschlüsse, längere Bindung.', { conv: 1.15, churn: 0.9 }, ['ai']), N('privacy', 'Privacy-First', 'Keine Datensammelei – Vertrauen hält Nutzer, Werbung wird etwas teurer.', { churn: 0.85, cac: 1.05 }, ['privacy'])],
    [N('market', 'Marktplatz-Öffnung', 'Händler verkaufen über deine App: Netzwerkeffekt und Provisionen.', { net: 0.3, arpu: 1.1 }, ['scale']), N('super', 'Super-App', 'Alles in einer App – Nutzer gehen nicht mehr weg.', { arpu: 1.2, churn: 0.85 }, ['ai'])]
  ],
  fintech: [
    [N('card', 'Karte & Wallet', 'Bezahlen mit Karte und Handy: massentauglich, günstige Kundengewinnung.', { cac: 0.85 }, ['scale']), N('bnpl', 'Kredit & Ratenkauf', 'Verdient an Zinsen und Gebühren – lukrativ, aber riskanter.', { arpu: 1.25, churn: 1.1 }, ['cost'])],
    [N('fraud', 'KI-Betrugserkennung', 'Weniger Ausfälle und Betrug: bessere Marge, mehr Vertrauen.', { gm: 0.04, churn: 0.9 }, ['ai', 'security']), N('license', 'Eigene Banklizenz', 'Unabhängig von Partnerbanken – höhere Erträge, mehr Aufsicht.', { arpu: 1.15, opex: 1.05 }, ['security', 'privacy'])],
    [N('embedded', 'Embedded-Finance-API', 'Andere Apps bauen deine Finanzprodukte ein: Netzwerkeffekt.', { net: 0.3, conv: 1.1 }, ['scale']), N('wealth', 'Vermögensplattform', 'Sparpläne und Depots: hohe Erträge je Kunde, treue Kunden.', { arpu: 1.25, churn: 0.85 }, ['cost'])]
  ],
  deeptech: [
    [N('plat', 'Gemeinsame Plattform-Architektur', 'Ein Grunddesign für alle Produkte: weniger Komplexität bei jedem Ausbau.', { plat: 1, gm: 0.02 }, ['cost']), N('custom', 'Maßgeschneiderte Chips', 'Jeder Großkunde bekommt sein Design: höhere Preise, aber jeder Ausbau wird komplexer.', { arpu: 1.25, conv: 0.9 }, ['ai'])],
    [N('edge', 'Edge-KI-Beschleuniger', 'KI direkt im Gerät statt in der Cloud.', { arpu: 1.15, conv: 1.1 }, ['ai']), N('secure', 'Sicherheits-Hardware', 'Für Verteidigung und kritische Infrastruktur: lange Verträge.', { churn: 0.8 }, ['security'])],
    [N('fab', 'Eigene Fertigungslinie', 'Mehr Kapazität je Ausbaustufe und bessere Marge – hohe Fixkosten.', { capU: 1.4, gm: 0.04 }, ['scale']), N('fabless', 'Fabless & Lizenzmodell', 'Fremde Fabriken fertigen, du lizenzierst: hohe Marge, weniger Kapazität.', { gm: 0.08, capU: 0.9 }, ['cost'])]
  ],
  cleantech: [
    [N('storage', 'Netzspeicher', 'Batterieparks stabilisieren das Stromnetz.', { arpu: 1.15 }, ['green']), N('h2', 'Wasserstoff-Elektrolyse', 'Grüner Wasserstoff für Industrie: große Projekte, längere Vertriebszyklen.', { arpu: 1.3, conv: 0.85 }, ['green', 'security'])],
    [N('soft', 'KI-Lastmanagement', 'Software steuert Erzeugung und Verbrauch: bessere Marge.', { gm: 0.04 }, ['ai']), N('modular', 'Modulare Serienfertigung', 'Standardmodule statt Einzelprojekte: mehr Kapazität je Ausbau.', { capU: 1.3 }, ['cost', 'scale'])],
    [N('ppa', 'Langfristige Lieferverträge', 'Strom-Abnahmeverträge über Jahre: kaum Kündigungen.', { churn: 0.7 }, ['cost']), N('vpp', 'Virtuelles Kraftwerk', 'Tausende Anlagen als ein Kraftwerk: Netzwerkeffekt.', { net: 0.2, arpu: 1.15 }, ['green', 'scale'])]
  ],
  biotech: [
    [N('small', 'Small-Molecule-Wirkstoff', 'Klassische Tablette: günstiger herzustellen, Patent schützt das Molekül.', { pat: 2e7 }, ['cost']), N('bio', 'Biologikum / Antikörper', 'Komplexer, teurer, aber schwer zu kopieren.', { pat: 4e7, opex: 1.05 }, ['security'])],
    [N('aidesign', 'KI-Wirkstoffdesign', 'KI findet Kandidaten schneller: stärkere Patente, höhere Erfolgschance.', { pat: 3e7, conv: 1.1 }, ['ai']), N('orphan', 'Orphan-Indikation', 'Seltene Krankheit: kleine Zielgruppe, sehr hohe Preise und Marktexklusivität.', { pat: 5e7, arpu: 1.3 }, ['privacy'])],
    [N('mrna', 'Plattformtechnologie', 'Eine Technologie für viele Wirkstoffe – das wertvollste Patent.', { pat: 8e7, net: 0.1 }, ['scale', 'ai']), N('mass', 'Blockbuster-Massenmarkt', 'Millionen Patienten: hohe Abschlüsse, mehr Preisdruck.', { arpu: 1.2, conv: 1.2 }, ['cost'])]
  ]
};
// Kunden-Radar: Marktsignale aus Makro, Zinsen und Politik (die drei stärksten sind aktiv)
export const RADAR = {
  cost: { name: 'Kostendruck hoch', desc: 'Hohe Zinsen oder schwaches Konsumklima: Kunden wollen sparen.' },
  ai: { name: 'KI-Nachfrage hoch', desc: 'Unternehmen und Verbraucher investieren in KI.' },
  privacy: { name: 'Datenschutz-Fokus', desc: 'Regulierung und Skandale machen Datenschutz zum Kaufargument.' },
  green: { name: 'Energiewende', desc: 'Förderprogramme und Energiepreise treiben saubere Technik.' },
  security: { name: 'Sicherheit & Resilienz', desc: 'Zölle und Konflikte: Kunden wollen verlässliche Lieferketten.' },
  scale: { name: 'Wachstumshunger', desc: 'Niedrige Zinsen und gute Stimmung: Kunden probieren Neues aus.' }
};
export const FOCUS = { max: 8, regen: 3, regenLow: 1, cost: { clean: 2, mvp: 1, push: 1, refactor: 1, ab: 1, audit: 1, attack: 2, repath: 3, neg: 1 } };
export const NODE_STEPS = [3, 4, 6, 10, 15, 20, 24, 28, 32];        // Produkt-Bereich: Tage je Tiefe bei vollem F&E-Budget (MVP: halb so viele)
export const LANE_STEPS = [5, 7, 10, 15, 20, 25, 28, 32, 36];      // weitere Bereiche: längere Projekte
export const NODE_COST = [1500, 6000, 24000, 80000, 250000, 600000, 1200000, 2200000, 4000000]; // Entwicklungsbudget je Tiefe (skaliert mit dem Umsatz)
// Fokusbaum: Produkt-Bahn (PRODUCT_TREE) + zwei weitere Bahnen je Geschäftsmodell, je 5 Stufen
export const PROD_LANE = { saas: 'Produkt', b2c: 'Produkt', fintech: 'Produkt', deeptech: 'Produkt', cleantech: 'Technologie', biotech: 'Pipeline' };
const P45 = {
  saas: [[N('copilot', 'KI-Copilot-Suite', 'Assistent in jedem Arbeitsschritt: höhere Preise, mehr Abschlüsse.', { arpu: 1.15, conv: 1.1 }, ['ai']), N('templates', 'Branchen-Vorlagen', 'Fertige Lösungen je Branche: schneller verkauft, treuere Kunden.', { conv: 1.15, churn: 0.9 }, ['cost'])],
    [N('aos', 'Autonomes Business-OS', 'Die Software führt ganze Abteilungen: Premiumpreise.', { arpu: 1.3, churn: 0.9 }, ['ai', 'scale']), N('openplat', 'Offene Entwickler-Plattform', 'Tausende Erweiterungen von Dritten: Netzwerkeffekt.', { net: 0.25, cac: 0.85 }, ['scale'])]],
  b2c: [[N('creator', 'Creator-Tools', 'Nutzer erstellen Inhalte für andere: Wachstum aus der Community.', { cac: 0.85, churn: 0.92 }, ['scale']), N('premium2', 'Premium+-Stufe', 'Teure Pro-Funktionen für Power-User.', { arpu: 1.2 }, ['cost'])],
    [N('companion', 'KI-Begleiter', 'Persönlicher Assistent für alles: Nutzer bleiben dabei.', { churn: 0.85, arpu: 1.1 }, ['ai']), N('worldapp', 'Weltweite Super-App', 'Ein Konto für Bezahlen, Shoppen und Kommunikation.', { net: 0.25, arpu: 1.15 }, ['scale'])]],
  fintech: [[N('robo', 'Robo-Advisor', 'Automatische Geldanlage: mehr Ertrag je Kunde.', { arpu: 1.15, churn: 0.92 }, ['ai']), N('bizacc', 'Geschäftskonto', 'Firmenkunden mit hohem Volumen.', { arpu: 1.2, conv: 0.95 }, ['cost'])],
    [N('banking', 'Vollbank-App', 'Alles aus einer Hand – Kunden wechseln kaum noch.', { churn: 0.8, arpu: 1.1 }, ['security']), N('rails', 'Globale Zahlungsinfrastruktur', 'Andere Finanzfirmen laufen über deine Schienen.', { net: 0.25, gm: 0.03 }, ['scale'])]],
  deeptech: [[N('nextgen', 'Nächste Chip-Generation', 'Doppelte Leistung pro Watt: Premiumpreise.', { arpu: 1.2, conv: 1.05 }, ['ai']), N('module', 'Komplettmodule', 'Fertige Module statt Einzelchips: einfacher verkauft.', { conv: 1.15, gm: 0.02 }, ['cost'])],
    [N('neuro', 'Neuromorphe Architektur', 'Technologiesprung, den Rivalen kaum kopieren.', { arpu: 1.3, churn: 0.85 }, ['ai', 'security']), N('ecosys', 'Hardware-Ökosystem', 'Software und Tools rund um die Chips binden Kunden.', { net: 0.15, churn: 0.85 }, ['scale'])]],
  cleantech: [[N('solidst', 'Feststoffspeicher', 'Höhere Dichte, längere Lebensdauer: höhere Preise.', { arpu: 1.2 }, ['green']), N('turnkey', 'Schlüsselfertige Anlagen', 'Kunden kaufen Komplettpakete: mehr Abschlüsse.', { conv: 1.15 }, ['cost'])],
    [N('fusionready', 'Netz-Plattform der Zukunft', 'Steuert ganze Regionen – Infrastruktur, die bleibt.', { churn: 0.8, arpu: 1.15 }, ['green', 'security']), N('greenh2', 'Grüner Wasserstoff im Großmaßstab', 'Industriekunden mit Langfristverträgen.', { arpu: 1.25, conv: 0.95 }, ['green'])]],
  biotech: [[N('combo', 'Kombinationstherapie', 'Zwei Wirkstoffe zusammen: stärkere Wirkung, neues Patent.', { pat: 6e7, conv: 1.05 }, ['ai']), N('lifecycle', 'Neue Indikationen', 'Der Wirkstoff hilft bei weiteren Krankheiten.', { pat: 4e7, conv: 1.15 }, ['cost'])],
    [N('cure', 'Heilende Gentherapie', 'Einmalige Behandlung statt lebenslanger Medikamente: höchste Preise.', { pat: 1.2e8, arpu: 1.4 }, ['ai', 'scale']), N('platform2', 'Wirkstoff-Plattform 2.0', 'Neue Kandidaten im Monatstakt.', { pat: 9e7, net: 0.1 }, ['scale'])]]
};
for (const m in P45) PRODUCT_TREE[m].push(...P45[m]);
// Weitere Bahnen: [Schlüssel, Name, 5 Stufen à 2 Optionen]; interne Projekte (NI) wirken sofort, Features (N) brauchen einen Launch
export const LANES = {
  saas: [{ k: 'gtm', name: 'Go-to-Market', tiers: [
    [N('trial', 'Self-Serve-Trial', 'Kostenlos testen, selbst kaufen: günstigere Kundengewinnung.', { cac: 0.9 }, ['scale']), NI('sdr', 'Outbound-Team', 'Vertriebler sprechen Wunschkunden an.', { conv: 1.1 }, ['cost'])],
    [NI('partner', 'Partner-Kanal', 'Systemhäuser verkaufen mit.', { cac: 0.9, conv: 1.05 }, ['scale']), NI('csm', 'Customer Success', 'Betreuung senkt Kündigungen.', { churn: 0.88 }, ['cost'])],
    [NI('enterprise', 'Enterprise-Sales', 'Großkunden-Teams für Konzerne.', { arpu: 1.15, conv: 0.95 }, ['security']), N('plg', 'Product-led Growth', 'Das Produkt verkauft sich selbst.', { cac: 0.85 }, ['scale'])],
    [N('market', 'Marktplatz-Listings', 'In allen großen Cloud-Marktplätzen gelistet.', { conv: 1.15, cac: 0.92 }, ['scale']), NI('vertical', 'Branchen-Vertrieb', 'Spezialisten je Branche.', { arpu: 1.1, churn: 0.92 }, ['cost'])],
    [NI('global', 'Globale Rahmenverträge', 'Konzernweite Lizenzen auf allen Kontinenten.', { arpu: 1.2, churn: 0.85 }, ['security']), NI('channel2', 'Globales Partnernetz', 'Tausende Wiederverkäufer weltweit.', { net: 0.15, cac: 0.85 }, ['scale'])]] },
  { k: 'infra', name: 'Infrastruktur', tiers: [
    [NI('monitor', 'Monitoring & Alarme', 'Fehler werden gesehen, bevor Kunden sie merken.', { churn: 0.95 }, ['cost']), NI('ci', 'Automatisierte Releases', 'Schnellere Entwicklung, weniger Bugs.', { opex: 0.97 }, ['cost'])],
    [NI('multireg', 'Multi-Region-Betrieb', 'Läuft in mehreren Rechenzentren: kaum Ausfälle.', { churn: 0.92 }, ['security']), NI('finops', 'Cloud-Kostenkontrolle', 'Server kosten deutlich weniger.', { gm: 0.03 }, ['cost'])],
    [NI('soc2', 'SOC2 / ISO-Zertifikate', 'Konzerne dürfen kaufen.', { conv: 1.1, arpu: 1.05 }, ['security', 'privacy']), NI('perf', 'Performance-Offensive', 'Doppelt so schnell: zufriedenere Kunden.', { churn: 0.93 }, ['scale'])],
    [NI('dataplat', 'Datenplattform', 'Alle Kundendaten nutzbar für neue Funktionen.', { arpu: 1.08, gm: 0.02 }, ['ai']), NI('sovereign', 'Souveräne Cloud', 'Daten bleiben im Land – Behörden kaufen.', { conv: 1.08, churn: 0.92 }, ['privacy'])],
    [NI('ownmodel', 'Eigene KI-Modelle', 'Keine Abhängigkeit von Anbietern, bessere Marge.', { gm: 0.05, pmf: 0.02 }, ['ai']), NI('edgeinf', 'Weltweites Edge-Netz', 'Überall schnell, überall verfügbar.', { churn: 0.9, net: 0.05 }, ['scale'])]] }],
  b2c: [{ k: 'growth', name: 'Wachstum', tiers: [
    [N('referral', 'Referral-Programm', 'Belohnung für jede Einladung.', { cac: 0.88 }, ['scale']), NI('aso', 'App-Store-Optimierung', 'Besser gefunden werden.', { conv: 1.08 }, ['cost'])],
    [NI('creators', 'Creator-Programm', 'Influencer werben gegen Umsatzbeteiligung.', { cac: 0.9 }, ['scale']), N('streaks', 'Streaks & Belohnungen', 'Tägliche Gewohnheiten halten Nutzer.', { churn: 0.9 }, ['cost'])],
    [N('community', 'Community-Features', 'Nutzer helfen Nutzern.', { churn: 0.9, net: 0.05 }, ['scale']), NI('brand', 'Markenkampagne', 'Bekanntheit senkt die Werbekosten.', { cac: 0.9 }, ['cost'])],
    [N('gamify', 'Gamification', 'Ranglisten und Abzeichen.', { churn: 0.88, conv: 1.05 }, ['scale']), NI('localize', 'Lokalisierung', '30 Sprachen, lokale Zahlungsmittel.', { conv: 1.1 }, ['scale'])],
    [N('globallaunch', 'Weltweiter Launch', 'Gleichzeitiger Start in allen Märkten.', { conv: 1.15, net: 0.1 }, ['scale']), NI('loyal', 'Treueprogramm', 'Punkte und Vorteile für Stammkunden.', { churn: 0.85 }, ['cost'])]] },
  { k: 'plat', name: 'Plattform', tiers: [
    [NI('scale1', 'Skalierbare Architektur', 'Hält Millionen Nutzer aus.', { churn: 0.95 }, ['scale']), NI('trust', 'Trust & Safety', 'Moderation hält die Plattform sauber.', { churn: 0.95 }, ['privacy'])],
    [NI('recsys', 'Personalisierungs-Engine', 'Jeder Feed passt besser.', { conv: 1.08 }, ['ai']), NI('cdn', 'Eigenes Auslieferungsnetz', 'Günstigere Server.', { gm: 0.03 }, ['cost'])],
    [N('payments', 'In-App-Payments', 'Bezahlen ohne die App zu verlassen.', { arpu: 1.1 }, ['cost']), NI('dataprot', 'Datenschutz-Zentrale', 'Vertrauen als Verkaufsargument.', { churn: 0.93 }, ['privacy'])],
    [N('ads', 'Eigenes Werbenetzwerk', 'Zusätzliche Erlöse je Nutzer.', { arpu: 1.15, churn: 1.03 }, ['scale']), NI('aiops', 'KI-Betrieb', 'Automatisierter Betrieb senkt Kosten.', { gm: 0.04 }, ['ai'])],
    [N('ecosys2', 'Entwickler-Ökosystem', 'Dritte bauen Apps in deiner App.', { net: 0.2 }, ['scale']), NI('ownai', 'Eigene KI-Modelle', 'Unabhängig und günstiger.', { gm: 0.04, pmf: 0.02 }, ['ai'])]] }],
  fintech: [{ k: 'dist', name: 'Vertrieb & Partner', tiers: [
    [NI('partnerbank', 'Partnerbank', 'Eine Bank liefert Konto und Einlagensicherung.', { conv: 1.08 }, ['security']), N('waitlist', 'Wartelisten-Launch', 'Exklusiver Zugang macht neugierig.', { cac: 0.9 }, ['scale'])],
    [NI('merchants', 'Händlernetz', 'Tausende Shops akzeptieren dich.', { net: 0.08, conv: 1.05 }, ['scale']), NI('affiliate', 'Vergleichsportale', 'Kunden kommen über Portale.', { cac: 0.9 }, ['cost'])],
    [N('embedded2', 'Embedded-Partner', 'Apps bauen deine Produkte ein.', { net: 0.1, cac: 0.9 }, ['scale']), NI('smb', 'Mittelstands-Vertrieb', 'Firmenkunden mit höherem Volumen.', { arpu: 1.1 }, ['cost'])],
    [NI('corporate', 'Konzernkunden', 'Zahlungsverkehr für Großunternehmen.', { arpu: 1.2, conv: 0.95 }, ['security']), N('crossborder', 'Auslandszahlungen', 'Günstig in alle Länder überweisen.', { arpu: 1.1, conv: 1.05 }, ['scale'])],
    [NI('intlic', 'Internationale Lizenzen', 'Zulassung in den wichtigsten Märkten.', { conv: 1.1, net: 0.1 }, ['security']), NI('bankpart', 'Banken-Allianz', 'Banken nutzen deine Technik.', { arpu: 1.15, churn: 0.9 }, ['scale'])]] },
  { k: 'risk', name: 'Regulierung & Risiko', tiers: [
    [NI('kyc', 'Digitales KYC', 'Konto in fünf Minuten – sicher.', { conv: 1.08 }, ['security']), NI('aml', 'Geldwäsche-Prävention', 'Aufsicht zufrieden, weniger Ausfälle.', { gm: 0.02 }, ['security'])],
    [NI('riskmodel', 'KI-Risikomodell', 'Bessere Kreditentscheidungen.', { gm: 0.03, churn: 0.95 }, ['ai']), NI('compl', 'Compliance-Team', 'Weniger Ärger mit der Aufsicht.', { opex: 0.97 }, ['security'])],
    [NI('licup', 'Lizenz-Upgrade', 'Mehr Produkte erlaubt.', { arpu: 1.1 }, ['security']), N('insure', 'Einlagenschutz-Plus', 'Kunden vertrauen größere Beträge an.', { churn: 0.9, arpu: 1.05 }, ['security'])],
    [NI('stress', 'Stresstest-fest', 'Krisen erschüttern das Geschäft weniger.', { churn: 0.92, gm: 0.02 }, ['security']), NI('privacy2', 'Datenschutz-Exzellenz', 'Strengste Standards weltweit.', { conv: 1.05 }, ['privacy'])],
    [NI('sifi', 'Systemrelevanz', 'Zu wichtig zum Scheitern – Kunden bleiben.', { churn: 0.85, pmf: 0.02 }, ['security']), NI('cbdc', 'Digitales Zentralbankgeld', 'Erste Plattform für den digitalen Euro.', { net: 0.1, arpu: 1.05 }, ['scale'])]] }],
  deeptech: [{ k: 'fab', name: 'Fertigung', tiers: [
    [NI('pilot', 'Pilotlinie', 'Kleine Serie aus eigener Linie.', { capU: 1.1 }, ['scale']), NI('qa', 'Qualitätssicherung', 'Weniger Ausschuss, zufriedenere Kunden.', { gm: 0.02, churn: 0.95 }, ['cost'])],
    [NI('supply', 'Zweitlieferanten', 'Lieferkette ohne Engpass.', { capU: 1.08, churn: 0.95 }, ['security']), NI('lean', 'Lean Production', 'Weniger Fixkosten.', { opex: 0.95 }, ['cost'])],
    [NI('automation', 'Automatisierung', 'Roboter fertigen rund um die Uhr.', { capU: 1.2 }, ['scale']), NI('yield', 'Ausbeute-Optimierung', 'Mehr gute Chips je Wafer.', { gm: 0.04 }, ['cost'])],
    [NI('plant2', 'Zweitwerk', 'Ein zweiter Standort verdoppelt die Basis.', { capU: 1.3 }, ['scale', 'security']), NI('adv', 'Fortschrittlicher Prozess', 'Neueste Fertigungstechnik.', { gm: 0.05, arpu: 1.05 }, ['ai'])],
    [NI('foundry', 'Eigene Foundry', 'Völlig unabhängig: Kapazität und Marge.', { capU: 1.4, gm: 0.04 }, ['security']), NI('megafab', 'Gigafab-Verbund', 'Mehrere Werke als ein System.', { capU: 1.5, opex: 1.05 }, ['scale'])]] },
  { k: 'sales', name: 'Vertrieb', tiers: [
    [N('designwin', 'Design-Wins', 'Kunden bauen deinen Chip in ihre Produkte ein.', { conv: 1.1 }, ['ai']), NI('fae', 'Applikationsingenieure', 'Technische Beratung beim Kunden.', { conv: 1.05, churn: 0.95 }, ['cost'])],
    [NI('oem', 'OEM-Verträge', 'Große Gerätehersteller als Kunden.', { arpu: 1.1 }, ['scale']), N('devkit', 'Entwicklerkits', 'Ingenieure probieren selbst aus.', { cac: 0.9 }, ['ai'])],
    [NI('distri', 'Distributoren', 'Weltweite Händler verkaufen mit.', { cac: 0.88 }, ['scale']), NI('auto', 'Automotive-Zulassung', 'Autohersteller dürfen kaufen.', { arpu: 1.1, churn: 0.9 }, ['security'])],
    [NI('gov', 'Behördenkunden', 'Verteidigung und Infrastruktur: lange Verträge.', { churn: 0.85 }, ['security']), N('refdesign', 'Referenzdesigns', 'Fertige Baupläne beschleunigen Abschlüsse.', { conv: 1.12 }, ['scale'])],
    [NI('keyacc', 'Globale Key-Accounts', 'Die größten Tech-Konzerne als Stammkunden.', { arpu: 1.2, churn: 0.85 }, ['scale']), NI('sovchip', 'Souveräne Chips', 'Staaten sichern sich Lieferungen.', { arpu: 1.15, conv: 1.05 }, ['security'])]] }],
  cleantech: [{ k: 'proj', name: 'Projektgeschäft & Finanzierung', tiers: [
    [N('pilotproj', 'Leuchtturm-Projekt', 'Ein sichtbares Referenzprojekt.', { conv: 1.1 }, ['green']), NI('grants', 'Fördermittel-Team', 'Zuschüsse für jedes Projekt.', { opex: 0.97 }, ['green'])],
    [NI('projfin', 'Projektfinanzierung', 'Banken finanzieren die Anlagen.', { conv: 1.1 }, ['cost']), NI('epc', 'Eigenes Bauteam', 'Schneller und günstiger bauen.', { gm: 0.03 }, ['cost'])],
    [NI('gridteam', 'Netzanschluss-Team', 'Genehmigungen in Wochen statt Monaten.', { capU: 1.1, conv: 1.05 }, ['green']), N('ppa2', 'Strom-Abo für Firmen', 'Grünstrom im Abo.', { churn: 0.9, arpu: 1.05 }, ['green'])],
    [NI('bigproj', 'Großprojekte', 'Gigawatt-Anlagen für Industrie.', { arpu: 1.2, capU: 1.1 }, ['scale']), NI('intl', 'Internationale Projekte', 'Anlagen in Wachstumsmärkten.', { conv: 1.1 }, ['green'])],
    [NI('fund', 'Infrastrukturfonds', 'Eigener Fonds finanziert alle Projekte.', { conv: 1.15, gm: 0.03 }, ['cost']), NI('utility', 'Versorger-Partnerschaft', 'Stadtwerke als Dauerkunden.', { churn: 0.8 }, ['security'])]] },
  { k: 'grid', name: 'Netz & Betrieb', tiers: [
    [NI('remote', 'Fernwartung', 'Anlagen melden Probleme selbst.', { churn: 0.95, gm: 0.01 }, ['ai']), NI('spares', 'Ersatzteillager', 'Kaum Stillstand.', { churn: 0.95 }, ['security'])],
    [NI('forecast', 'Lastprognose', 'KI sagt Erzeugung und Verbrauch voraus.', { gm: 0.03 }, ['ai']), N('app', 'Kunden-App', 'Kunden sehen ihre Anlagen live.', { churn: 0.92 }, ['green'])],
    [N('gridserv', 'Netzdienstleistungen', 'Verdienen am Stabilisieren des Netzes.', { arpu: 1.12 }, ['green']), NI('o_m', 'Betriebsführung', 'Wartung als eigenes Geschäft.', { gm: 0.03, churn: 0.95 }, ['cost'])],
    [NI('storagenet', 'Speicherverbund', 'Tausende Speicher als ein System.', { net: 0.1, capU: 1.1 }, ['scale']), N('trading', 'Energiehandel', 'Strom zum besten Preis verkaufen.', { arpu: 1.15 }, ['cost'])],
    [NI('vpp2', 'Kontinentales Kraftwerk', 'Größtes virtuelles Kraftwerk Europas.', { net: 0.15, arpu: 1.1 }, ['green', 'scale']), NI('selfheal', 'Selbstheilendes Netz', 'Ausfälle werden automatisch umgangen.', { churn: 0.85 }, ['security'])]] }],
  biotech: [{ k: 'clin', name: 'Klinik & Zulassung', tiers: [
    [NI('sites2', 'Studienzentren-Netz', 'Mehr Kliniken rekrutieren Patienten.', { trial: 1.15 }, ['cost']), NI('cro', 'Studien-Dienstleister', 'Profis führen die Studien.', { trial: 1.1, opex: 1.02 }, ['cost'])],
    [NI('biomarker', 'Biomarker', 'Die richtigen Patienten werden gefunden.', { trial: 1.15, pmf: 0.01 }, ['ai']), NI('rwe', 'Real-World-Daten', 'Daten aus dem Alltag stützen die Zulassung.', { trial: 1.1 }, ['privacy'])],
    [NI('fasttrack', 'Fast-Track-Status', 'Beschleunigte Prüfung durch die Behörde.', { trial: 1.25 }, ['security']), NI('adaptive', 'Adaptive Studien', 'Studien passen sich unterwegs an.', { trial: 1.2 }, ['ai'])],
    [NI('decentral', 'Dezentrale Studien', 'Patienten nehmen von zu Hause teil.', { trial: 1.2 }, ['scale']), NI('pediatric', 'Kinder-Indikation', 'Zusätzliche Patentlaufzeit.', { pat: 3e7 }, ['privacy'])],
    [NI('globalappr', 'Globale Zulassung', 'Gleichzeitig in allen großen Märkten zugelassen.', { trial: 1.3, conv: 1.1 }, ['security']), NI('aisim', 'In-silico-Studien', 'Simulationen ersetzen Teile der Studien.', { trial: 1.35 }, ['ai'])]] },
  { k: 'comm', name: 'Kommerzialisierung', tiers: [
    [NI('access', 'Market Access', 'Preisverhandlungen mit Kassen vorbereiten.', { arpu: 1.05 }, ['cost']), N('kol', 'Meinungsführer', 'Top-Ärzte sprechen über den Wirkstoff.', { conv: 1.08 }, ['scale'])],
    [NI('reps', 'Außendienst', 'Referenten besuchen Praxen.', { conv: 1.1 }, ['cost']), N('patientapp', 'Patienten-App', 'Begleitet die Therapie, senkt Abbrüche.', { churn: 0.9 }, ['ai'])],
    [NI('reimb', 'Erstattung', 'Kassen zahlen die Therapie.', { conv: 1.15 }, ['cost']), NI('mfg', 'Eigene Produktion', 'Herstellungskosten sinken.', { gm: 0.04 }, ['security'])],
    [NI('pharmapart', 'Pharma-Partnerschaft', 'Ein Konzern vertreibt weltweit mit.', { conv: 1.15, net: 0.05 }, ['scale']), N('dtc', 'Direkt-zu-Patient', 'Digitale Verschreibung und Lieferung.', { conv: 1.1, arpu: 1.05 }, ['privacy'])],
    [NI('worldmkt', 'Weltmarkt', 'Verfügbar in 80 Ländern.', { conv: 1.2 }, ['scale']), NI('valuebased', 'Erfolgsabhängige Preise', 'Bezahlt wird nur, wenn es wirkt.', { arpu: 1.15, churn: 0.9 }, ['cost'])]] }]
};

/* ---------- Fokusbaum 2.0: vier Bereiche je Modell als echter Baum ----------
   spec: Leerzeichen-getrennt „key“, „key<eltern“ (+ für mehrere), „#gabel“ (Geschwister mit gleicher Gabel schließen sich aus).
   Eltern: „k“ (gleicher Bereich), „bereich:k“ (Querverbindung), „bereich@n“ (mindestens n fertige Knoten im Bereich). */
const NEWN = {
  saas: { p: [N('mobile', 'Mobile-Apps', 'Das Produkt auf jedem Handy.', { conv: 1.06, churn: 0.95 }, ['scale']), N('analytics', 'Kunden-Analytics', 'Kunden sehen, was die Software ihnen bringt.', { arpu: 1.08 }, ['ai'])],
    gtm: [NI('webinar', 'Webinar-Marketing', 'Wöchentliche Demos füllen den Trichter.', { cac: 0.95 }, ['cost']), N('pricing', 'Preisstaffeln', 'Starter, Pro, Enterprise – für jeden das Richtige.', { arpu: 1.06 }, ['cost'])],
    infra: [NI('sec', 'Security-Team', 'Eigene Sicherheitsexperten.', { churn: 0.96 }, ['security']), NI('devex', 'Developer Experience', 'Bessere Werkzeuge für das eigene Team: alle Projekte schneller.', { speed: 1.08 }, ['cost'])] },
  b2c: { p: [N('onboarding', 'Onboarding-Flow', 'Neue Nutzer sind in einer Minute startklar.', { conv: 1.06 }, ['scale']), N('wear', 'Wearable-App', 'Auf Uhr und Brille dabei.', { churn: 0.94 }, ['ai'])],
    growth: [NI('abtest', 'Growth-Experimente', 'Dutzende Tests pro Woche.', { conv: 1.05 }, ['cost']), N('push', 'Push-Kampagnen', 'Die richtige Nachricht im richtigen Moment.', { churn: 0.95 }, ['scale'])],
    plat: [NI('api2', 'Öffentliche API', 'Andere Apps docken an.', { net: 0.05 }, ['scale']), NI('fraud2', 'Betrugsschutz', 'Fake-Konten und Bots fliegen raus.', { gm: 0.02 }, ['security'])] },
  fintech: { p: [N('p2p', 'P2P-Überweisungen', 'Geld an Freunde in Sekunden.', { cac: 0.92, net: 0.05 }, ['scale']), N('budget', 'Budget-Assistent', 'Die App plant mit.', { churn: 0.94 }, ['ai'])],
    dist: [NI('brandfin', 'Vertrauensmarke', 'Seriöser Auftritt senkt die Werbekosten.', { cac: 0.94 }, ['security']), N('api3', 'Partner-Portal', 'Partner richten alles selbst ein.', { conv: 1.05 }, ['scale'])],
    risk: [NI('audit2', 'Interne Revision', 'Fehler fallen früh auf.', { opex: 0.98 }, ['security']), NI('regtech', 'RegTech-Automatisierung', 'Meldungen an die Aufsicht laufen automatisch: weniger Kosten, schnellere Projekte.', { opex: 0.96, speed: 1.05 }, ['ai'])] },
  deeptech: { p: [NI('sim', 'Chip-Simulation', 'Designs werden virtuell getestet: alle Projekte schneller.', { speed: 1.08 }, ['ai']), N('tapeout', 'Erster Tape-out', 'Der erste echte Chip verlässt die Fabrik.', { conv: 1.06 }, ['scale'])],
    fab: [NI('cleanroom', 'Reinraum-Upgrade', 'Sauberere Produktion, mehr Ausbeute.', { gm: 0.015, capU: 1.05 }, ['cost']), NI('mes', 'Fertigungs-IT', 'Jede Maschine im Blick.', { opex: 0.97 }, ['ai'])],
    sales: [NI('trade', 'Messen & Konferenzen', 'Sichtbar, wo die Ingenieure sind.', { cac: 0.95 }, ['scale']), NI('support', 'Kundensupport-Labor', 'Probleme werden beim Kunden gelöst.', { churn: 0.94 }, ['cost'])] },
  cleantech: { p: [N('inverter', 'Wechselrichter-Eigenbau', 'Kernkomponente aus eigener Hand.', { gm: 0.02 }, ['cost']), N('sensors', 'Smart-Sensorik', 'Anlagen melden jeden Wert.', { churn: 0.95 }, ['ai'])],
    proj: [NI('permits', 'Genehmigungs-Taskforce', 'Weniger Warten auf Behörden: Projekte schneller.', { speed: 1.05, conv: 1.03 }, ['green']), NI('esg', 'ESG-Reporting', 'Investoren und Kunden sehen die Wirkung.', { cac: 0.95 }, ['green'])],
    grid: [NI('scada', 'Leitwarte', 'Alle Anlagen rund um die Uhr überwacht.', { churn: 0.95 }, ['security']), N('meter', 'Smart-Meter-Rollout', 'Kunden sehen ihren Verbrauch live.', { arpu: 1.05 }, ['green'])] },
  biotech: { p: [NI('target', 'Target-Validierung', 'Der Angriffspunkt im Körper ist bewiesen.', { pat: 1e7 }, ['ai']), N('formul', 'Neue Darreichungsform', 'Tablette statt Spritze.', { conv: 1.05 }, ['cost'])],
    clin: [NI('ethics', 'Ethik-Vorabprüfung', 'Studien starten ohne Verzögerung.', { trial: 1.05 }, ['security']), NI('biobank', 'Biobank', 'Tausende Proben für bessere Studien.', { trial: 1.08 }, ['ai'])],
    comm: [NI('medaffairs', 'Medical Affairs', 'Wissenschaftlicher Austausch mit Ärzten.', { conv: 1.04 }, ['cost']), NI('hta', 'Nutzenbewertung', 'Belegter Zusatznutzen rechtfertigt den Preis.', { arpu: 1.05 }, ['cost'])] }
};
// Gemeinsamer Bereich „Organisation & Kapital“: mehr Fokus, mehr Slots, schnellere Projekte, früherer Börsengang
const ORG = [NI('pm', 'Projektmanagement-Büro', 'Klare Prioritäten und Roadmaps: Fokus-Maximum +2.', { fmax: 2 }, ['cost']), NI('rituals', 'OKR-Rituale', 'Wöchentliche Ziele, kurze Meetings: Fokus lädt sich schneller auf.', { freg: 0.25 }, ['scale']),
  NI('hire', 'Recruiting-Maschine', 'Talente in Wochen statt Monaten: alle Projekte 8 % schneller.', { speed: 1.08 }, ['scale']), NI('hub', 'Engineering-Hub', 'Ein zweites Entwicklungsteam: +1 Projekt-Slot.', { slot: 1 }, ['scale']),
  NI('esop2', 'Mitarbeiterbeteiligung', 'Das Team denkt wie Gründer: Fokus und Tempo.', { freg: 0.25, speed: 1.05 }, ['cost']), NI('academy', 'Tech-Akademie', 'Eigene Ausbildung: Wissen bleibt im Haus.', { speed: 1.1 }, ['ai']),
  NI('remote', 'Remote-first', 'Talente weltweit, kein Büro-Overhead: Fixkosten −5 %.', { opex: 0.95 }, ['cost']), NI('campus', 'Innovations-Campus', 'Alle an einem Ort: Projekte 8 % schneller.', { speed: 1.08 }, ['scale']),
  NI('ir', 'Investor Relations', 'Professionelle Investorenkommunikation: IPO-Schwelle −8 %.', { ipo: 0.08 }, ['scale']), NI('cos', 'Chief of Staff', 'Die rechte Hand der Gründer: Fokus-Maximum +2, schnellere Aufladung.', { fmax: 2, freg: 0.25 }, ['cost']),
  NI('hub2', 'Zweiter Engineering-Hub', 'Noch ein Team: +1 Projekt-Slot.', { slot: 1 }, ['scale']), NI('ipoready', 'IPO-Readiness', 'Prüfer, Reporting und Governance stehen: IPO-Schwelle −12 %.', { ipo: 0.12 }, ['security'])];
const ORG_SPEC = 'pm rituals hire ir hub<pm+p@2 esop2<rituals academy<hire remote<hire#cult campus<hire#cult cos<pm+esop2 hub2<hub+academy+p@4 ipoready<ir+p@3';
const SPEC = {
  saas: { p: 'viral api mobile<viral agent<viral onprem<api analytics<api copilot<agent templates<analytics+gtm:csm eco<mobile+copilot#v1 suite<templates+onprem#v1 aos<copilot+infra:dataplat#v2 openplat<eco#v2',
    gtm: 'trial sdr webinar<trial plg<trial+p:viral partner<sdr csm<sdr pricing<webinar enterprise<partner+infra:soc2 market<plg+partner vertical<csm+enterprise global<enterprise#g channel2<market#g',
    infra: 'monitor ci devex<ci multireg<monitor finops<ci sec<monitor soc2<sec+multireg perf<multireg dataplat<finops+p:analytics sovereign<soc2#c edgeinf<perf+multireg#c ownmodel<dataplat+p:agent' },
  b2c: { p: 'social sub onboarding<social aifeed<social+plat:recsys privacy<sub creator<onboarding premium2<sub+privacy market<creator#m super<aifeed+premium2#m companion<aifeed wear<companion worldapp<super+growth:localize',
    growth: 'referral aso abtest<aso creators<referral#k streaks<referral#k push<abtest community<creators+p:social brand<aso gamify<streaks+push localize<brand globallaunch<localize+plat:scale1 loyal<gamify',
    plat: 'scale1 trust recsys<scale1 cdn<scale1 dataprot<trust fraud2<trust payments<cdn+fraud2 aiops<cdn ads<recsys#a ownai<recsys+aiops#a api2<payments ecosys2<api2+p:creator' },
  fintech: { p: 'card bnpl p2p<card fraud<card+risk:kyc license<bnpl+risk:compl budget<p2p embedded<p2p+dist:merchants#e wealth<license#e robo<budget bizacc<license banking<license+budget#b rails<embedded#b',
    dist: 'partnerbank waitlist affiliate<waitlist merchants<partnerbank brandfin<waitlist smb<merchants api3<merchants embedded2<api3 corporate<smb+risk:licup crossborder<embedded2 intlic<crossborder+risk:stress bankpart<corporate',
    risk: 'kyc aml riskmodel<kyc compl<aml audit2<compl licup<compl+kyc insure<licup privacy2<riskmodel regtech<riskmodel+audit2 stress<insure+regtech sifi<stress#s cbdc<stress+dist:crossborder#s' },
  deeptech: { p: 'plat custom sim tapeout<sim edge<plat+tapeout secure<custom fab<edge+fab:pilot#f fabless<edge#f nextgen<edge+sim module<secure neuro<nextgen#n ecosys<module+sales:devkit#n',
    fab: 'pilot qa supply<pilot lean<qa cleanroom<pilot automation<supply+cleanroom mes<lean yield<mes+qa plant2<automation+sales:oem adv<yield+p:nextgen foundry<plant2#z megafab<plant2+adv#z',
    sales: 'designwin fae trade<designwin devkit<designwin+p:tapeout oem<fae support<fae distri<trade+devkit auto<oem+fab:qa refdesign<devkit gov<auto+support keyacc<oem+distri#k sovchip<gov#k' },
  cleantech: { p: 'storage h2 inverter<storage sensors<storage soft<sensors+grid:remote modular<inverter ppa<h2+proj:projfin#l vpp<soft#l solidst<modular turnkey<modular+proj:epc fusionready<vpp+grid:forecast greenh2<h2+proj:bigproj',
    proj: 'pilotproj grants projfin<grants permits<pilotproj epc<pilotproj esg<grants gridteam<permits ppa2<projfin bigproj<epc+gridteam intl<bigproj+esg fund<projfin+esg#u utility<ppa2+p:storage#u',
    grid: 'remote spares scada<remote forecast<remote+p:sensors app<spares meter<app o_m<spares gridserv<scada+forecast storagenet<gridserv+p:storage trading<forecast+meter#t vpp2<storagenet+trading selfheal<storagenet#t' },
  biotech: { p: 'small#s bio#s target aidesign<target orphan<target+clin:biomarker formul<small mrna<aidesign+bio mass<formul+comm:reps combo<aidesign lifecycle<orphan cure<mrna+clin:fasttrack#c platform2<mrna+combo#c',
    clin: 'sites2 cro biomarker<sites2+p:target rwe<cro ethics<sites2 biobank<biomarker fasttrack<ethics+biomarker adaptive<rwe+biobank decentral<sites2+rwe pediatric<fasttrack#k globalappr<fasttrack+adaptive aisim<adaptive+biobank#k',
    comm: 'access kol reps<kol hta<access medaffairs<kol patientapp<medaffairs reimb<hta+clin:rwe mfg<access pharmapart<reps+reimb#p dtc<patientapp+reimb#p worldmkt<pharmapart+clin:globalappr valuebased<reimb+hta' }
};
/* ---------- Fokusbaum 3.0: äußere Ringe je Phase (Tiefe 7–9) und Meisterprojekte ----------
   Je Bereich vier Projekte: zwei ab Scale-Up ($scale), eines ab Börsengang ($ipo, mit Querverbindung), eines ab Kategorie „Plattform“ ($cat3). */
const NEWN2 = {
  saas: { p: [N('aiagents', 'Agenten-Marktplatz', 'Kunden kaufen fertige KI-Agenten zu.', { arpu: 1.15, conv: 1.06 }, ['ai']), N('workos', 'Arbeitsplatz-OS', 'Alle Werkzeuge in einer Oberfläche.', { churn: 0.85 }, ['scale']),
      N('autopilot', 'Unternehmens-Autopilot', 'Ganze Prozesse laufen ohne Menschen.', { arpu: 1.25, conv: 1.08 }, ['ai']), N('worldcloud', 'Welt-Cloud', 'Die Plattform, auf der andere Software läuft.', { net: 0.15, arpu: 1.2, churn: 0.9 }, ['scale'])],
    gtm: [NI('abm', 'Account-Based Marketing', 'Die 1.000 größten Firmen gezielt angehen.', { conv: 1.1, arpu: 1.06 }, ['scale']), NI('cs2', 'Customer-Success-Akademie', 'Kunden werden zu Profis.', { churn: 0.88 }, ['cost']),
      NI('globalsi', 'Globale Systemhäuser', 'Die großen Berater verkaufen mit.', { cac: 0.85, conv: 1.08 }, ['scale']), NI('category', 'Kategorie-Führerschaft', 'Analysten nennen euch zuerst.', { cac: 0.82, arpu: 1.1 }, ['scale'])],
    infra: [NI('zerotrust', 'Zero-Trust-Plattform', 'Sicher ohne Grenzen.', { churn: 0.9, conv: 1.04 }, ['security']), NI('autoscale', 'Autoskalierung', 'Server wachsen mit der Last.', { gm: 0.03, speed: 1.05 }, ['cost']),
      NI('ownchip', 'Eigene KI-Chips', 'Rechenleistung zum Selbstkostenpreis.', { gm: 0.05 }, ['ai']), NI('planet', 'Planetare Infrastruktur', 'Rechenzentren auf allen Kontinenten.', { gm: 0.04, churn: 0.88 }, ['scale'])] },
  b2c: { p: [N('aicomp2', 'KI-Begleiter 2.0', 'Ein Begleiter, der dich wirklich kennt.', { churn: 0.86, arpu: 1.08 }, ['ai']), N('xr', 'XR-Welten', 'Die App als begehbarer Raum.', { conv: 1.1 }, ['scale']),
      N('lifeos', 'Life-OS', 'Ein Konto für alles im Alltag.', { arpu: 1.2, churn: 0.9 }, ['ai']), N('metaverse', 'Eigene Welt-Ökonomie', 'Nutzer verdienen in deiner App.', { net: 0.15, arpu: 1.15 }, ['scale'])],
    growth: [NI('superfans', 'Superfan-Programm', 'Die treuesten Nutzer werben am stärksten.', { cac: 0.88, churn: 0.94 }, ['scale']), NI('sportsponsor', 'Sport-Sponsoring', 'Das Logo im Finale.', { cac: 0.88 }, ['scale']),
      NI('celebrity', 'Promi-Partnerschaften', 'Stars nutzen die App öffentlich.', { conv: 1.12, cac: 0.92 }, ['scale']), NI('culture', 'Popkultur-Ikone', 'Die App ist ein Verb geworden.', { cac: 0.8, churn: 0.92 }, ['scale'])],
    plat: [NI('edge2', 'Edge-Auslieferung', 'Inhalte laden überall sofort.', { churn: 0.92, gm: 0.02 }, ['cost']), NI('safety2', 'KI-Moderation', 'Sauberer Feed ohne Heer von Moderatoren.', { gm: 0.03, churn: 0.95 }, ['ai']),
      NI('payrails', 'Eigene Zahlungsschiene', 'Keine App-Store-Gebühren mehr.', { gm: 0.05, arpu: 1.05 }, ['cost']), NI('devfund', 'Entwickler-Fonds', 'Milliarden für Apps in deiner App.', { net: 0.15, conv: 1.05 }, ['scale'])] },
  fintech: { p: [N('instcredit', 'Sofortkredit', 'Kredit in Sekunden direkt in der App.', { arpu: 1.15 }, ['cost']), N('treasury', 'Firmen-Treasury', 'Liquiditätsmanagement für Unternehmen.', { arpu: 1.12, churn: 0.92 }, ['security']),
      N('superfin', 'Finanz-Superapp', 'Konto, Depot, Versicherung, Kredit – alles.', { arpu: 1.25, churn: 0.88 }, ['scale']), N('globalrails', 'Globales Zahlungsnetz', 'Banken auf allen Kontinenten hängen an euch.', { net: 0.15, conv: 1.1 }, ['scale'])],
    dist: [NI('banks2', 'Sparkassen-Allianz', 'Regionale Banken vertreiben euch.', { conv: 1.1 }, ['security']), NI('emb3', 'Checkout-Integrationen', 'In jedem Onlineshop dabei.', { cac: 0.88, net: 0.05 }, ['scale']),
      NI('globallic', 'Weltbanklizenz', 'Zugelassen in 60 Ländern.', { conv: 1.12, arpu: 1.05 }, ['security']), NI('stdsetter', 'Standardsetzer', 'Eure Schnittstelle wird Branchenstandard.', { cac: 0.82, net: 0.1 }, ['scale'])],
    risk: [NI('aiaml', 'KI-Geldwäscheabwehr', 'Verdächtiges fällt in Echtzeit auf.', { opex: 0.95, gm: 0.02 }, ['ai']), NI('capbuffer', 'Kapitalpuffer', 'Aufsicht und Kunden schlafen ruhig.', { churn: 0.9 }, ['security']),
      NI('quantumsec', 'Quantensichere Kryptografie', 'Sicher auch gegen künftige Rechner.', { churn: 0.88, conv: 1.04 }, ['security']), NI('riskcloud', 'Risiko-Cloud', 'Andere Banken mieten euer Risikomodell.', { gm: 0.04, arpu: 1.08 }, ['ai'])] },
  deeptech: { p: [N('chiplet', 'Chiplet-Architektur', 'Bausteine flexibel kombinieren.', { gm: 0.03, conv: 1.06 }, ['cost']), N('photonic', 'Photonische Chips', 'Rechnen mit Licht.', { arpu: 1.15 }, ['ai']),
      N('quantum', 'Quantenbeschleuniger', 'Probleme, die sonst Jahre brauchen.', { arpu: 1.25 }, ['ai']), N('stdarch', 'Offene Standard-Architektur', 'Die Welt baut auf eurem Befehlssatz.', { net: 0.15, cac: 0.85 }, ['scale'])],
    fab: [NI('euv', 'EUV-Lithografie', 'Kleinste Strukturen der Welt.', { gm: 0.04 }, ['ai']), NI('recycling', 'Wafer-Recycling', 'Weniger Ausschuss, weniger Kosten.', { opex: 0.95, gm: 0.02 }, ['green']),
      NI('gigafab2', 'Mega-Campus', 'Fünf Werke an einem Standort.', { capU: 1.4 }, ['scale']), NI('lightsout', 'Menschenleere Fabrik', 'Die Linie läuft im Dunkeln.', { capU: 1.25, opex: 0.92 }, ['ai'])],
    sales: [NI('hyperscaler', 'Hyperscaler-Verträge', 'Die großen Clouds kaufen in Serie.', { arpu: 1.15 }, ['scale']), NI('custsil', 'Kunden-Silizium', 'Chips nach Maß für Großkunden.', { churn: 0.88, arpu: 1.05 }, ['cost']),
      NI('defense2', 'Verteidigungsallianz', 'Langfristige Staatsverträge.', { churn: 0.85, arpu: 1.08 }, ['security']), NI('allin', 'Weltweiter Standardlieferant', 'In jedem dritten Gerät steckt euer Chip.', { conv: 1.15, cac: 0.85 }, ['scale'])] },
  cleantech: { p: [N('sodium', 'Natrium-Akku', 'Speicher ohne seltene Rohstoffe.', { gm: 0.04 }, ['green']), N('aigrid', 'KI-Netzsteuerung', 'Jede Anlage optimiert sich selbst.', { churn: 0.9, arpu: 1.05 }, ['ai']),
      N('ldes', 'Langzeitspeicher', 'Strom für Wochen speichern.', { arpu: 1.2, capU: 1.1 }, ['green']), N('energyos', 'Energie-Betriebssystem', 'Ein Kontinent läuft auf eurer Software.', { net: 0.15, arpu: 1.15 }, ['scale'])],
    proj: [NI('greenbond', 'Grüne Anleihen', 'Günstiges Kapital für jedes Projekt.', { conv: 1.1, opex: 0.97 }, ['green']), NI('modularbuild', 'Serienbau', 'Anlagen vom Fließband.', { gm: 0.03, capU: 1.08 }, ['cost']),
      NI('sovfund', 'Staatsfonds-Partner', 'Milliarden für Großprojekte.', { conv: 1.15, arpu: 1.08 }, ['security']), NI('gwscale', 'Gigawatt-Pipeline', 'Jeden Monat ein Gigawatt ans Netz.', { capU: 1.3, conv: 1.08 }, ['scale'])],
    grid: [NI('flex', 'Flexibilitätsmarkt', 'Verbraucher verschieben Last gegen Geld.', { arpu: 1.08, net: 0.05 }, ['green']), NI('predmaint', 'Vorausschauende Wartung', 'Defekte, bevor sie passieren.', { churn: 0.9, opex: 0.97 }, ['ai']),
      NI('crossgrid', 'Grenzüberschreitendes Netz', 'Strom fließt über alle Grenzen.', { net: 0.1, arpu: 1.08 }, ['scale']), NI('gridbrain', 'Netz-Gehirn', 'Das Netz regelt sich selbst.', { churn: 0.85, gm: 0.03 }, ['ai'])] },
  biotech: { p: [N('genedit', 'Gen-Editierung', 'Ursachen statt Symptome behandeln.', { pat: 3e7, conv: 1.05 }, ['ai']), N('celltx', 'Zelltherapie', 'Körpereigene Zellen als Medikament.', { arpu: 1.15 }, ['privacy']),
      N('prevent', 'Präventions-Impfstoffe', 'Krankheiten gar nicht erst entstehen lassen.', { conv: 1.15, pat: 4e7 }, ['scale']), N('longevity', 'Langlebigkeits-Plattform', 'Gesund altern als Therapiefeld.', { arpu: 1.2, net: 0.1 }, ['ai'])],
    clin: [NI('synthctrl', 'Synthetische Kontrollgruppen', 'Weniger Placebo-Patienten nötig.', { trial: 1.2 }, ['ai']), NI('globalsites', 'Weltweites Studiennetz', 'Studien in 40 Ländern parallel.', { trial: 1.15 }, ['scale']),
      NI('rollsub', 'Rollierende Einreichung', 'Behörden prüfen schon während der Studie.', { trial: 1.25 }, ['security']), NI('digitaltwin', 'Digitale Zwillinge', 'Jeder Patient wird vorab simuliert.', { trial: 1.3, pmf: 0.01 }, ['ai'])],
    comm: [NI('omni', 'Omnichannel-Vertrieb', 'Ärzte erreicht man überall.', { conv: 1.1 }, ['cost']), NI('bioplant2', 'Biologika-Werk', 'Eigene Großproduktion.', { gm: 0.04 }, ['security']),
      NI('globalaccess', 'Globaler Zugang', 'Gestaffelte Preise öffnen neue Märkte.', { conv: 1.12, arpu: 1.05 }, ['scale']), NI('payer', 'Gesundheitsverträge', 'Kassen zahlen pro geheiltem Patienten.', { arpu: 1.15, churn: 0.9 }, ['cost'])] }
};
const ORG2 = [NI('shared', 'Shared-Service-Center', 'Verwaltung aus einer Hand: Fixkosten −4 %, Projekte schneller.', { opex: 0.96, speed: 1.04 }, ['cost']), NI('bizops', 'Business-Operations-Team', 'Analysten für jede Entscheidung: mehr Fokus.', { fmax: 2, freg: 0.25 }, ['scale']),
  NI('mna', 'M&A-Team', 'Zukäufe bringen Talente und Technik: alle Projekte 8 % schneller.', { speed: 1.08 }, ['scale']), NI('hq', 'Globales Hauptquartier', 'Ein Konzern, viele Teams: +1 Projekt-Slot.', { slot: 1 }, ['scale'])];
// Ring-Muster: a ab 6 fertigen Projekten im Bereich, b ab 8, c (nach a) mit Querverbindung, d (nach b + c) ganz außen
const ringSpec = (ln, o, [a, b, c, d]) => ` ${a.k}<${ln}@6+$scale ${b.k}<${ln}@8+$scale ${c.k}<${a.k}+${o}@8+$ipo ${d.k}<${b.k}+${c.k}+$cat3`;
export const RING = { $scale: { d: 7, name: 'Scale-Up' }, $ipo: { d: 8, name: 'Börsengang' }, $cat3: { d: 9, name: 'Kategorie „Plattform“' } };
// Meisterprojekte: je Bereich endlos wiederholbar, kleine Wirkung je Stufe (ab Stufe 25 nur noch halb)
const MASTER = { p: ['Produktvision', 'Jede Stufe: Abschlüsse +2 %.', { conv: 1.02 }], org: ['Organisationsexzellenz', 'Jede Stufe: alle Projekte 2 % schneller.', { speed: 1.02 }],
  gtm: ['Vertriebsmaschine', 'Jede Stufe: Kundengewinnung 2 % günstiger.', { cac: 0.98 }], infra: ['Betriebsexzellenz', 'Jede Stufe: Bruttomarge +0,5 Pkt.', { gm: 0.005 }],
  growth: ['Wachstumsmaschine', 'Jede Stufe: Kundengewinnung 2 % günstiger.', { cac: 0.98 }], plat: ['Plattform-Exzellenz', 'Jede Stufe: Bruttomarge +0,5 Pkt.', { gm: 0.005 }],
  dist: ['Partnernetz', 'Jede Stufe: Kundengewinnung 2 % günstiger.', { cac: 0.98 }], risk: ['Risikoexzellenz', 'Jede Stufe: Kündigungen −2 %.', { churn: 0.98 }],
  fab: ['Fertigungsexzellenz', 'Jede Stufe: Kapazität +3 %.', { capU: 1.03 }], sales: ['Key-Account-Exzellenz', 'Jede Stufe: Umsatz je Kunde +2 %.', { arpu: 1.02 }],
  proj: ['Projektmaschine', 'Jede Stufe: Abschlüsse +2 %.', { conv: 1.02 }], grid: ['Netzexzellenz', 'Jede Stufe: Kündigungen −2 %.', { churn: 0.98 }],
  clin: ['Studienexzellenz', 'Jede Stufe: Studien 3 % schneller.', { trial: 1.03 }], comm: ['Marktexzellenz', 'Jede Stufe: Umsatz je Kunde +2 %.', { arpu: 1.02 }] };
export const MASTER_REQ = 10, MASTER_SOFT = 25;
export const ORG_LANE = { k: 'org', name: 'Organisation & Kapital' };
// Aufbau: TREES[modell] = { lanes: [{ k, name, nodes }], by: { 'bereich:k': Knoten } }; Knoten = Vorlage + { ln, id, req: [...], x, d (Tiefe 1–6), ic (Kürzel) }
export const TREES = {};
for (const m in SPEC) {
  const lanes = [{ k: 'p', name: PROD_LANE[m], pool: PRODUCT_TREE[m].flat().concat(NEWN[m].p, NEWN2[m].p), spec: SPEC[m].p, ring: NEWN2[m].p }]
    .concat(LANES[m].map(l => ({ k: l.k, name: l.name, pool: l.tiers.flat().concat(NEWN[m][l.k], NEWN2[m][l.k]), spec: SPEC[m][l.k], ring: NEWN2[m][l.k] })), [{ k: 'org', name: ORG_LANE.name, pool: ORG.concat(ORG2), spec: ORG_SPEC, ring: ORG2 }]);
  const by = {}, out = [], ks = lanes.map(L => L.k), other = k => k === 'org' ? 'p' : ks[(ks.indexOf(k) + 1) % 3];
  for (const L of lanes) { const nodes = [];
    for (const tok of (L.spec + ringSpec(L.k, other(L.k), L.ring)).split(/\s+/)) { const mt = tok.match(/^(\w+)(?:<([\w:@+$]+))?(?:#(\w+))?$/); if (!mt) throw new Error('Baum-Spec: ' + tok);
      const base = L.pool.find(n => n.k === mt[1]); if (!base) throw new Error(`Baum: ${m}/${L.k}/${mt[1]} fehlt`);
      const req = (mt[2] ? mt[2].split('+') : []).map(r => /[:@$]/.test(r) ? r : `${L.k}:${r}`);
      const ws = base.name.replace(/[^A-Za-zÄÖÜäöü0-9 &-]/g, '').split(/[\s&-]+/).filter(Boolean), used = new Set(nodes.map(x => x.ic));
      let ic = ws.slice(0, 2).map(w => w[0].toUpperCase()).join(''); if (used.has(ic)) ic = ws[0][0].toUpperCase() + (ws[0][1] || '').toLowerCase() + (ws[1] ? ws[1][0].toUpperCase() : ''); for (let i = 2; used.has(ic); i++) ic = ws[0][0].toUpperCase() + i;
      const ring = Math.max(0, ...req.filter(r => r[0] === '$').map(r => RING[r].d));
      const n = Object.assign({}, base, { ln: L.k, id: `${L.k}:${base.k}`, req, x: mt[3] ? `${L.k}:${mt[3]}` : null, d: 1, ic, ring, max: base.fx.slot || base.fx.plat || base.fx.ipo ? 1 : 5 }); nodes.push(n); by[n.id] = n; }
    const [mn, md, mfx] = MASTER[L.k], M0 = { k: 'master', name: mn, desc: `Endlos-Forschung, sobald ${MASTER_REQ} Projekte im Bereich fertig sind. ${md}`, fx: mfx, tags: [], ship: false, ln: L.k, id: `${L.k}:master`, req: [`${L.k}@${MASTER_REQ}`], x: null, d: 10, ic: '∞', ring: 10, rep: 1, max: Infinity };
    nodes.push(M0); by[M0.id] = M0;
    out.push({ k: L.k, name: L.name, nodes }); }
  for (let it = 0; it < 12; it++) for (const L of out) for (const n of L.nodes) if (!n.rep) n.d = Math.max(n.ring, 1 + Math.max(0, ...n.req.filter(r => r.startsWith(L.k + ':')).map(r => by[r] ? by[r].d : 0)));
  for (const L of out) for (const n of L.nodes) if (!n.rep) n.d = Math.min(n.ring ? 9 : 6, n.d);
  TREES[m] = { lanes: out, by };
}

export const VENTURE_STAGES = [
  { k: 'garage', name: 'Garage & Bootstrapping', min: 0, liq: 0.60, ltv: 0, qd: 7, base: 900 },
  { k: 'traction', name: 'Traction & Disruption', min: 100000, liq: 0.75, ltv: 0, qd: 7, base: 30000 },
  { k: 'scale', name: 'Scale-Up & Hyperscaling', min: 10000000, liq: 0.85, ltv: 0.20, qd: 14, base: 600000 },
  { k: 'ipo', name: 'Börsenreif', min: 60000000, liq: 0.85, ltv: 0.20, qd: 29, base: 2500000 }
];
export const VENTURE_MIN = 2500, VENTURE_SHARES = 1e8, IPO_MIN_QUARTERS = 4;
// Führungskräfte: zwei Archetypen je Rolle; Kosten je Startup-Quartal (skaliert mit Phase) oder Anteile (ESOP)
export const EXECS = {
  cto: { name: 'CTO / Produkt', a: [{ k: 'vision', name: '10x-Visionär', desc: 'PMF wächst schneller, F&E wirkt stärker – aber teurer und chaotischer.', fx: { pmf: 1.5, quality: -0.01 }, pay: 1.3 }, { k: 'eff', name: 'Effizienz-Experte', desc: 'Hält die Produktqualität stabil, halbiert den Stress beim Hyperscaling.', fx: { quality: 0.03, stress: 0.5 }, pay: 1 }] },
  growth: { name: 'VP Growth / Vertrieb', a: [{ k: 'vision', name: 'Growth-Hacker', desc: 'Kundengewinnung 25 % günstiger, Kunden etwas weniger treu.', fx: { cac: 0.75, churn: 1.1 }, pay: 1.2 }, { k: 'eff', name: 'Key-Account-Profi', desc: 'Etwas günstiger und deutlich treuere Kunden.', fx: { cac: 0.9, churn: 0.85 }, pay: 1 }] },
  cfo: { name: 'CFO / Deal-Maker', a: [{ k: 'vision', name: 'Deal-Maker', desc: '15 % höhere Bewertungen in Finanzierungsrunden und bei Übernahmeangeboten.', fx: { val: 1.15 }, pay: 1.2 }, { k: 'eff', name: 'Kostencontroller', desc: 'Fixkosten 15 % niedriger, längere Cash Runway.', fx: { opex: 0.85 }, pay: 1 }] },
  coo: { name: 'COO / Operations', a: [{ k: 'vision', name: 'Scale-Architekt', desc: 'Neue Kapazität ist ein Quartal schneller fertig und 20 % größer.', fx: { capQ: -1, capU: 1.2 }, pay: 1.2 }, { k: 'eff', name: 'Lean-Manager', desc: 'Fixkosten 10 % niedriger, Bruttomarge +3 Punkte.', fx: { opex: 0.9, gm: 0.03 }, pay: 1 }] }
};
export const EXEC_PAY = [4000, 45000, 220000, 450000]; // Gehalt je Startup-Quartal nach Phase
export const EXEC_ESOP = 0.03;                       // alternativ: 3 % Anteile aus dem Gründeranteil
export const VC_ROUNDS = [
  { k: 'seed', name: 'Seed', arr: 40000, pmf: 0.45, dil: [0.12, 0.2] },
  { k: 'a', name: 'Series A', arr: 900000, pmf: 0.6, dil: [0.15, 0.22] },
  { k: 'b', name: 'Series B', arr: 7000000, pmf: 0.7, dil: [0.12, 0.2] },
  { k: 'c', name: 'Series C', arr: 25000000, pmf: 0.75, dil: [0.1, 0.16] }
];
export const VC_NAMES = ['Sequoja Capital', 'Andreesen Horowitzz', 'Index Venturs', 'Accell Partners', 'Lakestar Ventures', 'Earlybird Capital', 'Balderton Kapital', 'Point Nein', 'HV Kapital', 'Northzone Partners'];
// Kampagnen gegen einen Rivalen: Kosten als Anteil der Startup-Kasse (mindestens), Wirkung über 2 Quartale
export const CAMPAIGNS = {
  price: { name: 'Preisbrecher-Offensive', desc: 'Kampfpreise und Wechselprämien: 40 % mehr Neukunden, ARPU −12 % für zwei Quartale. Der Rivale verliert Kunden – und schlägt oft mit einem Preiskampf zurück.', cost: 0.15 },
  poach: { name: 'Talent-Abwerbung', desc: 'Du wirbst Schlüsselleute ab: PMF +6 Punkte, der Rivale verliert an Innovationskraft.', cost: 0.12 },
  patent: { name: 'Patent-Offensive', desc: 'Du sicherst Technologie ab und klagst: Churn −20 % für zwei Quartale, beim Rivalen kostet das Gewinn. Stärker bei DeepTech und Biotech.', cost: 0.12 },
  pr: { name: 'PR- & Narrativ-Kampagne', desc: 'Medien, Konferenzen, Influencer: Kundengewinnung 25 % günstiger für zwei Quartale, Bewertung +10 % bis zur nächsten Runde.', cost: 0.1 }
};
