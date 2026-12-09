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
  <a href="src/core/suggestions.ts"><img alt="Follow-ups >=3" src="https://img.shields.io/badge/followups-%E2%89%A53_vertical-3A7BE0?style=flat-square&labelColor=24292F" /></a>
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

面向 **DeepSeek Harness (DSH)** 的**回复后智能后续建议插件**。每当助手完成一轮回复后，直接在原生消息操作栏正下方以**竖排列表**呈现 3–5 条贴合上下文的后续追问建议——点击即可填入底部输入框草稿而**不自动发送**，由你自由编辑或按住 `Shift` 追加后再发出；默认采用模型优先生成与 8 语言本地启发式兜底，并原生融入 **设置 → 后续建议**，零斜杠命令占用、零自定义会话事件。

<p align="center">
  <img alt="后续建议界面预览" src="docs/preview.zh.svg" width="100%" />
</p>

> **设计边界与致谢**：插件坚持零自定义会话事件类型与最小侵入原则——所有配置融入客户端原生「设置 → 后续建议」页（复用官方 `@deepseek-ai/dsh-client-ui-primitives` 原语，不额外占用左侧边栏页面，不注册斜杠命令），生成结果保存在独立本地 LRU 磁盘缓存（最多 200 回合），卸载即完整回收全部插槽与监听注册。完整依赖归属见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSE](LICENSE)。

<img alt="01" src=".github/assets/route-01.svg" width="100%" />

## 核心架构

| 层级 | 核心组件 | 职责说明 |
| --- | --- | --- |
| **建议生成与解析引擎** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | 自动识别 8 种对话语言，构造轻量上下文提示词，解析/清洗/去重模型输出，并在超时、离线或返回不足时以本地启发式规则稳定补足至 3–5 条去重建议 |
| **宿主预热与本地缓存** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | 监听 `turn/end` 后异步非阻塞预热建议，按回合去重并发请求并屏蔽推理过程文本；独立维护 `~/.dsh/dsh-followups/cache.json`（200 回合 LRU 淘汰），零自定义会话事件 |
| **Typert RPC 网关** | `src/host/rpc.ts` + `src/client/rpc.ts` | 暴露 `dshFollowups` 命名空间 RPC（读取/更新设置、获取与重新生成回合建议、在线预览、清空缓存与状态查询），写操作严格校验 owner 权限 |
| **竖排建议栏与原生设置** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | 挂载至 `conversation.chat.turnTail`（`order: 20`）紧贴操作栏下方竖排展示，调用原生 `inputActions.setDraft` / `persistDraft` 填入草稿并聚焦末尾（绝不自动提交），设置页完全复用官方 UI 原语 |

<img alt="02" src=".github/assets/route-02.svg" width="100%" />

## 安装与使用

### 运行要求

| 依赖 | 要求 | 说明 |
| --- | --- | --- |
| <img alt="DSH" src=".github/assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | 同时兼容 CLI、Web 与 Desktop 客户端 |
| Node.js | `>= 24.0.0` | 原生 ESM 运行时与打包构建 |
| 零额外运行期依赖 | — | 离线 `.tgz` 安装零外部 npm 依赖，模型不可用时自动无缝回退本地生成 |

### 安装插件

可直接从 [Releases](https://github.com/DDNdles/dsh-followups/releases) 下载最新 `dsh-followups-0.1.3.tgz`，或从源码自行构建打包：

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**方式一：CLI / Web profile 安装**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**方式二：Desktop 客户端安装**

在客户端 **设置 → 插件 → 从文件安装** 中选择 `.tgz` 包，或在客户端退出后使用内置 CLI 安装并重启：

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

安装重启后即刻自动生效：
1. 在任意对话中等待助手完成回复，原生消息操作栏正下方会自动以竖排方式出现 3–5 条后续追问建议，点击即填入输入框草稿（按住 `Shift` 点击可追加到现有草稿），由你确认后再发送。
2. 在 **设置 → 后续建议** 中可随时调整开关、生成方式（模型生成 / 本地规则 / 关闭）、建议数量（3–5）、显示范围（仅最新回复 / 所有回复）、点击行为、建议语言、自定义模型与在线预览沙盒。

<img alt="03" src=".github/assets/route-03.svg" width="100%" />

## 能力与界面

| 界面 / 能力 | 位置 | 特性说明 |
| --- | --- | --- |
| **竖排后续建议栏** | 原生消息操作栏正下方 | 通过 `conversation.chat.turnTail`（`order: 20`）原生落位，每条建议独立成行竖排展示，支持一键重新生成（`↻`）与隐藏当前回合（`×`） |
| **点击填入，不自动发送** | 对话底部输入框 | 通过 DSH 原生 `inputActions.setDraft` 与 `persistDraft` 写入草稿并自动聚焦至光标末尾，绝不调用提交接口；支持设置「替换草稿 / 追加」与 `Shift` 临时追加 |
| **模型优先 + 本地兜底** | 宿主异步预热引擎 | 默认复用当前会话模型异步生成，也可指定独立供应商、模型与自定义指引；超时、异常或返回不足 3 条时自动用本地启发式规则补齐，始终保证 `≥ 3` 条去重建议 |
| **8 语言自适应** | 自动检测 / 跟随界面语言 | 支持简体中文、English、日本語、Deutsch、Español、Français、Português、Русский 八种界面与生成语言，并可按需切换跟随对话或界面语言 |
| **原生设置与在线预览** | 设置 → 后续建议 | 复用 `@deepseek-ai/dsh-client-ui-primitives` 控件；内置建议预览沙盒，粘贴样例回复即可试生成并测试点击填入预览草稿 |
| **零侵入本地缓存** | `~/.dsh/dsh-followups/` | 不写入任何自定义会话事件；最近 200 个已完成回合按 LRU 策略落盘缓存，切回历史对话秒级展示，设置页支持查看计数与一键清空 |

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
│   ├── core/                     # 纯领域引擎：8 语言检测、提示词构建、模型输出解析去重与本地启发式补全
│   ├── host/                     # Cordis 插件入口、turn/end 异步预热、200 回合 LRU 磁盘缓存与 Typert RPC
│   └── client/                   # 竖排建议栏、原生草稿写入与聚焦、8 语言字典加载与原生设置页
├── locale/                       # 8 门 DSH 界面语言包与插件元数据（zh / en / ja / de / es / fr / pt / ru）
├── docs/                         # DSH 插件详情页文档与矢量预览图（DETAIL.zh.md / DETAIL.md / preview*.svg）
├── scripts/                      # build / verify / verify-profile
└── tests/                        # 3 个测试套件（核心引擎 + 宿主服务与真实 Typert 网关 + 客户端竖排 UI 与多语言校验）
```

<details>
<summary>展开查看 dshFollowups Typert RPC 接口一览</summary>

| 接口 | 权限 | 作用 |
| --- | --- | --- |
| `dshFollowups/settings` | 读取 | 返回当前插件持久化设置 |
| `dshFollowups/updateSettings` | Owner | 更新设置（开关、模式、条数 3–5、范围、点击行为、语言、模型覆盖等）并按需刷新缓存 |
| `dshFollowups/getForTurn` | 读取 | 获取指定已完成回合的 3–5 条建议（命中缓存或复用进行中的预热请求） |
| `dshFollowups/regenerate` | Owner | 忽略旧缓存并以更高温度重新生成指定回合建议，自动避开上一批重复项 |
| `dshFollowups/preview` | 读取 | 为设置页沙盒中的示例回复实时生成建议（不写入持久化缓存） |
| `dshFollowups/clearCache` | Owner | 清空本地磁盘上的全部建议缓存并返回清理条数 |
| `dshFollowups/status` | 读取 | 返回当前启用状态、设置快照、缓存计数与进行中任务数 |
| `dshFollowups/call` | 按目标接口 | 供客户端通过统一 RPC 网关转发调用上述方法 |

</details>
