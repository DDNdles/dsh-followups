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
  <strong>日本語</strong> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#アーキテクチャ">01 アーキテクチャ</a> &nbsp;&nbsp;
  <a href="#インストールと使い方">02 インストールと使い方</a> &nbsp;&nbsp;
  <a href="#機能とインターフェース">03 機能と画面</a> &nbsp;&nbsp;
  <a href="#エコシステム連携">04 エコシステム連携</a> &nbsp;&nbsp;
  <a href="#リポジトリ構成">05 リポジトリ構成</a>
</p>
</div>

**DeepSeek Harness (DSH)** 向けの**回答後フォローアップ質問候補プラグイン**です。アシスタントの回答が完了するたびに、ネイティブのメッセージ操作バー直下へ文脈に沿った 3〜5 件の質問候補を**縦並びリスト**で表示します。クリックすると自動送信せず入力欄の下書きにそのまま挿入され（`Shift`+クリックで末尾追記）、編集してから送信できます。モデル優先生成と 8 言語ローカルフォールバックに対応し、**設定 → 次の質問候補**へネイティブ統合されています。

<p align="center">
  <img alt="次の質問候補の UI プレビュー" src="../../docs/preview.svg" width="100%" />
</p>

> **設計方針とクレジット**：カスタムセッションイベントやスラッシュコマンド、追加サイドバーページを一切増やさず、すべての設定を DSH ネイティブの **設定 → 次の質問候補**（公式 `@deepseek-ai/dsh-client-ui-primitives` を再利用）へ統合しています。生成結果は最大 200 ターンのローカル LRU キャッシュへ保存され、アンインストール時にすべてのスロット登録を完全に解放します。詳細は [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) と [LICENSE](../../LICENSE) をご覧ください。

<img alt="01" src="../assets/route-01.svg" width="100%" />

## アーキテクチャ

| レイヤー | コアモジュール | 役割 |
| --- | --- | --- |
| **生成・解析エンジン** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | 8 言語を自動判定し、軽量プロンプト構築・出力の解析/重複除去を行い、オフラインや件数不足時もローカル規則で必ず 3〜5 件の候補を補完 |
| **ホスト事前生成とキャッシュ** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | `turn/end` で非同期に事前生成し、同一ターンの重複リクエストを統合。`~/.dsh/dsh-followups/cache.json` に最大 200 ターンを LRU 保存 |
| **Typert RPC ゲートウェイ** | `src/host/rpc.ts` + `src/client/rpc.ts` | `dshFollowups` RPC（設定読み書き・取得・再生成・プレビュー・キャッシュ消去・状態取得）を提供し、更新系は owner 権限を検証 |
| **縦並び候補バーとネイティブ設定** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | `conversation.chat.turnTail`（`order: 20`）へ縦並び表示をマウントし、`inputActions.setDraft` / `persistDraft` で自動送信せず下書きを入力 |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## インストールと使い方

### 動作要件

| 依存関係 | 要件 | 説明 |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | CLI / Web / Desktop クライアント対応 |
| Node.js | `>= 24.0.0` | ネイティブ ESM ランタイムとビルド環境 |
| 追加ランタイム依存なし | — | オフライン `.tgz` 配布に対応、モデル未接続時はローカル生成へ自動フォールバック |

### インストール手順

[Releases](https://github.com/DDNdles/dsh-followups/releases) から `dsh-followups-0.1.3.tgz` を取得するか、ソースからビルドします。

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**方法 1：CLI / Web プロファイル**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**方法 2：Desktop クライアント**

**設定 → プラグイン → ファイルからインストール** で `.tgz` を選択するか、アプリ終了後に同梱 CLI でインストールして再起動してください。

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## 機能とインターフェース

| 機能 / UI | 表示位置 | 特徴 |
| --- | --- | --- |
| **縦並び質問候補バー** | メッセージ操作バー直下 | `conversation.chat.turnTail`（`order: 20`）に縦並びで 3〜5 件を表示し、再生成（`↻`）と非表示（`×`）に対応 |
| **クリックで下書き入力** | チャット入力欄 | 自動送信せずネイティブ下書きへ挿入して末尾にフォーカス；`Shift`+クリックで追記可能 |
| **モデル優先 + ローカル補完** | ホスト非同期エンジン | 現在の会話モデルまたは指定モデルで生成し、タイムアウト・失敗・件数不足時は 8 言語ローカル生成で自動補完 |
| **ネイティブ設定とプレビュー** | 設定 → 次の質問候補 | 生成方式、件数（3〜5）、表示範囲、クリック動作、言語、モデル設定、キャッシュ消去、サンプル回答プレビューを統合 |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## エコシステム連携

[`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch)・[`dsh-share`](https://github.com/DDNdles/dsh-share)・[`dsh-usage`](https://github.com/DDNdles/dsh-usage)・[`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail) とシームレスに共存します。

- **操作バーと競合しない配置**：コピー・評価・共有・使用量表示などの標準アクションを妨げず直下に表示します。
- **クリーンなセッションログ**：カスタムイベントを一切追記せず、エクスポートやコンパクション復元を損ないません。

<img alt="05" src="../assets/route-05.svg" width="100%" />

## リポジトリ構成

```text
dsh-followups/
├── src/
│   ├── core/                     # 8 言語判定、プロンプト生成、解析・重複除去、ローカル生成
│   ├── host/                     # Cordis ホスト、turn/end 事前生成、200 ターン LRU キャッシュ、Typert RPC
│   └── client/                   # 縦並び候補バー、下書き入力・フォーカス制御、ネイティブ設定 UI
├── locale/                       # 8 言語 UI 辞書とプラグインメタデータ
├── docs/                         # プラグイン詳細ドキュメントとプレビュー SVG
├── scripts/                      # build / verify / verify-profile
└── tests/                        # コア・ホスト RPC・クライアント UI テストスイート
```

<details>
<summary>dshFollowups Typert RPC エンドポイント一覧</summary>

| エンドポイント | 権限 | 用途 |
| --- | --- | --- |
| `dshFollowups/settings` | 読取 | 現在の設定を取得 |
| `dshFollowups/updateSettings` | Owner | 設定を更新し、必要に応じてキャッシュをリセット |
| `dshFollowups/getForTurn` | 読取 | 完了ターンの 3〜5 件の候補を取得 |
| `dshFollowups/regenerate` | Owner | キャッシュを使わず候補を再生成 |
| `dshFollowups/preview` | 読取 | 設定画面のサンプル回答からプレビュー候補を生成 |
| `dshFollowups/clearCache` | Owner | ローカルの候補キャッシュを全消去 |
| `dshFollowups/status` | 読取 | 有効状態・設定・キャッシュ件数・実行中件数を取得 |
| `dshFollowups/call` | 対象別 | 統一 RPC ゲートウェイディスパッチャ |

</details>
