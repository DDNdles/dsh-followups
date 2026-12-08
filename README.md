<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/hero.svg" />
  <img alt="dsh-followups" src=".github/assets/hero.svg" width="100%" />
</picture>
<p>
  <a href="LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="package.json"><img alt="Node ≥24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="package.json"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="docs/DETAIL.zh.md"><img alt="Suggestions ≥3" src="https://img.shields.io/badge/suggestions-%E2%89%A53-3A7BE0?style=flat-square&labelColor=24292F" /></a>
</p>
<p>
  <img alt="DeepSeek Harness" src=".github/assets/logo-dsh.png" width="22" height="22" align="absmiddle" />
  &nbsp;<strong>DeepSeek Harness</strong>
</p>
<p>
  <strong>简体中文</strong> ·
  <a href=".github/i18n/README.en.md">English</a> ·
  <a href=".github/i18n/README.ja.md">日本語</a> ·
  <a href=".github/i18n/README.de.md">Deutsch</a> ·
  <a href=".github/i18n/README.es.md">Español</a> ·
  <a href=".github/i18n/README.fr.md">Français</a> ·
  <a href=".github/i18n/README.pt.md">Português</a> ·
  <a href=".github/i18n/README.ru.md">Русский</a>
</p>
<p>
  <a href="#核心架构">01 核心架构</a> &nbsp;&nbsp;
  <a href="#安装与使用">02 安装与使用</a> &nbsp;&nbsp;
  <a href="#能力与界面">03 能力与界面</a> &nbsp;&nbsp;
  <a href="#生态联动">04 生态联动</a> &nbsp;&nbsp;
  <a href="#仓库结构">05 仓库结构</a>
</p>
</div>

**dsh-followups** 为 DeepSeek Harness 的已完成回复提供 3–5 条后续建议。建议紧贴原生消息操作栏，点击即可填入输入框，由你决定何时发送。按住 Shift 点击可追加到现有草稿。

<p align="center">
  <img alt="后续建议、输入框草稿与原生设置示意图" src="docs/preview.zh.svg" width="100%" />
</p>

> **设计边界**. 仅为有助手回复的已完成回合生成建议。插件零自定义会话事件。生成结果保存在独立的磁盘缓存中，预览使用独立草稿。

[查看插件详情](docs/DETAIL.zh.md)

<img alt="01" src=".github/assets/route-01.svg" width="100%" />

## 核心架构

| 层级 | 核心组件 | 职责 |
| --- | --- | --- |
| **生成引擎** | `src/core/` | 构建上下文提示词，解析和去重模型输出，并用本地规则补足 3–5 条建议。 |
| **宿主与缓存** | `src/host/` | 后台预生成，处理超时与回退，并将最近使用的最多 200 个回合保存在磁盘上。 |
| **客户端与设置** | `src/client/` | 通过原生回合尾部插槽显示建议，填充输入框草稿并提供原生设置页。 |

<img alt="02" src=".github/assets/route-02.svg" width="100%" />

## 安装与使用

### 运行要求

| 依赖 | 版本 | 说明 |
| --- | --- | --- |
| <img alt="DSH" src=".github/assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Web、桌面端与 CLI 配置 |
| Node.js | `>= 24.0.0` | ESM 运行时及构建工具 |

### 安装插件

从源码构建并打包，在 Web 或桌面端配置中使用生成的压缩包。

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**方式一 · CLI / Web 配置**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**方式二 · Desktop 客户端**

在 **设置 → 插件 → 从文件安装** 中选择 `.tgz`，也可退出桌面端后使用内置 CLI 安装，再重启客户端。

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src=".github/assets/route-03.svg" width="100%" />

## 能力与界面

| 界面 / 能力 | 位置 | 说明 |
| --- | --- | --- |
| 后续建议 | 消息操作栏（p1）下方 | 默认仅显示在最新的已完成回复下方，也可为所有已完成回复显示。支持重新生成或隐藏。 |
| 草稿填充 | 对话输入框 | 按设置替换或追加。按住 Shift 可直接追加，仍由你手动发送。 |
| 模型和本地规则 | 设置 → 后续建议 | 默认优先使用会话模型。生成出错、超时或结果不足时，本地规则会回退或补齐建议。支持 8 种语言。 |
| 建议预览 | 设置 → 后续建议 | 粘贴一段样例回复并生成。点击建议可填入独立的预览草稿。 |

<img alt="04" src=".github/assets/route-04.svg" width="100%" />

## 生态联动

- **对话与本地生成**. 本地模式可在不调用模型的情况下生成建议。模型模式使用会话的模型，亦可单独指定供应商和模型。
- **原生界面**. 建议使用 DSH 的回合尾部插槽，设置复用官方 UI 原语。原生复制、评价、分享和用量操作照常可用。

<img alt="05" src=".github/assets/route-05.svg" width="100%" />

## 仓库结构

```text
dsh-followups/
├── src/
│   ├── core/  # 提示词、解析与本地规则
│   ├── host/  # Cordis 宿主、模型生成、缓存、命令和 RPC
│   └── client/  # 建议栏、草稿接入和原生设置
├── locale/  # 8 种界面语言
├── docs/  # 插件详情与界面示意
├── scripts/  # 构建、检查和激活验证
└── tests/  # 核心、宿主与客户端测试
```

<details>
<summary>展开命令与 RPC 参考</summary>

| 命令 / 接口 | 作用 |
| --- | --- |
| `/followups status` | 查看开关、生成模式、显示范围和缓存状态。 |
| `/followups refresh` | 重新生成最近一条已完成回复的建议。 |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | 打开或关闭建议，或选择生成模式。 |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | 设置建议数量和显示范围。 |
| `/followups clear` | 清空建议缓存。 |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | 读取或更新设置。 |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | 读取或重新生成指定回合的建议。 |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | 生成设置页预览、清空缓存或读取运行状态。 |
| `dshFollowups/call` | 通过 RPC 网关转发指定接口和参数。 |

</details>
