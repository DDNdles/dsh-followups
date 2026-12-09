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
  <a href="#ecossistema">04 Ecossistema</a> &nbsp;&nbsp;
  <a href="#estrutura">05 Estrutura</a>
</p>
</div>

Um **plugin de sugestões pós-resposta** para **DeepSeek Harness (DSH)**. Após cada resposta concluída, `dsh-followups` exibe **3 sugestões contextuais empilhadas verticalmente** geradas pelo modelo ativo logo abaixo da barra de ações; clique para preencher o rascunho **sem envio automático** (`Shift`+clique acrescenta ao final). Pronto para uso com padrões fixos: sem página de configurações, sem comandos de barra, sem fallback de modelos locais e sem eventos de sessão personalizados.

<p align="center">
  <img alt="Prévia do dsh-followups" src="../../docs/preview.svg" width="100%" />
</p>

> **Limites de design e atribuição**: Padrões fixos prontos para uso (apenas última resposta, 3 sugestões do modelo ativo, limite de 12 s, clique substitui o rascunho), sem página de configurações nem fallback heurístico, cache LRU local de até 200 turnos. Veja [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) e [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitetura

| Camada | Módulos | Responsabilidade |
| --- | --- | --- |
| **Prompt e parser estrito** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Solicita 3 sugestões JSON no idioma da conversa e valida estritamente sem modelos de fallback |
| **Pré-aquecimento e cache** | `src/host/service.ts` + `cache.ts` + `session.ts` | Pré-aquece após `turn/end` usando o modelo ativo e mantém cache LRU de 200 turnos em `~/.dsh/dsh-followups/cache.json` |
| **Gateway Typert RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expõe apenas `dshFollowups/getForTurn`, `regenerate` e `call` com validação de proprietário |
| **Barra vertical** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Monta em `conversation.chat.turnTail` (`order: 20`) e preenche o rascunho sem enviar |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalação e uso

Baixe `dsh-followups-0.1.6.tgz` em [Releases](https://github.com/DDNdles/dsh-followups/releases) ou compile do código-fonte:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.6.tgz
node scripts/verify-profile.mjs --profile web
```

Cliente Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.6.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Recursos e interface

- **Lista vertical abaixo das ações**: 3 linhas limpas sem borda em texto cinza discreto logo abaixo das ações.
- **Clique para rascunho sem enviar**: Foca o cursor no final; `Shift`+clique acrescenta ao rascunho existente.
- **Geração direta pelo modelo**: Sem preenchimento com modelos genéricos; falhas exibem opção direta de tentar novamente.
- **8 idiomas de interface**: `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, `ru`.

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecossistema

Funciona em harmonia com [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) e [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail), sem adicionar eventos personalizados.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estrutura

```text
dsh-followups/
├── src/core/       # Prompt compacto e parser JSON estrito (types / prompt / parser)
├── src/host/       # Entrada Cordis, pré-aquecimento turn/end, cache LRU e Typert RPC
├── src/client/     # Barra vertical, inserção de rascunho e carregador de 8 idiomas
├── locale/         # 8 dicionários de interface e metadados
├── docs/           # Documentação de detalhes e prévias SVG
├── scripts/        # build / verify / verify-profile
└── tests/          # 3 suítes de testes (core + host/Typert + cliente)
```

<details>
<summary>Ver endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Acesso | Função |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | Obtém 3 sugestões para um turno concluído |
| `dshFollowups/regenerate` | Owner | Ignora o cache e regenera evitando sugestões anteriores |
| `dshFollowups/call` | Owner | Despachante RPC unificado |

</details>
