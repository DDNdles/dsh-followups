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
  <a href="#ecosystem-integration">04 Ecosystem Integration</a> &nbsp;&nbsp;
  <a href="#repository-layout">05 Repository Layout</a>
</p>
</div>

**dsh-followups** adds 3–5 contextual next prompts to completed replies in DeepSeek Harness. They sit just below the native message actions. Click one to fill the composer for editing and sending, or hold Shift to append it to your draft.

<p align="center">
  <img alt="Follow-up suggestions, the composer draft, and native Settings" src="../../docs/preview.svg" width="100%" />
</p>

> **Design boundary**. Suggestions require a completed turn with an assistant reply. The plugin writes zero custom session events, keeps results in a separate disk cache, and uses a separate draft in the preview.

[View plugin details](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Layer | Core components | Responsibility |
| --- | --- | --- |
| **Generation engine** | `src/core/` | Builds prompts from context, parses and deduplicates model responses, and fills the set of 3–5 with local suggestions when needed. |
| **Host and cache** | `src/host/` | Pre-generates suggestions in the background, handles timeouts and fallback, and caches up to 200 turns on disk by recency. |
| **Client and settings** | `src/client/` | Renders suggestions through the native turn-tail slot, fills the composer draft, and provides a native Settings page. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Install & Usage

### Requirements

| Dependency | Version | Notes |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Web, Desktop, and CLI profiles |
| Node.js | `>= 24.0.0` | ESM runtime and build toolchain |

### Install the plugin

Build the archive from source, then use it in your Web or Desktop profile.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Option 1 · CLI / Web profile**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Option 2 · Desktop client**

Select the `.tgz` under **Settings → Plugins → Install from file**, or close Desktop, install with the bundled CLI, and restart.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Capabilities & UI

| Surface / capability | Location | Details |
| --- | --- | --- |
| Follow-up suggestions | Below the message actions (p1) | Shows on the latest completed reply by default or on all completed replies. Refresh or dismiss suggestions in place. |
| Draft insertion | Conversation composer | Replaces or appends based on your setting. Shift-click appends, and you send the draft yourself. |
| Model and local generation | Settings → Follow-up Suggestions | Starts with the session model by default. Local rules handle model errors, timeouts, and missing suggestions across eight languages. |
| Suggestion preview | Settings → Follow-up Suggestions | Paste a sample reply, generate suggestions, and click one to fill the separate preview draft. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecosystem Integration

- **Model routing**. Local mode generates without a model call. Model mode can use the active session model or a provider and model configured just for suggestions.
- **Native UI**. The bar uses DSH’s turn-tail slot, and Settings uses the official UI primitives. The native copy, feedback, share, and usage actions remain available.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Repository Layout

```text
dsh-followups/
├── src/
│   ├── core/  # Prompts, parser, and local generation
│   ├── host/  # Cordis host, model generation, cache, commands, and RPC
│   └── client/  # Suggestion bar, composer actions, and Settings
├── locale/  # Eight UI locales
├── docs/  # Plugin details and interface schematics
├── scripts/  # Build and verification tools
└── tests/  # Core, host, and client tests
```

<details>
<summary>Command and RPC reference</summary>

| Command / endpoint | Purpose |
| --- | --- |
| `/followups status` | Show settings and cache state. |
| `/followups refresh` | Regenerate suggestions for the latest completed reply. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Enable or disable suggestions, or choose a generation mode. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Set the number of suggestions and where they appear. |
| `/followups clear` | Clear the suggestion cache. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Read or update settings. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Read or regenerate suggestions for a specific turn. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Generate a preview, clear the cache, or read runtime status. |
| `dshFollowups/call` | Dispatch an endpoint and payload through the RPC gateway. |

</details>
