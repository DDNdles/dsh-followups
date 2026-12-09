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
  <strong>Français</strong> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#installation-et-utilisation">02 Installation</a> &nbsp;&nbsp;
  <a href="#fonctionnalités-et-interface">03 Fonctionnalités</a> &nbsp;&nbsp;
  <a href="#intégration-dans-lécosystème">04 Intégration</a> &nbsp;&nbsp;
  <a href="#structure-du-dépôt">05 Dépôt</a>
</p>
</div>

**Suggestions de relance contextuelles empilées verticalement sous les réponses terminées pour DeepSeek Harness (DSH).** Après chaque réponse terminée de l’assistant, `dsh-followups` affiche 3 à 5 suggestions contextuelles en liste verticale juste sous la barre d’actions native ; un clic insère le texte dans le brouillon **sans envoi automatique** (`Maj`+clic pour ajouter à la fin). Génération par modèle avec secours local en 8 langues et intégration native dans **Réglages → Suggestions de relance**, sans commande slash ni événement de session personnalisé.

<p align="center">
  <img alt="Aperçu des suggestions de relance" src="../../docs/preview.svg" width="100%" />
</p>

> **Périmètre et attributions** : Zéro événement de session personnalisé, zéro page supplémentaire dans la barre latérale et zéro commande slash — tous les contrôles résident dans **Réglages → Suggestions de relance** avec les composants officiels `@deepseek-ai/dsh-client-ui-primitives`. Cache disque LRU local borné à 200 tours. Voir [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) et [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Couche | Composants clés | Responsabilité |
| --- | --- | --- |
| **Moteur de génération et parsing** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Détecte 8 langues, construit des prompts compacts, déduplique la sortie du modèle et garantit 3 à 5 suggestions uniques avec secours local |
| **Préchauffage hôte et cache** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Préchauffe en arrière-plan sur `turn/end`, fusionne les requêtes concurrentes et conserve jusqu’à 200 tours LRU dans `~/.dsh/dsh-followups/cache.json` |
| **Passerelle RPC Typert** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expose l’espace de noms `dshFollowups` avec contrôle d’autorisation propriétaire sur les écritures |
| **Liste verticale et réglages natifs** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | S’intègre dans `conversation.chat.turnTail` (`order: 20`) en pile verticale et remplit le brouillon via `inputActions.setDraft` / `persistDraft` sans envoyer |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation et utilisation

### Prérequis

| Dépendance | Exigence | Notes |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatible CLI, Web et Desktop |
| Node.js | `>= 24.0.0` | Runtime ESM natif et chaîne de build |
| Aucune dépendance externe | — | Archive `.tgz` autonome avec secours local hors ligne |

### Installation

Téléchargez `dsh-followups-0.1.3.tgz` depuis [Releases](https://github.com/DDNdles/dsh-followups/releases) ou compilez depuis les sources :

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Option 1 : Profil CLI / Web**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Option 2 : Client Desktop**

Sélectionnez le `.tgz` dans **Réglages → Plugins → Installer depuis un fichier**, ou installez via la CLI intégrée après fermeture de Desktop :

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Fonctionnalités et interface

| Fonctionnalité / Surface | Emplacement | Détails |
| --- | --- | --- |
| **Liste verticale de suggestions** | Sous la barre d’actions | Montée dans `conversation.chat.turnTail` (`order: 20`), chaque suggestion sur une ligne dédiée avec régénérer (`↻`) et masquer (`×`) |
| **Insertion dans le brouillon** | Zone de saisie | Utilise `inputActions.setDraft` / `persistDraft` et place le curseur en fin de texte sans envoyer ; `Maj`+clic ajoute au brouillon |
| **Modèle + secours local** | Préchauffage hôte | Utilise le modèle actif ou personnalisé et bascule localement en 8 langues en cas d’erreur ou de délai dépassé |
| **Réglages natifs et aperçu** | Réglages → Suggestions de relance | Mode, nombre (3–5), portée, action au clic, langue, modèle personnalisé, gestion du cache et bac à sable |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Intégration dans l’écosystème

S’intègre harmonieusement avec [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) et [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail) :

- **Placement sans conflit** : Préserve intactes les actions natives de copie, vote, partage et statistiques d’usage.
- **Journaux de session propres** : Aucun événement personnalisé ajouté ; compatibilité totale avec l’exportation et la compaction.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Structure du dépôt

```text
dsh-followups/
├── src/
│   ├── core/                     # Détection de 8 langues, prompts, parseur/déduplication et heuristiques locales
│   ├── host/                     # Hôte Cordis, préchauffage turn/end, cache LRU 200 tours et RPC Typert
│   └── client/                   # Barre verticale, insertion dans le brouillon et réglages natifs
├── locale/                       # 8 fichiers de langue et métadonnées du plugin
├── docs/                         # Fiches détaillées et aperçus SVG
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Suites de tests cœur, hôte/RPC et interface client
```

<details>
<summary>Afficher les endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Accès | Rôle |
| --- | --- | --- |
| `dshFollowups/settings` | Lecture | Retourne les réglages persistés |
| `dshFollowups/updateSettings` | Owner | Met à jour les réglages et réinitialise le cache si nécessaire |
| `dshFollowups/getForTurn` | Lecture | Récupère 3 à 5 suggestions pour un tour terminé |
| `dshFollowups/regenerate` | Owner | Régénère des suggestions sans utiliser le cache |
| `dshFollowups/preview` | Lecture | Génère un aperçu pour une réponse d’exemple sans écrire dans le cache |
| `dshFollowups/clearCache` | Owner | Vide le cache local des suggestions |
| `dshFollowups/status` | Lecture | Retourne l’état actif, les réglages, la taille du cache et les tâches en cours |
| `dshFollowups/call` | Selon cible | Répartiteur unifié de la passerelle RPC |

</details>
