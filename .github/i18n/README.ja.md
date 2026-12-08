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
  <strong>日本語</strong> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#コアアーキテクチャ">01 コアアーキテクチャ</a> &nbsp;&nbsp;
  <a href="#インストールと使い方">02 インストールと使い方</a> &nbsp;&nbsp;
  <a href="#機能とインターフェース">03 機能とインターフェース</a> &nbsp;&nbsp;
  <a href="#エコシステム連携">04 エコシステム連携</a> &nbsp;&nbsp;
  <a href="#リポジトリ構成">05 リポジトリ構成</a>
</p>
</div>

**dsh-followups** は、DeepSeek Harness の回答が完了すると、文脈に沿った次の質問候補を 3〜5 件表示します。候補は標準の回答アクションの直下にあり、クリックすると編集・送信できる下書きになります。Shift キーを押しながらクリックすると末尾に追加できます。

<p align="center">
  <img alt="質問候補、入力欄の下書き、設定画面" src="../../docs/preview.svg" width="100%" />
</p>

> **設計上の範囲**. 候補を表示するには、アシスタントの回答が完了している必要があります。独自のセッションイベントは書き込まず、候補は専用のディスクキャッシュに保存します。プレビューにも専用の下書きがあります。

[プラグインの詳細](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## コアアーキテクチャ

| レイヤー | 主要コンポーネント | 役割 |
| --- | --- | --- |
| **生成エンジン** | `src/core/` | 文脈からプロンプトを作成し、モデルの出力を解析して重複を除き、不足分をローカル生成で補います。 |
| **ホストとキャッシュ** | `src/host/` | 候補をバックグラウンドで生成し、タイムアウト時にはローカル生成へ切り替えます。最近使った最大 200 ターンをディスクに保持します。 |
| **クライアントと設定** | `src/client/` | 標準スロットに候補を表示し、入力欄や設定画面と連携します。 |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## インストールと使い方

### 動作環境

| 依存関係 | バージョン | 備考 |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Web・デスクトップ・CLI プロファイル |
| Node.js | `>= 24.0.0` | ESM ランタイムとビルドツール |

### プラグインのインストール

ソースからパッケージを作成し、Web またはデスクトップのプロファイルにインストールします。

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**方法 1 · CLI / Web プロファイル**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**方法 2 · デスクトップ**

**設定 → プラグイン → ファイルからインストール** で `.tgz` を選びます。同梱 CLI を使う場合はアプリを終了してから実行し、その後再起動します。

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## 機能とインターフェース

| 機能 | 場所 | 詳細 |
| --- | --- | --- |
| 次の質問候補 | 回答アクション（p1）の下 | 初期設定では最新の完了済み回答に表示されます。すべての回答に表示することもでき、候補の再生成と非表示に対応します。 |
| 下書きへの挿入 | 会話の入力欄 | 設定に応じて置き換えまたは追記します。Shift キーを押しながらクリックすると追記でき、送信は自分で行います。 |
| モデルとローカル生成 | 設定 → 次の質問候補 | 通常は会話のモデルを使用します。エラーやタイムアウト時、または候補が足りない場合は、8 言語対応のローカルルールで補います。 |
| 候補のプレビュー | 設定 → 次の質問候補 | 回答例で候補を生成できます。クリックした候補はプレビュー専用の下書きに入ります。 |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## エコシステム連携

- **モデル設定**. ローカルモードはモデルを呼び出しません。モデルモードでは、会話のモデルまたは候補専用のプロバイダーとモデルを選べます。
- **標準 UI**. 候補は回答末尾の標準スロットを使い、設定は公式コンポーネントを使います。コピー、評価、共有、使用量の操作も利用できます。

<img alt="05" src="../assets/route-05.svg" width="100%" />

## リポジトリ構成

```text
dsh-followups/
├── src/
│   ├── core/  # プロンプト、解析、ローカル生成
│   ├── host/  # Cordis ホスト、モデル、キャッシュ、コマンド、RPC
│   └── client/  # 候補バー、入力欄、設定
├── locale/  # 8 言語の UI 翻訳
├── docs/  # 詳細文書と UI 図
├── scripts/  # ビルドと検証
└── tests/  # コア・ホスト・クライアントのテスト
```

<details>
<summary>コマンドと RPC の一覧</summary>

| コマンド / エンドポイント | 機能 |
| --- | --- |
| `/followups status` | 設定とキャッシュの状態を表示します。 |
| `/followups refresh` | 最新の完了済み回答の候補を再生成します。 |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | 候補を有効化・無効化し、生成モードを選びます。 |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | 候補の件数と表示範囲を設定します。 |
| `/followups clear` | 候補のキャッシュを消去します。 |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | 設定を取得または更新します。 |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | 指定ターンの候補を取得または再生成します。 |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | プレビュー生成、キャッシュ消去、動作状態の取得を行います。 |
| `dshFollowups/call` | RPC ゲートウェイからエンドポイントを呼び出します。 |

</details>
