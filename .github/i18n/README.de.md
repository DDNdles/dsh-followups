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
  <a href="../../src/core/parser.ts"><img alt="Follow-ups 3 vertical" src="https://img.shields.io/badge/followups-3_vertical-3A7BE0?style=flat-square&labelColor=24292F" /></a>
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
  <a href="#funktionen--oberfläche">03 Funktionen</a> &nbsp;&nbsp;
  <a href="#ökosystem">04 Ökosystem</a> &nbsp;&nbsp;
  <a href="#repository-struktur">05 Struktur</a>
</p>
</div>

Ein **Anschlussfragen-Plugin** für **DeepSeek Harness (DSH)**. Nach jeder abgeschlossenen Antwort zeigt `dsh-followups` **3 vom aktiven Sitzungsmodell generierte Vorschläge vertikal** direkt unter der Nachrichten-Aktionsleiste an. Ein Klick übernimmt den Vorschlag in den Eingabeentwurf **ohne automatisches Senden** (`Umschalt`-Klick hängt an). Sofort einsatzbereit mit festen Standardwerten: ohne Einstellungsseite, ohne Slash-Befehle, ohne lokalen Vorlagen-Fallback und ohne benutzerdefinierte Sitzungsereignisse.

<p align="center">
  <img alt="dsh-followups Vorschau" src="../../docs/preview.svg" width="100%" />
</p>

> **Designgrenzen & Hinweise**: Feste Standardkonfiguration (nur letzte Antwort, 3 Modellvorschläge, 12s Timeout, Klick ersetzt Entwurf), keine Einstellungsseite, keine Slash-Befehle, kein Fallback auf statische Vorlagen, maximal 200 Runden im lokalen LRU-Cache. Details siehe [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) und [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architektur

| Schicht | Module | Aufgabe |
| --- | --- | --- |
| **Prompt & strikter Parser** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Fordert 3 eindeutige JSON-Vorschläge in der Gesprächssprache an und prüft sie strikt ohne Vorlagen-Fallback |
| **Host-Vorwärmung & Cache** | `src/host/service.ts` + `cache.ts` + `session.ts` | Startet asynchron bei `turn/end` mit dem aktiven Sitzungsmodell und speichert bis zu 200 Runden lokal (`~/.dsh/dsh-followups/cache.json`) |
| **Typert-RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Stellt nur `dshFollowups/getForTurn`, `regenerate` und `call` mit Owner-Prüfung bereit |
| **Vertikale Vorschlagsleiste** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Mountet in `conversation.chat.turnTail` (`order: 20`) und schreibt über `inputActions.setDraft` / `persistDraft` ohne Senden |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation & Nutzung

Lade `dsh-followups-0.1.6.tgz` aus [Releases](https://github.com/DDNdles/dsh-followups/releases) herunter oder baue das Paket aus den Quellen:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.6.tgz
node scripts/verify-profile.mjs --profile web
```

Desktop-Client:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.6.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Funktionen & Oberfläche

- **Vertikale Liste unter der Aktionsleiste**: 3 rahmenlose Zeilen in dezentem Grau direkt unter der Aktionsleiste.
- **Klick in den Entwurf ohne Senden**: Fokus ans Ende des Eingabefelds; `Umschalt`-Klick hängt an.
- **Direkte Modellgenerierung**: Kein Fallback auf generische Vorlagen; bei Fehlern klare Rückmeldung mit Wiederholen.
- **8 UI-Sprachen**: `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, `ru`.

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ökosystem

Kompatibel mit [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) und [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail); schreibt keine benutzerdefinierten Sitzungsereignisse.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository-Struktur

```text
dsh-followups/
├── src/core/       # Prompt-Builder & strikter JSON-Parser (types / prompt / parser)
├── src/host/       # Cordis-Einstieg, turn/end-Vorwärmung, 200-Runden-LRU-Cache & Typert-RPC
├── src/client/     # Vertikale Vorschlagsleiste, Entwurfseinfügung & 8-Sprachen-Loader
├── locale/         # 8 Sprachdateien & Plugin-Metadaten
├── docs/           # Detailseiten & Vorschau-SVGs
├── scripts/        # build / verify / verify-profile
└── tests/          # 3 Testsuiten (Core + Host/Typert + Client-UI)
```

<details>
<summary>dshFollowups Typert-RPC-Endpunkte anzeigen</summary>

| Endpunkt | Zugriff | Zweck |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | 3 Vorschläge für eine abgeschlossene Runde abrufen |
| `dshFollowups/regenerate` | Owner | Cache umgehen und neue Vorschläge generieren |
| `dshFollowups/call` | Owner | Einheitlicher RPC-Dispatcher |

</details>
