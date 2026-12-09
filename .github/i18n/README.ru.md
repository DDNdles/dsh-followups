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
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <strong>Русский</strong>
</p>
<p>
  <a href="#архитектура">01 Архитектура</a> &nbsp;&nbsp;
  <a href="#установка-и-использование">02 Установка</a> &nbsp;&nbsp;
  <a href="#возможности-и-интерфейс">03 Возможности</a> &nbsp;&nbsp;
  <a href="#интеграция-с-экосистемой">04 Интеграция</a> &nbsp;&nbsp;
  <a href="#структура-репозитория">05 Репозиторий</a>
</p>
</div>

**Контекстные предложения для продолжения диалога вертикальным списком под завершёнными ответами для DeepSeek Harness (DSH).** После каждого завершённого ответа ассистента `dsh-followups` показывает 3–5 контекстных вариантов вертикальным списком прямо под штатной панелью действий; клик вставляет текст в черновик поля ввода **без автоматической отправки** (`Shift`+клик добавляет в конец). Поддерживается генерация моделью с локальным резервом на 8 языках и встроенный раздел **Настройки → Предложения для продолжения** — без слэш-команд и пользовательских событий сессии.

<p align="center">
  <img alt="Предпросмотр предложений для продолжения" src="../../docs/preview.svg" width="100%" />
</p>

> **Границы дизайна и атрибуция**: Ноль пользовательских событий сессии, ноль лишних вкладок боковой панели и ноль слэш-команд — все параметры находятся в **Настройки → Предложения для продолжения** на базе официальных `@deepseek-ai/dsh-client-ui-primitives`. Результаты хранятся в локальном LRU-кэше (до 200 ходов). Подробности в [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) и [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Архитектура

| Слой | Ключевые модули | Назначение |
| --- | --- | --- |
| **Движок генерации и разбора** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Определяет 8 языков, формирует компактные промпты, очищает и дедуплицирует ответ модели и гарантирует 3–5 уникальных предложений с локальным резервом |
| **Фоновый прогрев и кэш** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Асинхронно прогревает предложения по `turn/end`, объединяет параллельные запросы и хранит до 200 ходов LRU в `~/.dsh/dsh-followups/cache.json` |
| **Шлюз Typert RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Предоставляет пространство имён `dshFollowups` с проверкой прав владельца для операций записи |
| **Вертикальная панель и настройки** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | Монтируется вертикальным списком в `conversation.chat.turnTail` (`order: 20`) и вставляет черновик через `inputActions.setDraft` / `persistDraft` без отправки |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Установка и использование

### Требования

| Зависимость | Требование | Примечание |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Совместимо с CLI, Web и Desktop |
| Node.js | `>= 24.0.0` | Нативный ESM и сборка |
| Без внешних runtime-зависимостей | — | Автономный `.tgz`-пакет с локальным резервом офлайн |

### Установка

Скачайте `dsh-followups-0.1.3.tgz` из [Releases](https://github.com/DDNdles/dsh-followups/releases) или соберите из исходников:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Вариант 1: Профиль CLI / Web**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Вариант 2: Desktop-клиент**

Выберите `.tgz` в **Настройки → Плагины → Установить из файла** или установите через встроенный CLI после закрытия Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Возможности и интерфейс

| Возможность / Элемент | Расположение | Описание |
| --- | --- | --- |
| **Вертикальный список предложений** | Под панелью действий | Монтируется в `conversation.chat.turnTail` (`order: 20`), каждый вариант на отдельной строке с кнопками обновить (`↻`) и скрыть (`×`) |
| **Вставка в черновик без отправки** | Поле ввода | Записывает через `inputActions.setDraft` / `persistDraft` и переводит курсор в конец без отправки; `Shift`+клик дописывает в конец |
| **Модель + локальный резерв** | Фоновый сервис | Использует текущую или заданную модель и автоматически дополняет локально на 8 языках при ошибке или таймауте |
| **Встроенные настройки и песочница** | Настройки → Предложения для продолжения | Режим, количество (3–5), охват, действие по клику, язык, своя модель, очистка кэша и предпросмотр |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Интеграция с экосистемой

Совместим с [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) и [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail):

- **Без конфликтов с панелью действий**: Штатные кнопки копирования, оценки, экспорта и расхода токенов остаются на месте.
- **Чистый журнал сессии**: Не добавляет пользовательских типов событий и не мешает экспорту, импорту и сжатию.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Структура репозитория

```text
dsh-followups/
├── src/
│   ├── core/                     # Определение 8 языков, промпты, парсер/дедупликация и локальные эвристики
│   ├── host/                     # Хост Cordis, прогрев по turn/end, LRU-кэш на 200 ходов и Typert RPC
│   └── client/                   # Вертикальная панель, вставка в черновик и встроенные настройки
├── locale/                       # 8 локализаций интерфейса и метаданные плагина
├── docs/                         # Карточки описания и векторные превью SVG
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Тесты ядра, хоста/RPC и клиентского UI
```

<details>
<summary>Показать эндпоинты Typert RPC для dshFollowups</summary>

| Эндпоинт | Доступ | Назначение |
| --- | --- | --- |
| `dshFollowups/settings` | Чтение | Возвращает сохранённые настройки |
| `dshFollowups/updateSettings` | Owner | Обновляет настройки и при необходимости сбрасывает кэш |
| `dshFollowups/getForTurn` | Чтение | Возвращает 3–5 предложений для завершённого хода |
| `dshFollowups/regenerate` | Owner | Перегенерирует предложения в обход кэша |
| `dshFollowups/preview` | Чтение | Генерирует предпросмотр для примера ответа без записи в кэш |
| `dshFollowups/clearCache` | Owner | Очищает локальный кэш предложений |
| `dshFollowups/status` | Чтение | Возвращает состояние, настройки, счётчик кэша и активные задачи |
| `dshFollowups/call` | По цели | Единый диспетчер шлюза RPC |

</details>
