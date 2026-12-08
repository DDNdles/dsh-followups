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
  <strong>Français</strong> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#architecture">01 Architecture</a> &nbsp;&nbsp;
  <a href="#installation-et-utilisation">02 Installation et utilisation</a> &nbsp;&nbsp;
  <a href="#fonctionnalités-et-interface">03 Fonctionnalités et interface</a> &nbsp;&nbsp;
  <a href="#intégration">04 Intégration</a> &nbsp;&nbsp;
  <a href="#structure-du-dépôt">05 Structure du dépôt</a>
</p>
</div>

**dsh-followups** ajoute 3 à 5 suggestions de relance aux réponses terminées dans DeepSeek Harness. Elles s’affichent juste sous les actions de la réponse. Cliquez pour remplir le brouillon et l’envoyer quand vous le souhaitez. Maintenez Maj pour ajouter le texte à la fin.

<p align="center">
  <img alt="Suggestions de relance, brouillon et réglages natifs" src="../../docs/preview.svg" width="100%" />
</p>

> **Périmètre**. Les suggestions s’affichent pour les tours terminés qui contiennent une réponse de l’assistant. Le cache est indépendant et le module n’écrit aucun événement de session personnalisé. L’aperçu dispose de son propre brouillon.

[Consulter les détails du module](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Architecture

| Couche | Composants | Rôle |
| --- | --- | --- |
| **Moteur de génération** | `src/core/` | Prépare les instructions à partir du contexte, analyse et déduplique les réponses du modèle, puis les complète localement. |
| **Hôte et cache** | `src/host/` | Génère les suggestions en arrière-plan, gère les délais et garde sur disque jusqu’à 200 tours selon leur dernière utilisation. |
| **Client et réglages** | `src/client/` | Affiche la barre dans un emplacement natif en fin de tour et lui donne accès au brouillon et aux réglages. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Installation et utilisation

### Prérequis

| Dépendance | Version | Remarques |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Profils Web, bureau et CLI |
| Node.js | `>= 24.0.0` | Environnement ESM et outils de compilation |

### Installer le module

Créez l’archive à partir des sources, puis installez-la dans le profil Web ou bureau.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Option 1 · CLI / Profil Web**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Option 2 · Client de bureau**

Sélectionnez le fichier `.tgz` dans **Paramètres → Extensions → Installer depuis un fichier**. Vous pouvez aussi fermer l’application, utiliser la CLI intégrée, puis redémarrer.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Fonctionnalités et interface

| Fonctionnalité | Emplacement | Détails |
| --- | --- | --- |
| Suggestions de relance | Sous les actions de la réponse (p1) | S’affichent par défaut sous la dernière réponse terminée ou sous toutes les réponses. Vous pouvez les régénérer ou les masquer. |
| Insertion dans le brouillon | Zone de saisie | Remplace le brouillon ou ajoute le texte selon vos réglages. Maj + clic ajoute à la fin. Vous gardez la main sur l’envoi. |
| Modèle et règles locales | Paramètres → Suggestions de relance | Utilise par défaut le modèle de la session. Les règles locales prennent le relais en cas d’erreur ou de délai dépassé et complètent les suggestions manquantes dans huit langues. |
| Aperçu | Paramètres → Suggestions de relance | Collez un exemple de réponse et générez des suggestions. Un clic remplit le brouillon d’essai indépendant. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Intégration

- **Choix du modèle**. Le mode local fonctionne sans appel au modèle. En mode modèle, utilisez celui de la session ou définissez un fournisseur et un modèle dédiés.
- **Interface native**. La barre utilise l’emplacement natif de DSH et les réglages reprennent ses composants officiels. Les actions de copie, d’évaluation, de partage et d’affichage de la consommation restent disponibles.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Structure du dépôt

```text
dsh-followups/
├── src/
│   ├── core/  # Instructions, analyse et génération locale
│   ├── host/  # Hôte Cordis, modèle, cache, commandes et RPC
│   └── client/  # Barre, zone de saisie et réglages
├── locale/  # Huit langues d’interface
├── docs/  # Détails et schémas
├── scripts/  # Compilation et vérification
└── tests/  # Tests du moteur, de l’hôte et du client
```

<details>
<summary>Référence des commandes et RPC</summary>

| Commande / méthode | Fonction |
| --- | --- |
| `/followups status` | Affiche les réglages et l’état du cache. |
| `/followups refresh` | Régénère les suggestions pour la dernière réponse terminée. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Active ou désactive les suggestions, ou sélectionne le mode de génération. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Définit le nombre de suggestions et leur portée. |
| `/followups clear` | Vide le cache des suggestions. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Lit ou met à jour les réglages. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Lit ou régénère les suggestions d’un tour. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Génère un aperçu, vide le cache ou lit l’état courant. |
| `dshFollowups/call` | Appelle une méthode via la passerelle RPC. |

</details>
