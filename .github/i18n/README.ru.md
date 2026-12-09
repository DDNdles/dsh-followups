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
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <strong>Русский</strong>
</p>
<p>
  <a href="#архитектура">01 Архитектура</a> &nbsp;&nbsp;
  <a href="#установка-и-использование">02 Установка</a> &nbsp;&nbsp;
  <a href="#возможности">03 Возможности</a> &nbsp;&nbsp;
  <a href="#экосистема">04 Экосистема</a> &nbsp;&nbsp;
  <a href="#структура">05 Структура</a>
</p>
</div>

**Плагин контекстных предложений для продолжения диалога** в **DeepSeek Harness (DSH)**. После каждого завершённого ответа `dsh-followups` показывает **3 предложения от активной модели вертикальным списком** прямо под панелью действий; клик вставляет текст в черновик **без автоотправки** (`Shift`+клик добавляет в конец). Работает сразу с фиксированными значениями по умолчанию: без страницы настроек, без слэш-команд, без локальных шаблонов-заглушек и без пользовательских событий сессии.

<p align="center">
  <img alt="Предпросмотр dsh-followups" src="../../docs/preview.svg" width="100%" />
</p>

> **Границы дизайна и атрибуция**: Фиксированная конфигурация по умолчанию (только последний ответ, 3 предложения от активной модели, таймаут 12 с, клик заменяет черновик), без страницы настроек и локального резерва, локальный LRU-кэш до 200 ходов. Подробнее см. [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) и [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Архитектура

| Уровень | Модули | Назначение |
| --- | --- | --- |
| **Промпт и строгий парсер** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Запрашивает 3 JSON-предложения на языке диалога и строго проверяет ответ без подстановки шаблонов |
| **Предзагрузка и кэш** | `src/host/service.ts` + `cache.ts` + `session.ts` | Асинхронно запускается по `turn/end` через активную модель и хранит до 200 ходов в `~/.dsh/dsh-followups/cache.json` |
| **Шлюз Typert RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Предоставляет только `dshFollowups/getForTurn`, `regenerate` и `call` с проверкой прав владельца |
| **Вертикальная панель** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Монтируется в `conversation.chat.turnTail` (`order: 20`) и вставляет текст в черновик без отправки |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Установка и использование

Скачайте `dsh-followups-0.1.6.tgz` из [Releases](https://github.com/DDNdles/dsh-followups/releases) или соберите из исходников:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.6.tgz
node scripts/verify-profile.mjs --profile web
```

Клиент Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.6.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Возможности

- **Вертикальный список под панелью действий**: 3 аккуратные строки без рамок в приглушённом сером цвете сразу под действиями.
- **Вставка в черновик без отправки**: Курсор переходит в конец поля; `Shift`+клик добавляет к текущему черновику.
- **Прямая генерация моделью**: Без шаблонов-заглушек; при ошибке сразу предлагается повторить попытку.
- **8 языков интерфейса**: `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, `ru`.

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Экосистема

Работает без конфликтов с [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) и [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail), не добавляя собственных типов событий в журнал сессии.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Структура

```text
dsh-followups/
├── src/core/       # Сборка промпта и строгий JSON-парсер (types / prompt / parser)
├── src/host/       # Точка входа Cordis, предзагрузка turn/end, LRU-кэш и Typert RPC
├── src/client/     # Вертикальная панель, вставка в черновик и загрузчик 8 локалей
├── locale/         # 8 языковых словарей и метаданные плагина
├── docs/           # Документация и векторные превью SVG
├── scripts/        # build / verify / verify-profile
└── tests/          # 3 набора тестов (core + host/Typert + client)
```

<details>
<summary>Показать RPC-эндпоинты dshFollowups Typert</summary>

| Эндпоинт | Доступ | Назначение |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | Получить 3 предложения для завершённого хода |
| `dshFollowups/regenerate` | Owner | Сгенерировать новые предложения в обход кэша, избегая прошлых |
| `dshFollowups/call` | Owner | Единый RPC-диспетчер |

</details>
