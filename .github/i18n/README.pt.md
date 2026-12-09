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
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <strong>Português</strong> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#arquitetura">01 Arquitetura</a> &nbsp;&nbsp;
  <a href="#instalação-e-uso">02 Instalação</a> &nbsp;&nbsp;
  <a href="#recursos-e-interface">03 Recursos</a> &nbsp;&nbsp;
  <a href="#integração-no-ecossistema">04 Integração</a> &nbsp;&nbsp;
  <a href="#estrutura-do-repositório">05 Repositório</a>
</p>
</div>

**Sugestões contextuais empilhadas verticalmente abaixo das respostas concluídas para DeepSeek Harness (DSH).** Após cada resposta concluída do assistente, `dsh-followups` exibe de 3 a 5 sugestões contextuais em lista vertical logo abaixo da barra nativa de ações; ao clicar, o texto é inserido no rascunho **sem envio automático** (`Shift`+clique para anexar ao final). Combina geração por modelo com fallback local em 8 idiomas e integração nativa em **Configurações → Sugestões para continuar**, sem comandos de barra e sem eventos personalizados de sessão.

<p align="center">
  <img alt="Prévia das sugestões para continuar" src="../../docs/preview.svg" width="100%" />
</p>

> **Escopo e atribuições**: Zero eventos personalizados de sessão, zero abas extras na barra lateral e zero comandos de barra — todos os ajustes ficam em **Configurações → Sugestões para continuar** usando `@deepseek-ai/dsh-client-ui-primitives`. Cache local LRU limitado a 200 turnos. Veja [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) e [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitetura

| Camada | Componentes principais | Responsabilidade |
| --- | --- | --- |
| **Motor de geração e parser** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Detecta 8 idiomas, monta prompts compactos, deduplica saídas do modelo e garante 3–5 sugestões únicas com fallback local |
| **Pré-aquecimento e cache** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Pré-aquece de forma assíncrona em `turn/end`, deduplica chamadas concorrentes e persiste até 200 turnos LRU em `~/.dsh/dsh-followups/cache.json` |
| **Gateway RPC Typert** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expõe o namespace `dshFollowups` com verificação de permissão de proprietário nas gravações |
| **Lista vertical e configurações** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | Monta a lista vertical em `conversation.chat.turnTail` (`order: 20`) e preenche o rascunho via `inputActions.setDraft` / `persistDraft` sem enviar |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalação e uso

### Requisitos

| Dependência | Requisito | Observações |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatível com CLI, Web e Desktop |
| Node.js | `>= 24.0.0` | Runtime ESM nativo e ferramentas de build |
| Sem dependências extras | — | Pacote `.tgz` autônomo com fallback local automático offline |

### Instalação

Baixe `dsh-followups-0.1.3.tgz` em [Releases](https://github.com/DDNdles/dsh-followups/releases) ou compile a partir do código-fonte:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Opção 1: Perfil CLI / Web**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Opção 2: Cliente Desktop**

Escolha o `.tgz` em **Configurações → Plugins → Instalar de arquivo** ou use a CLI embutida após fechar o Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Recursos e interface

| Recurso / Superfície | Localização | Detalhes |
| --- | --- | --- |
| **Lista vertical de sugestões** | Abaixo da barra de ações | Montada em `conversation.chat.turnTail` (`order: 20`), cada item em linha própria com regenerar (`↻`) e ocultar (`×`) |
| **Clique para preencher rascunho** | Campo de entrada | Escreve via `inputActions.setDraft` / `persistDraft` e foca o final sem enviar; `Shift`+clique adiciona ao rascunho |
| **Modelo + fallback local** | Motor em segundo plano | Usa o modelo ativo ou personalizado e completa localmente em 8 idiomas em caso de erro ou timeout |
| **Configurações nativas e prévia** | Configurações → Sugestões para continuar | Modo, quantidade (3–5), escopo, ação ao clicar, idioma, modelo personalizado, cache e sandbox de prévia |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Integração no ecossistema

Opera perfeitamente junto a [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) e [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail):

- **Posicionamento sem conflitos**: Mantém intactos os botões nativos de copiar, avaliar, compartilhar e uso.
- **Logs de sessão limpos**: Não grava eventos personalizados, preservando exportação, importação e compactação.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estrutura do repositório

```text
dsh-followups/
├── src/
│   ├── core/                     # Detecção de 8 idiomas, prompts, parser/deduplicação e heurística local
│   ├── host/                     # Host Cordis, pré-aquecimento em turn/end, cache LRU de 200 turnos e RPC Typert
│   └── client/                   # Barra vertical, inserção de rascunho e configurações nativas
├── locale/                       # 8 idiomas da interface e metadados do plugin
├── docs/                         # Documentação de detalhes e prévias SVG
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Suítes de testes do núcleo, host/RPC e interface
```

<details>
<summary>Mostrar endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Acesso | Finalidade |
| --- | --- | --- |
| `dshFollowups/settings` | Leitura | Retorna as configurações atuais |
| `dshFollowups/updateSettings` | Owner | Atualiza configurações e limpa o cache quando necessário |
| `dshFollowups/getForTurn` | Leitura | Retorna 3–5 sugestões para um turno concluído |
| `dshFollowups/regenerate` | Owner | Regenera sugestões ignorando o cache |
| `dshFollowups/preview` | Leitura | Gera prévia para uma resposta de exemplo sem gravar em cache |
| `dshFollowups/clearCache` | Owner | Remove todas as sugestões armazenadas em cache |
| `dshFollowups/status` | Leitura | Retorna status ativo, configurações, uso do cache e tarefas em execução |
| `dshFollowups/call` | Conforme alvo | Despachante unificado do gateway RPC |

</details>
