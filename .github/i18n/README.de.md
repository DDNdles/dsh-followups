<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/hero-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="../assets/hero-en.svg" />
  <img alt="dsh-followups" src="../assets/hero-en.svg" width="100%" />
</picture>
<p>
  <a href="../../LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../package.json"><img alt="Node ≥24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="../../package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="../../package.json"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="../../docs/DETAIL.md"><img alt="Suggestions ≥3" src="https://img.shields.io/badge/suggestions-%E2%89%A53-3A7BE0?style=flat-square&labelColor=24292F" /></a>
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
  <a href="#installation--nutzung">02 Installation &amp; Nutzung</a> &nbsp;&nbsp;
  <a href="#funktionen--oberfläche">03 Funktionen &amp; Oberfläche</a> &nbsp;&nbsp;
  <a href="#ökosystem">04 Ökosystem</a> &nbsp;&nbsp;
  <a href="#repository-struktur">05 Repository-Struktur</a>
</p>
</div>

**dsh-followups** zeigt unter abgeschlossenen Antworten in DeepSeek Harness 3–5 passende Anschlussfragen an. Die Vorschläge stehen direkt unter den nativen Antwortaktionen. Ein Klick übernimmt den Text in den Entwurf. Mit gedrückter Umschalttaste hängst du ihn an.

<p align="center">
  <img alt="Anschlussfragen, Entwurf und native Einstellungen" src="../../docs/preview.svg" width="100%" />
</p>

> **Funktionsumfang**. Vorschläge erscheinen bei abgeschlossenen Gesprächsrunden mit Assistentenantwort. Der Plugin-Cache liegt separat auf der Festplatte. Das Plugin schreibt keine eigenen Sitzungsereignisse. Die Vorschau hat einen eigenen Entwurf.

[Plugin-Details ansehen](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architektur

| Ebene | Kernkomponenten | Aufgabe |
| --- | --- | --- |
| **Erzeugung** | `src/core/` | Erstellt Prompts aus dem Kontext, verarbeitet Modellausgaben, entfernt Duplikate und ergänzt Vorschläge lokal. |
| **Host und Cache** | `src/host/` | Erstellt Vorschläge im Hintergrund, fängt Modell-Timeouts ab und speichert bis zu 200 Gesprächsrunden nach letzter Verwendung. |
| **Client und Einstellungen** | `src/client/` | Zeigt Vorschläge im nativen Bereich am Ende der Antwort und verbindet sie mit dem Eingabefeld und den Einstellungen. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation & Nutzung

### Voraussetzungen

| Abhängigkeit | Version | Hinweise |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Profile für Web, Desktop und CLI |
| Node.js | `>= 24.0.0` | ESM-Laufzeit und Build-Werkzeuge |

### Plugin installieren

Erstelle das Archiv aus dem Quellcode und verwende es im Web- oder Desktop-Profil.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Variante 1 · CLI / Web-Profil**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Variante 2 · Desktop**

Wähle die `.tgz` unter **Einstellungen → Plugins → Aus Datei installieren**. Alternativ kannst du Desktop schließen, das integrierte CLI verwenden und die App neu starten.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Funktionen & Oberfläche

| Funktion | Ort | Details |
| --- | --- | --- |
| Anschlussfragen | Unter den Antwortaktionen (p1) | Zeigt standardmäßig Vorschläge zur letzten abgeschlossenen Antwort. Du kannst sie auch für alle Antworten anzeigen, neu erstellen oder ausblenden. |
| Entwurf ausfüllen | Eingabefeld des Chats | Ersetzt oder ergänzt den Entwurf gemäß Einstellung. Mit Umschalt-Klick hängst du den Text an. Du sendest den Entwurf selbst. |
| Modell und lokale Regeln | Einstellungen → Anschlussfragen | Verwendet standardmäßig das Sitzungsmodell. Lokale Regeln fangen Fehler und Zeitüberschreitungen ab und ergänzen fehlende Fragen in acht Sprachen. |
| Vorschau | Einstellungen → Anschlussfragen | Gib eine Beispielantwort ein und erstelle Vorschläge. Ein Klick übernimmt den Text in den eigenen Vorschauentwurf. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ökosystem

- **Modellauswahl**. Der lokale Modus arbeitet ohne Modellaufruf. Im Modellmodus kannst du das Sitzungsmodell oder einen eigenen Anbieter und ein eigenes Modell verwenden.
- **Native Oberfläche**. Die Leiste nutzt den nativen DSH-Slot. In den Einstellungen kommen offizielle UI-Komponenten zum Einsatz. Kopieren, Bewerten, Teilen und Nutzungsanzeige bleiben verfügbar.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository-Struktur

```text
dsh-followups/
├── src/
│   ├── core/  # Prompts, Parser und lokale Regeln
│   ├── host/  # Cordis-Host, Modell, Cache, Befehle und RPC
│   └── client/  # Vorschlagsleiste, Eingabefeld und Einstellungen
├── locale/  # Acht UI-Sprachen
├── docs/  # Plugin-Details und Schaubilder
├── scripts/  # Build und Verifikation
└── tests/  # Kern-, Host- und Client-Tests
```

<details>
<summary>Befehle und RPC-Referenz</summary>

| Befehl / Endpunkt | Aufgabe |
| --- | --- |
| `/followups status` | Zeigt Einstellungen und Cache-Status an. |
| `/followups refresh` | Erstellt neue Vorschläge zur letzten abgeschlossenen Antwort. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Schaltet Vorschläge ein oder aus oder wählt den Erstellungsmodus. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Legt Anzahl und Anzeigebereich fest. |
| `/followups clear` | Leert den Vorschlags-Cache. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Liest oder aktualisiert Einstellungen. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Liest oder erzeugt Vorschläge zu einer Gesprächsrunde. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Erstellt eine Vorschau, leert den Cache oder liest den Laufzeitstatus. |
| `dshFollowups/call` | Ruft einen Endpunkt über das RPC-Gateway auf. |

</details>
