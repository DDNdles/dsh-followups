<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/hero-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="../assets/hero-en.svg" />
  <img alt="dsh-followups" src="../assets/hero-en.svg" width="100%" />
</picture>
<p>
  <a href="../../LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../package.json"><img alt="Node >=24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="../../package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../src/host/service.ts"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="../../src/core/suggestions.ts"><img alt="Follow-ups >=3" src="https://img.shields.io/badge/followups-%E2%89%A53_vertical-3A7BE0?style=flat-square&labelColor=24292F" /></a>
</p>
<p>
  <img alt="DeepSeek Harness" src="../assets/logo-dsh.png" width="22" height="22" align="absmiddle" />
  &nbsp;<strong>DeepSeek Harness</strong>
</p>
<p>
  <a href="../../README.md">简体中文</a> ·
  <a href="README.en.md">English</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>Deutsch</strong> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architektur">01 Architektur</a> &nbsp;&nbsp;
  <a href="#installation--nutzung">02 Installation</a> &nbsp;&nbsp;
  <a href="#funktionen--oberfläche">03 Funktionen &amp; UI</a> &nbsp;&nbsp;
  <a href="#ökosystem-integration">04 Integration</a> &nbsp;&nbsp;
  <a href="#repository-struktur">05 Repository</a>
</p>
</div>

**Kontextbezogene Anschlussfragen als vertikale Liste unter abgeschlossenen Antworten für DeepSeek Harness (DSH).** Nach jeder abgeschlossenen Assistentenantwort zeigt `dsh-followups` direkt unter der nativen Aktionsleiste 3–5 Vorschläge untereinander an. Ein Klick übernimmt den Text direkt in den Eingabeentwurf, **ohne automatisch zu senden** (`Shift`-Klick hängt an). Mit Modellgenerierung, lokalem 8-Sprachen-Fallback und nativer Integration unter **Einstellungen → Anschlussfragen** – ohne Slash-Befehle und ohne eigene Sitzungsereignisse.

<p align="center">
  <img alt="Vorschau von Anschlussfragen" src="../../docs/preview.svg" width="100%" />
</p>

> **Designgrenzen & Hinweise**: Keine eigenen Sitzungsereignisse, keine zusätzlichen Seitenleisten-Tabs und keine Slash-Befehle – alle Optionen liegen unter **Einstellungen → Anschlussfragen** mit offiziellen `@deepseek-ai/dsh-client-ui-primitives`. Ergebnisse werden lokal in einem begrenzten LRU-Cache (bis zu 200 Antworten) gespeichert. Details in [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) und [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architektur

| Ebene | Kernkomponenten | Aufgabe |
| --- | --- | --- |
| **Generierungs- & Parser-Engine** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Erkennt 8 Sprachen, erstellt kompakte Prompts, bereinigt und dedupliziert Modellantworten und ergänzt lokal auf 3–5 eindeutige Vorschläge |
| **Host-Vorbereitung & Cache** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Generiert asynchron nach `turn/end`, dedupliziert parallele Anfragen und speichert bis zu 200 Antworten als LRU-Cache unter `~/.dsh/dsh-followups/cache.json` |
| **Typert-RPC-Gateway** | `src/host/rpc.ts` + `src/client/rpc.ts` | Stellt `dshFollowups`-Endpunkte mit Owner-Berechtigungsprüfung für Schreiboperationen bereit |
| **Vertikale Liste & Einstellungen** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | Rendert über `conversation.chat.turnTail` (`order: 20`) vertikal unter den Nachrichtenaktionen und füllt den Entwurf via `inputActions.setDraft` / `persistDraft` ohne automatisches Senden |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation & Nutzung

### Voraussetzungen

| Abhängigkeit | Anforderung | Hinweise |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Kompatibel mit CLI, Web und Desktop |
| Node.js | `>= 24.0.0` | Natives ESM und Build-Toolchain |
| Keine Laufzeitabhängigkeiten | — | Eigenständiges `.tgz`-Paket mit automatischem lokalen Fallback |

### Installation

Lade `dsh-followups-0.1.3.tgz` aus [Releases](https://github.com/DDNdles/dsh-followups/releases) herunter oder baue aus dem Quellcode:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Option 1: CLI / Web-Profil**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Option 2: Desktop-Client**

Wähle die `.tgz`-Datei unter **Einstellungen → Plugins → Aus Datei installieren** oder installiere sie bei geschlossenem Desktop-Client über die integrierte CLI:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Funktionen & Oberfläche

| Funktion / Oberfläche | Position | Details |
| --- | --- | --- |
| **Vertikale Vorschlagsliste** | Direkt unter Nachrichtenaktionen | Über `conversation.chat.turnTail` (`order: 20`) vertikal gestapelt, inkl. Neu erstellen (`↻`) und Ausblenden (`×`) |
| **Klick in den Entwurf** | Eingabefeld | Schreibt über `inputActions.setDraft` / `persistDraft` ohne Senden und setzt den Cursor ans Ende; `Shift`-Klick hängt an |
| **Modell + lokaler Fallback** | Hintergrund-Engine | Nutzt das aktive oder konfigurierte Modell und ergänzt bei Timeout/Fehler lokal in 8 Sprachen auf mindestens 3 Vorschläge |
| **Native Einstellungen & Vorschau** | Einstellungen → Anschlussfragen | Modus, Anzahl (3–5), Anzeigeumfang, Klickverhalten, Sprache, eigenes Modell, Cache-Steuerung und Vorschau-Sandbox |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ökosystem-Integration

Harmoniert nahtlos mit [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) und [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail):

- **Konfliktfreie Platzierung**: Native Kopier-, Bewertungs-, Teilen- und Nutzungsaktionen bleiben vollständig unverändert.
- **Standardkonforme Sitzungsprotokolle**: Keine benutzerdefinierten Ereignistypen – volle Kompatibilität mit Export, Import und Komprimierung.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository-Struktur

```text
dsh-followups/
├── src/
│   ├── core/                     # Spracherkennung, Prompt-Bau, Parser/Deduplizierung, lokale Heuristik
│   ├── host/                     # Cordis-Host, turn/end-Vorbereitung, 200-Runden-LRU-Cache, Typert-RPC
│   └── client/                   # Vertikale Vorschlagsleiste, Entwurfsübernahme, native Einstellungen
├── locale/                       # 8 UI-Sprachdateien inkl. Plugin-Metadaten
├── docs/                         # Plugin-Detailseiten und Vorschau-SVGs
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Core-, Host-RPC- und Client-UI-Testsuiten
```

<details>
<summary>dshFollowups Typert-RPC-Endpunkte anzeigen</summary>

| Endpunkt | Zugriff | Zweck |
| --- | --- | --- |
| `dshFollowups/settings` | Lesen | Aktuelle Einstellungen abrufen |
| `dshFollowups/updateSettings` | Owner | Einstellungen speichern und Cache bei Bedarf zurücksetzen |
| `dshFollowups/getForTurn` | Lesen | 3–5 Vorschläge für eine abgeschlossene Antwort laden |
| `dshFollowups/regenerate` | Owner | Vorschläge ohne Cache neu generieren |
| `dshFollowups/preview` | Lesen | Vorschau für eine Beispielantwort ohne Cache-Schreibvorgang erzeugen |
| `dshFollowups/clearCache` | Owner | Gespeicherten Vorschlag-Cache vollständig leeren |
| `dshFollowups/status` | Lesen | Aktivstatus, Einstellungen, Cache-Stand und laufende Aufgaben abrufen |
| `dshFollowups/call` | Zielabhängig | Einheitlicher RPC-Gateway-Dispatcher |

</details>
