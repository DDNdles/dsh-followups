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
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <strong>Русский</strong>
</p>
<p>
  <a href="#архитектура">01 Архитектура</a> &nbsp;&nbsp;
  <a href="#установка-и-использование">02 Установка и использование</a> &nbsp;&nbsp;
  <a href="#возможности-и-интерфейс">03 Возможности и интерфейс</a> &nbsp;&nbsp;
  <a href="#интеграция">04 Интеграция</a> &nbsp;&nbsp;
  <a href="#структура-репозитория">05 Структура репозитория</a>
</p>
</div>

**dsh-followups** добавляет к завершённым ответам DeepSeek Harness от 3 до 5 подсказок для продолжения разговора. Они появляются под стандартными действиями ответа. Нажмите на подсказку, чтобы заполнить черновик, или удерживайте Shift, чтобы добавить текст в конец. Вы сами решаете, когда отправлять черновик.

<p align="center">
  <img alt="Подсказки, черновик и встроенные настройки" src="../../docs/preview.svg" width="100%" />
</p>

> **Область действия**. Подсказки появляются после завершённых ответов ассистента. Плагин хранит их в отдельном дисковом кэше и не записывает собственных событий сеанса. Предпросмотр использует отдельный черновик.

[Подробнее о плагине](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Архитектура

| Уровень | Компоненты | Назначение |
| --- | --- | --- |
| **Генерация** | `src/core/` | Составляет запрос из контекста, разбирает результат модели, устраняет повторы и дополняет список локальными подсказками. |
| **Хост и кэш** | `src/host/` | Генерирует подсказки в фоне, обрабатывает тайм-ауты и хранит на диске до 200 недавно использованных ходов. |
| **Клиент и настройки** | `src/client/` | Показывает подсказки в стандартной области в конце ответа и связывает их с полем ввода и настройками. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Установка и использование

### Требования

| Зависимость | Версия | Примечания |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Профили Web, Desktop и CLI |
| Node.js | `>= 24.0.0` | Среда ESM и инструменты сборки |

### Установка плагина

Соберите архив из исходников, затем установите его в профиль Web или Desktop.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Вариант 1 · CLI / Профиль Web**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Вариант 2 · Приложение Desktop**

Выберите `.tgz` в меню **Настройки → Плагины → Установить из файла**. Можно также закрыть приложение, выполнить установку через встроенный CLI и запустить приложение снова.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Возможности и интерфейс

| Возможность | Расположение | Описание |
| --- | --- | --- |
| Подсказки | Под действиями ответа (p1) | По умолчанию отображаются под последним завершённым ответом. Можно включить все ответы, обновить или скрыть подсказки. |
| Вставка в черновик | Поле ввода разговора | В зависимости от настроек заменяет черновик или дописывает текст. Нажатие с Shift добавляет текст в конец. Отправку выполняете вы. |
| Модель и локальные правила | Настройки → Предложения для продолжения | По умолчанию используется модель сеанса. При сбоях, тайм-аутах и нехватке подсказок помогают локальные правила на восьми языках. |
| Предпросмотр | Настройки → Предложения для продолжения | Вставьте пример ответа и сгенерируйте подсказки. Нажатие переносит подсказку в отдельный пробный черновик. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Интеграция

- **Выбор модели**. Локальный режим обходится без вызова модели. Для режима модели доступны модель сеанса либо отдельные поставщик и модель.
- **Встроенный интерфейс**. Панель использует стандартную область DSH, а настройки — официальные компоненты. Копирование, оценка, отправка ссылки и статистика использования остаются доступны.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Структура репозитория

```text
dsh-followups/
├── src/
│   ├── core/  # Запросы, разбор и локальная генерация
│   ├── host/  # Хост Cordis, модель, кэш, команды и RPC
│   └── client/  # Панель, поле ввода и настройки
├── locale/  # Восемь языков интерфейса
├── docs/  # Описание и схемы интерфейса
├── scripts/  # Сборка и проверка
└── tests/  # Тесты ядра, хоста и клиента
```

<details>
<summary>Справочник команд и RPC</summary>

| Команда / метод | Назначение |
| --- | --- |
| `/followups status` | Показывает настройки и состояние кэша. |
| `/followups refresh` | Заново генерирует подсказки для последнего завершённого ответа. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Включает или выключает подсказки либо задаёт режим генерации. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Задаёт число подсказок и область показа. |
| `/followups clear` | Очищает кэш подсказок. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Читает или обновляет настройки. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Читает или обновляет подсказки для указанного хода. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Генерирует предпросмотр, очищает кэш или читает состояние. |
| `dshFollowups/call` | Вызывает метод через шлюз RPC. |

</details>
