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
  <strong>English</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#install--usage">02 Install &amp; Usage</a> &nbsp;&nbsp;
  <a href="#capabilities--ui">03 Capabilities &amp; UI</a> &nbsp;&nbsp;
  <a href="#ecosystem-integration">04 Integration</a> &nbsp;&nbsp;
  <a href="#repository-layout">05 Repository</a>
</p>
</div>

**Contextual follow-up suggestions rendered vertically below completed replies for DeepSeek Harness (DSH).** After every completed assistant turn, `dsh-followups` displays 3–5 contextual next prompts stacked vertically right beneath the native message action bar—clicking any prompt inserts it directly into the composer draft **without auto-sending**, so you can edit or `Shift`-click to append before submitting. Powered by model-first generation with 8-language local fallback and integrated natively into **Settings → Follow-up Suggestions** with zero slash commands and zero custom session events.

<p align="center">
  <img alt="Follow-up Suggestions UI preview" src="../../docs/preview.svg" width="100%" />
</p>

> **Design scope & attribution**: Zero custom session event types, zero extra sidebar pages, and zero slash commands—all controls live inside DSH's native **Settings → Follow-up Suggestions** built with official `@deepseek-ai/dsh-client-ui-primitives`. Suggestions are stored in a bounded 200-turn local LRU disk cache, and unloading releases every slot and listener cleanly. See [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) and [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Layer | Core Components | Responsibility |
| --- | --- | --- |
| **Suggestion & Parser Engine** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Detects 8 conversation languages, builds compact context prompts, parses/sanitizes/deduplicates model output, and falls back or pads locally to guarantee 3–5 unique suggestions |
| **Host Prewarm & Disk Cache** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Prewarms asynchronously on `turn/end`, deduplicates in-flight requests per turn, strips private reasoning blocks, and persists up to 200 LRU turns under `~/.dsh/dsh-followups/cache.json` with zero custom session events |
| **Typert RPC Gateway** | `src/host/rpc.ts` + `src/client/rpc.ts` | Exposes the `dshFollowups` RPC namespace (`settings`, `updateSettings`, `getForTurn`, `regenerate`, `preview`, `clearCache`, `status`, `call`) with owner authorization checks on write operations |
| **Vertical Bar & Native Settings** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | Mounts in `conversation.chat.turnTail` (`order: 20`) as a vertical list right below the native action row, inserts drafts via `inputActions.setDraft` / `persistDraft` without submitting, and renders Settings using official UI primitives |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Install & Usage

### Requirements

| Dependency | Requirement | Notes |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatible with CLI, Web, and Desktop clients |
| Node.js | `>= 24.0.0` | Native ESM runtime and build toolchain |
| Zero extra runtime dependencies | — | Self-contained offline `.tgz` package with automatic local fallback when offline |

### Installation

Download `dsh-followups-0.1.3.tgz` from [Releases](https://github.com/DDNdles/dsh-followups/releases) or build from source:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Option 1: CLI / Web profile**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Option 2: Desktop client**

Choose the `.tgz` in **Settings → Plugins → Install from file**, or install via the bundled CLI after closing Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

Active immediately after restarting DSH:
1. Once the assistant finishes a reply, 3–5 contextual follow-up suggestions appear stacked vertically right below the message action bar—click any item to insert it into the composer draft (`Shift`-click to append) and send when ready.
2. Open **Settings → Follow-up Suggestions** to configure generation mode (`Model` / `Local` / `Off`), suggestion count (`3–5`), display scope (`Latest reply` / `All replies`), click behavior, language, custom model overrides, cache controls, and the live preview sandbox.

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Capabilities & UI

| Capability / Surface | Location | Details |
| --- | --- | --- |
| **Vertical Follow-up List** | Directly below message actions | Mounted via `conversation.chat.turnTail` (`order: 20`); each suggestion renders on its own full-width row with one-click regenerate (`↻`) and dismiss (`×`) buttons |
| **Click-to-Draft (No Auto-Send)** | Conversation composer | Writes directly through DSH's `inputActions.setDraft` and `persistDraft` and moves focus to the end of the editor without calling `submit`; supports replace/append defaults and `Shift`-click append |
| **Model-First + Local Fallback** | Host background prewarm | Reuses the active conversation model (or custom provider/model + guidance); automatically falls back or pads with local contextual prompts on timeout, error, or short outputs so `≥ 3` unique prompts always appear |
| **8-Language Support** | Auto-detect / App language | Supports `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, and `ru` across both UI locales and local heuristic generation |
| **Native Settings & Sandbox** | Settings → Follow-up Suggestions | Built with `@deepseek-ai/dsh-client-ui-primitives`; includes an interactive preview sandbox where you can paste a sample reply and test vertical suggestions and draft insertion |
| **Zero-Event Local Cache** | `~/.dsh/dsh-followups/` | Zero custom session events; caches up to 200 recent turns in an LRU disk store for instant history revisit, with cache count and one-click clear in Settings |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecosystem Integration

`dsh-followups` integrates cleanly alongside DSH's native conversation UI and companion plugins (such as [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage), and [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail)):

- **Non-intrusive action-bar placement**: Uses DSH's `conversation.chat.turnTail` ordering so native copy, thumbs up/down, share, token usage, timestamps, and interactive action cards stay untouched in place.
- **Clean session logs**: Triggers only on completed `turn/end` events and never appends custom session event types, keeping `dsh-share` exports, compaction recovery, and cross-client session logs 100% standard.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository Layout

```text
dsh-followups/
├── src/
│   ├── core/                     # Language detector, prompt builder, model parser/deduper, 8-language local heuristics
│   ├── host/                     # Cordis host entry, turn/end async prewarm, 200-turn LRU disk cache, Typert RPC
│   └── client/                   # Vertical follow-up bar, composer draft insertion & focus, 8-locale loader, native Settings
├── locale/                       # 8 DSH interface locales & plugin metadata (zh / en / ja / de / es / fr / pt / ru)
├── docs/                         # DSH plugin detail docs & vector previews (DETAIL.zh.md / DETAIL.md / preview*.svg)
├── scripts/                      # build / verify / verify-profile
└── tests/                        # 3 test suites (core engine + host service & real Typert gateway + vertical UI & locales)
```

<details>
<summary>Show dshFollowups Typert RPC endpoints</summary>

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `dshFollowups/settings` | Read | Returns current persisted plugin settings |
| `dshFollowups/updateSettings` | Owner | Updates settings (enabled, mode, count 3–5, scope, click behavior, language, model overrides) and resets cache when generation inputs change |
| `dshFollowups/getForTurn` | Read | Returns 3–5 suggestions for a completed turn from cache or an in-flight prewarm |
| `dshFollowups/regenerate` | Owner | Bypasses cache and regenerates suggestions at higher temperature while avoiding prior wording |
| `dshFollowups/preview` | Read | Generates sandbox suggestions for a sample reply in Settings without writing to disk cache |
| `dshFollowups/clearCache` | Owner | Clears all cached turn suggestions from disk and returns the cleared entry count |
| `dshFollowups/status` | Read | Returns active status, settings snapshot, cache count/limit, and in-flight job count |
| `dshFollowups/call` | Per target | Unified RPC gateway dispatcher for the endpoints above |

</details>
