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
  <strong>Français</strong> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#installation-et-utilisation">02 Installation</a> &nbsp;&nbsp;
  <a href="#fonctionnalités">03 Fonctionnalités</a> &nbsp;&nbsp;
  <a href="#écosystème">04 Écosystème</a> &nbsp;&nbsp;
  <a href="#structure-du-dépôt">05 Structure</a>
</p>
</div>

Un **plugin de suggestions de relance** pour **DeepSeek Harness (DSH)**. Après chaque réponse terminée, `dsh-followups` affiche **3 suggestions contextuelles empilées verticalement** générées par le modèle actif juste sous la barre d’actions ; un clic remplit le brouillon **sans envoi automatique** (`Maj`+clic ajoute à la fin). Prêt à l’emploi avec des paramètres fixes : aucune page de réglages, aucune commande slash, aucun secours par modèles locaux et aucun événement de session personnalisé.

<p align="center">
  <img alt="Aperçu dsh-followups" src="../../docs/preview.svg" width="100%" />
</p>

> **Limites de conception et attribution** : Paramètres fixes prêts à l’emploi (dernière réponse uniquement, 3 suggestions du modèle actif, délai de 12 s, clic remplace le brouillon), pas de page de réglages ni de secours heuristique, cache LRU local de 200 tours. Voir [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) et [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Couche | Modules | Rôle |
| --- | --- | --- |
| **Prompt et analyse stricte** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Demande 3 suggestions JSON dans la langue de la conversation et valide strictement sans modèle de secours |
| **Préchauffage et cache** | `src/host/service.ts` + `cache.ts` + `session.ts` | Préchauffe après `turn/end` avec le modèle actif et stocke jusqu’à 200 tours dans `~/.dsh/dsh-followups/cache.json` |
| **Passerelle Typert RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expose uniquement `dshFollowups/getForTurn`, `regenerate` et `call` avec contrôle propriétaire |
| **Barre verticale** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Se monte sur `conversation.chat.turnTail` (`order: 20`) et insère dans le brouillon sans envoyer |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation et utilisation

Téléchargez `dsh-followups-0.1.6.tgz` depuis [Releases](https://github.com/DDNdles/dsh-followups/releases) ou compilez depuis les sources :

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.6.tgz
node scripts/verify-profile.mjs --profile web
```

Client Desktop :

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.6.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Fonctionnalités

- **Liste verticale sous les actions** : 3 lignes épurées sans bordure en texte gris discret juste sous les actions.
- **Clic vers brouillon sans envoi** : Focus placé à la fin ; `Maj`+clic ajoute au brouillon existant.
- **Génération directe par modèle** : Aucun remplissage par modèles génériques ; en cas d’erreur, réessai direct proposé.
- **8 langues d’interface** : `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, `ru`.

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Écosystème

Coexiste sans conflit avec [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) et [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail), sans écrire d’événements personnalisés.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Structure du dépôt

```text
dsh-followups/
├── src/core/       # Constructeur de prompt et parseur JSON strict (types / prompt / parser)
├── src/host/       # Entrée Cordis, préchauffage turn/end, cache LRU et Typert RPC
├── src/client/     # Barre verticale, insertion brouillon et chargeur 8 langues
├── locale/         # 8 dictionnaires d’interface et métadonnées
├── docs/           # Documentation détaillée et aperçus SVG
├── scripts/        # build / verify / verify-profile
└── tests/          # 3 suites de tests (core + host/Typert + client)
```

<details>
<summary>Voir les endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Accès | Rôle |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | Récupère 3 suggestions pour un tour terminé |
| `dshFollowups/regenerate` | Owner | Ignore le cache et régénère en évitant les précédentes suggestions |
| `dshFollowups/call` | Owner | Répartiteur RPC unifié |

</details>
