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
  <strong>English</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#core-architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#installation--usage">02 Installation</a> &nbsp;&nbsp;
  <a href="#features--ui">03 Features</a> &nbsp;&nbsp;
  <a href="#ecosystem-integration">04 Ecosystem</a> &nbsp;&nbsp;
  <a href="#repository-structure">05 Structure</a>
</p>
</div>

A **post-reply follow-up suggestion plugin** for **DeepSeek Harness (DSH)**. After every completed assistant reply, `dsh-followups` renders **3 contextual follow-up prompts stacked vertically** directly below the native message action bar—click any item to fill the composer draft **without auto-sending**, edit freely or `Shift`-click to append, and send on your own terms. Works out of the box with fixed defaults: zero Settings page, zero slash commands, zero local template fallback, and zero custom session events.

<p align="center">
  <img alt="dsh-followups UI preview" src="../../docs/preview.svg" width="100%" />
</p>

> **Design Boundaries & Attribution**: Built for zero configuration overhead and minimal intrusion—fixed sensible defaults (latest reply only, active session model generating 3 prompts, 12s timeout, click replaces draft, `Shift`-click appends), no Settings page, sidebar panel, or slash commands, no canned fallback padding, and a bounded local LRU disk cache (up to 200 turns) that uninstalls cleanly. See [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) and [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Core Architecture

| Layer | Key Modules | Responsibility |
| --- | --- | --- |
| **Prompt & Strict Parser** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Builds a compact context prompt asking the active model for 3 unique JSON follow-ups in the conversation's language; validates output strictly with zero template fallback |
| **Host Prewarm & Cache** | `src/host/service.ts` + `cache.ts` + `session.ts` | Prewarms asynchronously on `turn/end` using the active session model (or default model), strips reasoning blocks, deduplicates in-flight calls, and persists a 200-turn LRU cache at `~/.dsh/dsh-followups/cache.json` |
| **Typert RPC Gateway** | `src/host/rpc.ts` + `src/client/rpc.ts` | Exposes only `dshFollowups/getForTurn`, `dshFollowups/regenerate`, and `call` with owner interaction checks |
| **Vertical Suggestion Bar** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Mounts in `conversation.chat.turnTail` (`order: 20`) right below the action row, inserts drafts via native `inputActions.setDraft` / `persistDraft`, and focuses the caret at the end without submitting |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation & Usage

### Requirements

| Dependency | Requirement | Notes |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatible with CLI, Web, and Desktop clients |
| Node.js | `>= 24.0.0` | Native ESM runtime and build toolchain |
| Zero extra runtime deps | — | Self-contained offline `.tgz` reusing your active session model |

### Install the Plugin

Download `dsh-followups-0.1.5.tgz` from [Releases](https://github.com/DDNdles/dsh-followups/releases), or build from source:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Option 1: CLI / Web profile**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.5.tgz
node scripts/verify-profile.mjs --profile web
```

**Option 2: Desktop client**

Install the `.tgz` from **Settings → Plugins → Install from file**, or run the bundled CLI while Desktop is closed and restart:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.5.tgz"
node scripts/verify-profile.mjs --profile desktop
```

After restarting, it works immediately with zero setup:
- Wait for any completed assistant reply to see 3 vertical follow-up suggestions directly beneath the message action bar.
- Click a suggestion to replace the composer draft (`Shift`-click to append) without auto-sending; click `↻` to regenerate avoiding prior suggestions, or `×` to dismiss the current turn.

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Features & UI

| Surface / Capability | Location | Details |
| --- | --- | --- |
| **Vertical Follow-Up Bar** | Below message action row | Mounts in `conversation.chat.turnTail` (`order: 20`) with 3 full-width vertical rows plus one-click regenerate (`↻`) and dismiss (`×`) |
| **Click to Draft, Never Auto-Send** | Conversation composer | Writes via native `inputActions.setDraft` & `persistDraft` and moves focus to the end; `Shift`-click appends |
| **Active-Model Direct Generation** | Host async prewarm | Reuses the active conversation model in the conversation's own language; no local fallback templates or padding—failures surface cleanly with retry |
| **8 UI Locales** | Follows DSH UI language | Ships UI strings and plugin metadata for `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, and `ru` |
| **Zero-Intrusion Cache** | `~/.dsh/dsh-followups/cache.json` | Writes zero custom session events; bounded 200-turn LRU disk cache makes revisiting conversations instant |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecosystem Integration

`dsh-followups` coexists seamlessly with native DSH message actions and community plugins such as [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage), and [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail):

- **Conflict-free turn-tail ordering**: Native copy, thumbs up/down, share, token usage, timestamp, and tool cards remain untouched.
- **Clean session logs**: Triggers only on completed `turn/end` events and never appends custom session event types, keeping export/import and sync clean.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository Structure

```text
dsh-followups/
├── src/
│   ├── core/                     # Compact prompt builder & strict JSON parser (types / prompt / parser)
│   ├── host/                     # Cordis entry, turn/end async prewarm, 200-turn LRU cache & Typert RPC
│   └── client/                   # Vertical suggestion bar, native draft insertion & 8-locale loader
├── locale/                       # 8 DSH UI locale dictionaries & plugin metadata (zh / en / ja / de / es / fr / pt / ru)
├── docs/                         # DSH Plugins Manager detail docs & vector previews (DETAIL*.md / preview*.svg)
├── scripts/                      # build / verify / verify-profile
└── tests/                        # 3 test suites (core parser + host service & real Typert gateway + client vertical UI)
```

<details>
<summary>Inspect dshFollowups Typert RPC endpoints</summary>

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | Fetch 3 suggestions for a completed turn (cached or shared with in-flight prewarm) |
| `dshFollowups/regenerate` | Owner | Bypass cache and regenerate at higher temperature while avoiding prior suggestions |
| `dshFollowups/call` | Owner | Unified RPC dispatcher used by the client gateway |

</details>
