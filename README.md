<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/hero.svg" />
  <img alt="dsh-followups" src=".github/assets/hero.svg" width="100%" />
</picture>
<p>
  <a href="LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/license-Apache_2.0-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="package.json"><img alt="Node >=24" src="https://img.shields.io/badge/node-%E2%89%A524-3A7BE0?style=flat-square&labelColor=24292F&logo=node.js&logoColor=white" /></a>
  <a href="package.json"><img alt="DSH 0.2.x" src="https://img.shields.io/badge/dsh-0.2.x-3A7BE0?style=flat-square&labelColor=24292F" /></a>
  <a href="src/host/service.ts"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-3A7BE0?style=flat-square&labelColor=24292F&logo=typescript&logoColor=white" /></a>
  <a href="src/core/parser.ts"><img alt="Follow-ups 3 vertical" src="https://img.shields.io/badge/followups-3_vertical-3A7BE0?style=flat-square&labelColor=24292F" /></a>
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

面向 **DeepSeek Harness (DSH)** 的**回复后智能后续建议插件**。每当助手完成一轮回复后，直接在原生消息操作栏正下方以**竖排列表**呈现 3 条由当前会话模型生成的后续追问建议——点击即可填入底部输入框草稿而**不自动发送**，由你自由编辑或按住 `Shift` 追加后再发出；开箱即用默认配置，零设置页、零斜杠命令、零本地模板回退、零自定义会话事件。

<p align="center">
  <img alt="后续建议界面预览" src="docs/preview.zh.svg" width="100%" />
</p>

> **设计边界与致谢**：插件坚持零配置负担与最小侵入原则——固定采用默认配置（仅最新回复、当前会话模型直出 3 条建议、12s 超时、点击替换草稿、按住 `Shift` 追加），不注册独立设置页、侧边栏或斜杠命令，不做本地模板回退或凑数，生成结果缓存在独立本地 LRU 磁盘缓存（最多 200 回合），卸载即完整回收全部插槽与监听注册。完整依赖归属见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE](LICENSE)。

<img alt="01" src=".github/assets/route-01.svg" width="100%" />

## 核心架构

| 层级 | 核心组件 | 职责说明 |
| --- | --- | --- |
| **提示词与严格解析** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | 构造轻量上下文提示词，要求模型按对话原语言返回 3 条去重 JSON 建议；严格校验结果数量与格式，不混入任何本地模板回退 |
| **宿主预热与本地缓存** | `src/host/service.ts` + `cache.ts` + `session.ts` | 监听 `turn/end` 后异步非阻塞预热建议，复用当前会话模型（或默认模型），屏蔽推理过程文本并按回合去重并发；独立维护 `~/.dsh/dsh-followups/cache.json`（200 回合 LRU） |
| **Typert RPC 网关** | `src/host/rpc.ts` + `src/client/rpc.ts` | 仅暴露 `dshFollowups/getForTurn`、`dshFollowups/regenerate` 与统一分发 `call`，校验 owner 交互权限 |
| **竖排建议栏** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | 挂载至 `conversation.chat.turnTail`（`order: 20`）紧贴操作栏下方竖排展示，调用原生 `inputActions.setDraft` / `persistDraft` 填入草稿并聚焦末尾（绝不自动提交） |

<img alt="02" src=".github/assets/route-02.svg" width="100%" />

## 安装与使用

### 运行要求

| 依赖 | 要求 | 说明 |
| --- | --- | --- |
| <img alt="DSH" src=".github/assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | 同时兼容 CLI、Web 与 Desktop 客户端 |
| Node.js | `>= 24.0.0` | 原生 ESM 运行时与打包构建 |
| 零额外运行期依赖 | — | 离线 `.tgz` 安装零外部 npm 依赖，直接复用当前会话已配置的模型 |

### 安装插件

可直接从 [Releases](https://github.com/DDNdles/dsh-followups/releases) 下载最新 `dsh-followups-0.1.4.tgz`，或从源码自行构建打包：

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**方式一：CLI / Web profile 安装**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.4.tgz
node scripts/verify-profile.mjs --profile web
```

**方式二：Desktop 客户端安装**

在客户端 **设置 → 插件 → 从文件安装** 中选择 `.tgz` 包，或在客户端退出后使用内置 CLI 安装并重启：

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.4.tgz"
node scripts/verify-profile.mjs --profile desktop
```

安装重启后即刻自动生效，无需任何额外配置：
- 在任意对话中等待助手完成回复，原生消息操作栏正下方会自动以竖排方式出现 3 条后续追问建议。
- 单击任意建议即可填入底部输入框草稿（按住 `Shift` 点击可追加到现有草稿），由你确认后再发送；点击右上角 `↻` 可重新生成并避开旧建议，点击 `×` 可隐藏当前回合。

<img alt="03" src=".github/assets/route-03.svg" width="100%" />

## 能力与界面

| 界面 / 能力 | 位置 | 特性说明 |
| --- | --- | --- |
| **竖排后续建议栏** | 原生消息操作栏正下方 | 通过 `conversation.chat.turnTail`（`order: 20`）原生落位，3 条建议独立成行竖排展示，支持一键重新生成（`↻`）与隐藏当前回合（`×`） |
| **点击填入，不自动发送** | 对话底部输入框 | 通过 DSH 原生 `inputActions.setDraft` 与 `persistDraft` 写入草稿并自动聚焦至光标末尾，绝不调用提交接口；按住 `Shift` 点击可追加到现有草稿 |
| **当前会话模型直出** | 宿主异步预热引擎 | 默认复用当前会话模型异步预热，自动跟随对话原语言；不做模板回退或凑数，若模型请求失败则直接提示并可一键重试 |
| **8 门界面语言** | 自动跟随 DSH 界面语言 | 内置简体中文、English、日本語、Deutsch、Español、Français、Português、Русский 界面文案与插件元数据 |
| **零侵入本地缓存** | `~/.dsh/dsh-followups/cache.json` | 不写入任何自定义会话事件；最近 200 个已完成回合按 LRU 策略落盘缓存，切回历史对话秒级展示 |

<img alt="04" src=".github/assets/route-04.svg" width="100%" />

## 生态联动

`dsh-followups` 与 DSH 全部原生消息操作及社区插件（如 [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch)、[`dsh-share`](https://github.com/DDNdles/dsh-share)、[`dsh-usage`](https://github.com/DDNdles/dsh-usage)、[`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail)）**无缝协同**：

- **零冲突挂载于消息操作栏下方**：依托 `conversation.chat.turnTail` 的原生顺序编排，原生复制、赞踩、分享、用量统计、时间戳以及工具确认卡片均保持原位与原交互不受任何影响。
- **纯净会话日志与安全隔离**：仅在 `turn/end` 且回复正常完成时触发生成，绝不向 Session 日志追加自定义事件类型，不会影响 `dsh-share` 导出导入、压缩恢复或跨端同步；卸载插件后即刻无痕还原。

<img alt="05" src=".github/assets/route-05.svg" width="100%" />

## 仓库结构

```text
dsh-followups/
├── src/
│   ├── core/                     # 提示词构建与严格 JSON 解析（types / prompt / parser）
│   ├── host/                     # Cordis 插件入口、turn/end 异步预热、200 回合 LRU 缓存与 Typert RPC
│   └── client/                   # 竖排建议栏、原生草稿写入与聚焦、8 门界面语言字典加载
├── locale/                       # 8 门 DSH 界面语言包与插件元数据（zh / en / ja / de / es / fr / pt / ru）
├── docs/                         # DSH 插件详情页文档与矢量预览图（DETAIL.zh.md / DETAIL.md / preview*.svg）
├── scripts/                      # build / verify / verify-profile
└── tests/                        # 3 个测试套件（核心解析 + 宿主服务与真实 Typert 网关 + 客户端竖排 UI）
```

<details>
<summary>展开查看 dshFollowups Typert RPC 接口一览</summary>

| 接口 | 权限 | 作用 |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | 获取指定已完成回合的 3 条建议（命中缓存或复用进行中的预热请求） |
| `dshFollowups/regenerate` | Owner | 忽略旧缓存并以更高温度重新生成指定回合建议，自动避开上一批建议 |
| `dshFollowups/call` | Owner | 供客户端通过统一 RPC 网关转发调用上述方法 |

</details>
