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
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <strong>Português</strong> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#arquitetura">01 Arquitetura</a> &nbsp;&nbsp;
  <a href="#instalação-e-uso">02 Instalação e uso</a> &nbsp;&nbsp;
  <a href="#recursos-e-interface">03 Recursos e interface</a> &nbsp;&nbsp;
  <a href="#integração">04 Integração</a> &nbsp;&nbsp;
  <a href="#estrutura-do-repositório">05 Estrutura do repositório</a>
</p>
</div>

**dsh-followups** inclui de 3 a 5 sugestões para continuar uma conversa no DeepSeek Harness. Elas aparecem logo abaixo das ações da resposta concluída. Clique para preencher o rascunho e envie quando quiser. Segure Shift ao clicar para adicionar o texto ao final.

<p align="center">
  <img alt="Sugestões, rascunho e configurações nativas" src="../../docs/preview.svg" width="100%" />
</p>

> **Escopo**. As sugestões precisam de um turno concluído com resposta do assistente. O cache fica separado no disco, e o plugin não grava eventos de sessão personalizados. A prévia usa um rascunho próprio.

[Ver detalhes do plugin](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitetura

| Camada | Componentes | Função |
| --- | --- | --- |
| **Motor de geração** | `src/core/` | Prepara instruções a partir do contexto, interpreta a saída do modelo, remove duplicatas e preenche lacunas com sugestões locais. |
| **Host e cache** | `src/host/` | Gera sugestões em segundo plano, lida com tempos limite e armazena em disco até 200 turnos por ordem de uso recente. |
| **Cliente e configurações** | `src/client/` | Mostra as sugestões no espaço nativo de fim de turno e integra o rascunho e a página de configurações. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalação e uso

### Requisitos

| Dependência | Versão | Observações |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Perfis Web, Desktop e CLI |
| Node.js | `>= 24.0.0` | Ambiente ESM e ferramentas de compilação |

### Instalar o plugin

Crie o pacote a partir do código-fonte e instale-o no perfil Web ou Desktop.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Opção 1 · CLI / Perfil Web**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Opção 2 · Cliente Desktop**

Escolha o `.tgz` em **Configurações → Plugins → Instalar a partir de um arquivo**. Você também pode fechar o Desktop, instalar pela CLI integrada e reiniciar.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Recursos e interface

| Recurso | Local | Detalhes |
| --- | --- | --- |
| Sugestões | Abaixo das ações da resposta (p1) | Aparecem na última resposta concluída por padrão, ou em todas. É possível gerar novamente ou ocultar. |
| Preenchimento do rascunho | Campo de entrada da conversa | Substitui ou acrescenta texto de acordo com a configuração. Shift + clique acrescenta ao final. Você decide quando enviar. |
| Modelo e regras locais | Configurações → Sugestões para continuar | Usa o modelo da sessão por padrão. As regras locais lidam com erros, tempos limite e sugestões insuficientes em oito idiomas. |
| Prévia | Configurações → Sugestões para continuar | Cole uma resposta de exemplo e gere as sugestões. Clique em uma para preencher o rascunho de teste. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Integração

- **Seleção de modelo**. O modo local funciona sem chamar um modelo. No modo de modelo, use o modelo da sessão ou configure um provedor e modelo dedicados.
- **Interface nativa**. A barra usa o espaço nativo do DSH e as configurações reutilizam os componentes oficiais. Copiar, avaliar, compartilhar e consultar o uso continuam disponíveis.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estrutura do repositório

```text
dsh-followups/
├── src/
│   ├── core/  # Instruções, análise e geração local
│   ├── host/  # Host Cordis, modelo, cache, comandos e RPC
│   └── client/  # Barra, campo de entrada e configurações
├── locale/  # Oito idiomas de interface
├── docs/  # Detalhes e diagramas
├── scripts/  # Compilação e verificação
└── tests/  # Testes do motor, host e cliente
```

<details>
<summary>Referência de comandos e RPC</summary>

| Comando / método | Função |
| --- | --- |
| `/followups status` | Exibe as configurações e a situação do cache. |
| `/followups refresh` | Gera novas sugestões para a última resposta concluída. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Ativa ou desativa as sugestões ou escolhe o modo de geração. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Define a quantidade e onde exibir. |
| `/followups clear` | Limpa o cache de sugestões. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Lê ou atualiza as configurações. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Lê ou gera novamente sugestões para um turno. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Gera uma prévia, limpa o cache ou consulta o estado atual. |
| `dshFollowups/call` | Aciona um método pelo gateway RPC. |

</details>
