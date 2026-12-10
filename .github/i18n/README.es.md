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
  <strong>Español</strong> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#arquitectura">01 Arquitectura</a> &nbsp;&nbsp;
  <a href="#instalación-y-uso">02 Instalación</a> &nbsp;&nbsp;
  <a href="#capacidades-e-interfaz">03 Capacidades</a> &nbsp;&nbsp;
  <a href="#ecosistema">04 Ecosistema</a> &nbsp;&nbsp;
  <a href="#estructura">05 Estructura</a>
</p>
</div>

Un **plugin de sugerencias posteriores a la respuesta** para **DeepSeek Harness (DSH)**. Tras cada respuesta completada, `dsh-followups` muestra **3 sugerencias contextuales apiladas verticalmente** generadas por el modelo activo justo debajo de la barra de acciones; haz clic para rellenar el borrador **sin enviar automáticamente** (`Mayús`+clic añade al final). Listo para usar con valores fijos: sin página de ajustes, sin comandos de barra, sin respaldo de plantillas locales y sin eventos de sesión personalizados.

<p align="center">
  <img alt="Vista previa de dsh-followups" src="../../docs/preview.svg" width="100%" />
</p>

> **Límites de diseño y atribución**: Configuración fija lista para usar (solo última respuesta, 3 sugerencias del modelo activo, tiempo límite de 12 s, clic sustituye el borrador), sin pantalla de ajustes ni respaldo heurístico, caché LRU local de hasta 200 turnos. Consulta [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) y [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitectura

| Capa | Módulos | Responsabilidad |
| --- | --- | --- |
| **Prompt y análisis estricto** | `src/core/prompt.ts` + `parser.ts` + `types.ts` | Solicita 3 sugerencias JSON en el idioma de la conversación y valida estrictamente sin plantillas de respaldo |
| **Precalentamiento y caché** | `src/host/service.ts` + `cache.ts` + `session.ts` | Precalienta tras `turn/end` con el modelo activo y guarda hasta 200 turnos en `~/.dsh/dsh-followups/cache.json` |
| **Puerta Typert RPC** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expone solo `dshFollowups/getForTurn`, `regenerate` y `call` con verificación de propietario |
| **Barra vertical** | `src/client/FollowUpBar.tsx` + `composer.ts` + `turn.ts` | Se monta en `conversation.chat.turnTail` (`order: 20`) y rellena el borrador sin enviar |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalación y uso

Descarga `dsh-followups-0.1.7.tgz` desde [Releases](https://github.com/DDNdles/dsh-followups/releases) o compila desde el código fuente:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.7.tgz
node scripts/verify-profile.mjs --profile web
```

Cliente Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.7.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Capacidades e interfaz

- **Lista vertical bajo las acciones**: 3 filas limpias sin bordes en texto gris discreto justo debajo de las acciones.
- **Clic al borrador sin enviar**: Coloca el cursor al final; `Mayús`+clic añade al borrador existente.
- **Generación directa por modelo**: Sin relleno con plantillas locales; los errores permiten reintentar directamente.
- **8 idiomas de interfaz**: `zh`, `en`, `ja`, `de`, `es`, `fr`, `pt`, `ru`.

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Ecosistema

Coexiste sin conflictos con [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) y [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail), sin añadir eventos personalizados al historial.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estructura

```text
dsh-followups/
├── src/core/       # Prompt compacto y parser JSON estricto (types / prompt / parser)
├── src/host/       # Entrada Cordis, precalentamiento turn/end, caché LRU y Typert RPC
├── src/client/     # Barra vertical, inserción de borrador y cargador de 8 idiomas
├── locale/         # 8 diccionarios de interfaz y metadatos
├── docs/           # Documentación de detalle y vistas previas SVG
├── scripts/        # build / verify / verify-profile
└── tests/          # 3 suites de pruebas (core + host/Typert + cliente)
```

<details>
<summary>Ver endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Acceso | Función |
| --- | --- | --- |
| `dshFollowups/getForTurn` | Owner | Obtiene 3 sugerencias para un turno completado |
| `dshFollowups/regenerate` | Owner | Ignora la caché y regenera evitando sugerencias anteriores |
| `dshFollowups/call` | Owner | Despachador RPC unificado |

</details>
