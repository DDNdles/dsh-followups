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
  <strong>Español</strong> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#arquitectura">01 Arquitectura</a> &nbsp;&nbsp;
  <a href="#instalación-y-uso">02 Instalación</a> &nbsp;&nbsp;
  <a href="#capacidades-e-interfaz">03 Capacidades</a> &nbsp;&nbsp;
  <a href="#integración-con-el-ecosistema">04 Integración</a> &nbsp;&nbsp;
  <a href="#estructura-del-repositorio">05 Repositorio</a>
</p>
</div>

**Sugerencias contextuales apiladas verticalmente debajo de las respuestas completadas para DeepSeek Harness (DSH).** Tras cada respuesta completada del asistente, `dsh-followups` muestra de 3 a 5 sugerencias contextuales en formato vertical justo debajo de la barra nativa de acciones; al hacer clic, el texto se inserta en el borrador del cuadro de entrada **sin enviarse automáticamente** (mantén `Shift` para añadir al final). Incluye generación por modelo con respaldo local en 8 idiomas e integración nativa en **Ajustes → Sugerencias para continuar**, sin comandos de barra ni eventos personalizados de sesión.

<p align="center">
  <img alt="Vista previa de sugerencias para continuar" src="../../docs/preview.svg" width="100%" />
</p>

> **Alcance y créditos**: Cero eventos personalizados de sesión, cero páginas adicionales en la barra lateral y cero comandos de barra: todos los controles viven en **Ajustes → Sugerencias para continuar** usando `@deepseek-ai/dsh-client-ui-primitives`. Los resultados se guardan en una caché local LRU de hasta 200 turnos. Consulta [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) y [LICENSE](../../LICENSE).

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitectura

| Capa | Componentes principales | Responsabilidad |
| --- | --- | --- |
| **Motor de generación y análisis** | `src/core/prompt.ts` + `parser.ts` + `heuristic.ts` + `language.ts` | Detecta 8 idiomas, construye prompts ligeros, limpia y deduplica respuestas del modelo y garantiza 3–5 sugerencias únicas con respaldo local |
| **Precarga en host y caché** | `src/host/service.ts` + `cache.ts` + `session.ts` + `settings.ts` | Precarga de forma asíncrona en `turn/end`, unifica solicitudes concurrentes y guarda hasta 200 turnos LRU en `~/.dsh/dsh-followups/cache.json` |
| **Pasarela RPC Typert** | `src/host/rpc.ts` + `src/client/rpc.ts` | Expone el espacio de nombres `dshFollowups` con verificación de permisos de propietario para escrituras |
| **Lista vertical y ajustes nativos** | `src/client/FollowUpBar.tsx` + `composer.ts` + `settings.tsx` | Monta la lista vertical en `conversation.chat.turnTail` (`order: 20`) e inserta el borrador mediante `inputActions.setDraft` / `persistDraft` sin enviar |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalación y uso

### Requisitos

| Dependencia | Requisito | Notas |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" height="16" align="absmiddle" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Compatible con CLI, Web y Desktop |
| Node.js | `>= 24.0.0` | Runtime ESM nativo y herramientas de compilación |
| Sin dependencias externas en ejecución | — | Paquete `.tgz` autónomo con respaldo local automático sin conexión |

### Instalación

Descarga `dsh-followups-0.1.3.tgz` desde [Releases](https://github.com/DDNdles/dsh-followups/releases) o compila desde el código fuente:

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm install
node scripts/verify.mjs
npm pack --pack-destination ~/.dsh/plugin-cache
```

**Opción 1: Perfil CLI / Web**

```bash
dsh plugin --profile web add ~/.dsh/plugin-cache/dsh-followups-0.1.3.tgz
node scripts/verify-profile.mjs --profile web
```

**Opción 2: Cliente Desktop**

Selecciona el archivo `.tgz` en **Ajustes → Plugins → Instalar desde archivo** o usa la CLI integrada tras cerrar Desktop:

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.3.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Capacidades e interfaz

| Capacidad / Interfaz | Ubicación | Detalles |
| --- | --- | --- |
| **Lista vertical de sugerencias** | Debajo de la barra de acciones | Montada en `conversation.chat.turnTail` (`order: 20`), cada sugerencia en su propia fila con regenerar (`↻`) y ocultar (`×`) |
| **Clic al borrador sin envío** | Cuadro de entrada | Usa `inputActions.setDraft` / `persistDraft` y coloca el cursor al final sin enviar; `Shift`+clic añade al borrador |
| **Modelo + respaldo local** | Motor en segundo plano | Usa el modelo activo o personalizado y recurre a generación local en 8 idiomas ante errores o tiempos agotados |
| **Ajustes nativos y vista previa** | Ajustes → Sugerencias para continuar | Modo, cantidad (3–5), alcance, acción al clic, idioma, modelo personalizado, caché y sandbox de prueba |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Integración con el ecosistema

Funciona de forma fluida junto a [`dsh-toolsearch`](https://github.com/DDNdles/dsh-toolsearch), [`dsh-share`](https://github.com/DDNdles/dsh-share), [`dsh-usage`](https://github.com/DDNdles/dsh-usage) y [`dsh-turn-rail`](https://github.com/DDNdles/dsh-turn-rail):

- **Ubicación sin conflictos**: Conserva intactas las acciones nativas de copiar, valorar, compartir y ver uso.
- **Registros de sesión estándar**: No añade eventos personalizados, manteniendo compatibilidad total con exportación y compactación.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estructura del repositorio

```text
dsh-followups/
├── src/
│   ├── core/                     # Detección de 8 idiomas, prompts, analizador y heurística local
│   ├── host/                     # Host Cordis, precarga en turn/end, caché LRU de 200 turnos y RPC Typert
│   └── client/                   # Barra vertical de sugerencias, inserción de borrador y ajustes nativos
├── locale/                       # 8 paquetes de idioma y metadatos del plugin
├── docs/                         # Documentación de detalle y vistas previas SVG
├── scripts/                      # build / verify / verify-profile
└── tests/                        # Pruebas de núcleo, servicio/RPC y cliente UI
```

<details>
<summary>Ver endpoints Typert RPC de dshFollowups</summary>

| Endpoint | Acceso | Propósito |
| --- | --- | --- |
| `dshFollowups/settings` | Lectura | Devuelve los ajustes actuales |
| `dshFollowups/updateSettings` | Owner | Actualiza ajustes y reinicia la caché cuando cambian parámetros de generación |
| `dshFollowups/getForTurn` | Lectura | Obtiene 3–5 sugerencias para un turno completado |
| `dshFollowups/regenerate` | Owner | Regenera sugerencias ignorando la caché |
| `dshFollowups/preview` | Lectura | Genera sugerencias de prueba sin guardarlas en caché |
| `dshFollowups/clearCache` | Owner | Vacía por completo la caché local de sugerencias |
| `dshFollowups/status` | Lectura | Devuelve estado activo, ajustes, tamaño de caché y tareas en curso |
| `dshFollowups/call` | Según destino | Despachador unificado de la pasarela RPC |

</details>
