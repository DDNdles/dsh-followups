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
  <strong>日本語</strong> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#コアアーキテクチャ">01 アーキテクチャ</a> &nbsp;&nbsp;
  <a href="#インストールと使い方">02 インストール</a> &nbsp;&nbsp;
  <a href="#主な機能と-ui">03 機能と UI</a> &nbsp;&nbsp;
  <a href="#エコシステム連携">04 連携</a> &nbsp;&nbsp;
  <a href="#リポジトリ構成">05 構成</a>
</p>
</div>

**DeepSeek Harness (DSH)** 向けの**回答後フォローアップ提案プラグイン**です。アシスタントの回答が完了するたびに、メッセージ操作バーの直下へ現在の会話モデルが生成した **3 件の質問候補を縦並びで表示**します。クリックで自動送信せず入力欄の下書きに挿入し、`Shift` クリックで追記可能。設定ページ・スラッシュコマンド・ローカルテンプレートによるフォールバック・カスタムセッションイベントを持たない、ゼロ設定設計です。

<p align="center">
  <img alt="dsh-followups UI プレビュー" src="../../docs/preview.svg" width="100%" />
</p>

> **設計方針と帰属**：最新の完了回答のみ表示・現在の会話モデルで 3 件直出・12 秒タイムアウト・クリックで下書き置換という固定デフォルト構成を採用し、設定画面やスラッシュコマンド、ローカルテンプレートによる穴埋めを一切持ちません。最大 200 ターンのローカル LRU キャッシュのみを保持します。詳細は [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) および [LICENSE](../../LICENSE) を参照してください。

<img alt="01" src="../assets/route-01.svg" width="100%" />

## コアアーキテクチャ

| レイヤー | 主要モジュール | 役割 |
| --- | --- | --- |
| **プロンプトと厳格パーサー** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | 会話言語に合わせた 3 件の JSON 候補を要求し、テンプレート補完なしで厳格に検証 |
| **ホスト事前生成とキャッシュ** | `src/host/service.ts` + `cache.ts` + `session.ts` | `turn/end` 後に非同期事前生成し、推論ブロックを除外しつつ `~/.dsh/dsh-followups/cache.json` に最大 200 ターンを LRU 保存 |
| **Typert RPC ゲートウェイ** | `src/host/rpc.ts` + `src/client/rpc.ts` | `dshFollowups/getForTurn`・`regenerate`・`call` のみを公開し、owner 権限を検証 |
| **縦並び提案バー** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | `conversation.chat.turnTail`（`order: 20`）に配置し、`inputActions.setDraft` / `persistDraft` で下書き入力と末尾フォーカスのみを実行 |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## インストールと使い方

### 動作要件

| 依存関係 | 要件 | 備考 |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | CLI / Web / Desktop クライアント対応 |
| Node.js | `>= 24.0.0` | ESM ランタイムおよびビルド |
| 追加実行依存ゼロ | — | オフライン `.tgz` 導入、現在の会話モデルをそのまま利用 |

### インストール

[Releases](https://github.com/DDNdles/dsh-followups/releases) から `dsh-followups-0.1.5.tgz` を取得するか、ソースからビルドして導入します：

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.5.tgz
node scripts/verify-profile.mjs --profile web
```

Desktop クライアントでは **設定 → プラグイン → ファイルからインストール** から `.tgz` を選択するか、終了後に内蔵 CLI でインストールして再起動してください：

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.5.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## 主な機能と UI

| 機能 / 画面 | 場所 | 詳細 |
| --- | --- | --- |
| **縦並び提案バー** | メッセージ操作バー直下 | 3 件の候補を縦積み表示し、再生成（`↻`）と非表示（`×`）をワンクリックで操作 |
| **クリックで下書き挿入** | 入力欄（コンポーザー） | 自動送信せず下書きを更新して末尾へフォーカス、`Shift` クリックで追記 |
| **会話モデル直出** | ホスト非同期事前生成 | ローカルテンプレートへのフォールバックなし。失敗時はそのまま再試行を表示 |
| **8 言語 UI 対応** | DSH 表示言語に連動 | `zh` / `en` / `ja` / `de` / `es` / `fr` / `pt` / `ru` の UI 文言を同梱 |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## エコシステム連携

[`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch)・[`dsh-share`](https://github.com/DDNdles/dsh-share)・[`dsh-usage`](https://github.com/DDNdles/dsh-usage)・[`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail) と干渉せず動作し、セッションログへカスタムイベントを一切書き込みません。

<img alt="05" src="../assets/route-05.svg" width="100%" />

## リポジトリ構成

```text
dsh-followups/
├── src/core/       # プロンプト生成と厳格 JSON パーサー（types / prompt / parser）
├── src/host/       # Cordis エントリ、turn/end 事前生成、200 ターン LRU キャッシュ、Typert RPC
├── src/client/     # 縦並び提案バー、下書き挿入、8 言語ローダー
├── locale/         # 8 言語辞書・プラグインメタデータ
├── docs/           # プラグイン詳細ドキュメントとプレビュー SVG
├── scripts/        # build / verify / verify-profile
└── tests/          # コア・ホスト・クライアントの 3 テストスイート
```

<details>
<summary>dshFollowups Typert RPC エンドポイント一覧</summary>

| エンドポイント | 権限 | 用途 |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | 完了ターンの 3 件の提案を取得 |
| `dshFollowups/regenerate` | Owner | キャッシュを無視して前回候補を避けつつ再生成 |
| `dshFollowups/call` | Owner | クライアント用 RPC ディスパッチャー |

</details>
