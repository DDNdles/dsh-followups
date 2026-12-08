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
  <strong>Español</strong> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.pt.md">Português</a> ·
  <a href="README.ru.md">Русский</a>
</p>
<p>
  <a href="#arquitectura">01 Arquitectura</a> &nbsp;&nbsp;
  <a href="#instalación-y-uso">02 Instalación y uso</a> &nbsp;&nbsp;
  <a href="#funciones-e-interfaz">03 Funciones e interfaz</a> &nbsp;&nbsp;
  <a href="#integración">04 Integración</a> &nbsp;&nbsp;
  <a href="#estructura-del-repositorio">05 Estructura del repositorio</a>
</p>
</div>

**dsh-followups** añade entre 3 y 5 sugerencias contextuales a las respuestas completadas en DeepSeek Harness. Aparecen debajo de las acciones de la respuesta. Haz clic para rellenar el borrador y enviarlo cuando quieras, o mantén pulsada Mayús para añadir el texto al final.

<p align="center">
  <img alt="Sugerencias, borrador y configuración nativa" src="../../docs/preview.svg" width="100%" />
</p>

> **Alcance**. Las sugerencias requieren un turno completado con una respuesta del asistente. El complemento guarda las sugerencias en una caché independiente y no añade eventos de sesión. La vista previa tiene su propio borrador.

[Ver los detalles del complemento](../../docs/DETAIL.md)

<img alt="01" src="../assets/route-01.svg" width="100%" />

## Arquitectura

| Capa | Componentes | Función |
| --- | --- | --- |
| **Motor de generación** | `src/core/` | Prepara las instrucciones a partir del contexto, procesa las respuestas del modelo, elimina duplicados y completa las sugerencias de forma local. |
| **Host y caché** | `src/host/` | Genera sugerencias en segundo plano, gestiona los tiempos de espera y guarda hasta 200 turnos en disco según su último uso. |
| **Cliente y configuración** | `src/client/` | Muestra la barra en un espacio nativo al final del turno e integra el borrador y la configuración. |

<img alt="02" src="../assets/route-02.svg" width="100%" />

## Instalación y uso

### Requisitos

| Dependencia | Versión | Notas |
| --- | --- | --- |
| <img alt="DSH" src="../assets/logo-dsh.png" width="16" /> DeepSeek Harness | `>= 0.2.2-rc.1 < 0.3.0` | Perfiles web, de escritorio y de CLI |
| Node.js | `>= 24.0.0` | Entorno ESM y herramientas de compilación |

### Instalar el complemento

Crea el archivo desde el código fuente e instálalo en el perfil web o de escritorio.

```bash
git clone https://github.com/DDNdles/dsh-followups.git
cd dsh-followups
npm ci
npm run verify
mkdir -p "$HOME/.dsh/plugin-cache"
npm pack --pack-destination "$HOME/.dsh/plugin-cache"
```

**Opción 1 · CLI / Perfil web**

```bash
dsh plugin --profile web add "$HOME/.dsh/plugin-cache/dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile web
```

**Opción 2 · Cliente de escritorio**

Selecciona el archivo `.tgz` en **Configuración → Complementos → Instalar desde archivo**. También puedes cerrar la aplicación, instalarlo con la CLI incluida y reiniciar.

```powershell
& "$env:LOCALAPPDATA\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add "$env:USERPROFILE\.dsh\plugin-cache\dsh-followups-0.1.2.tgz"
node scripts/verify-profile.mjs --profile desktop
```

<img alt="03" src="../assets/route-03.svg" width="100%" />

## Funciones e interfaz

| Función | Ubicación | Detalles |
| --- | --- | --- |
| Sugerencias | Debajo de las acciones de respuesta (p1) | Aparecen en la última respuesta completada de forma predeterminada. Puedes mostrarlas en todas, volver a generarlas u ocultarlas. |
| Inserción en el borrador | Campo de entrada de la conversación | Sustituye el borrador o añade texto según la configuración. Mayús + clic añade al final. Tú decides cuándo enviarlo. |
| Modelo y reglas locales | Configuración → Sugerencias para continuar | Usa el modelo de la sesión por defecto. Las reglas locales cubren errores, tiempos de espera y sugerencias insuficientes en ocho idiomas. |
| Vista previa | Configuración → Sugerencias para continuar | Pega una respuesta de ejemplo, genera sugerencias y haz clic en una para rellenar un borrador de prueba independiente. |

<img alt="04" src="../assets/route-04.svg" width="100%" />

## Integración

- **Selección de modelo**. El modo local funciona sin consultar un modelo. El modo de modelo permite usar el de la sesión o elegir un proveedor y un modelo específicos.
- **Interfaz nativa**. La barra usa un espacio nativo de DSH y la configuración reutiliza los componentes oficiales. Las acciones de copiar, valorar, compartir y consultar el uso siguen disponibles.

<img alt="05" src="../assets/route-05.svg" width="100%" />

## Estructura del repositorio

```text
dsh-followups/
├── src/
│   ├── core/  # Instrucciones, análisis y generación local
│   ├── host/  # Host Cordis, modelo, caché, comandos y RPC
│   └── client/  # Barra de sugerencias, entrada y configuración
├── locale/  # Ocho idiomas de interfaz
├── docs/  # Detalles y esquemas de la interfaz
├── scripts/  # Compilación y verificación
└── tests/  # Pruebas del motor, host y cliente
```

<details>
<summary>Referencia de comandos y RPC</summary>

| Comando / método | Función |
| --- | --- |
| `/followups status` | Consulta la configuración y el estado de la caché. |
| `/followups refresh` | Regenera las sugerencias para la última respuesta completada. |
| `/followups on`, `/followups off`, `/followups mode <llm / heuristic / off>` | Activa o desactiva las sugerencias, o elige el modo de generación. |
| `/followups count <3–5>`, `/followups scope <latest-only / all-turns>` | Configura la cantidad y el alcance. |
| `/followups clear` | Vacía la caché de sugerencias. |
| `dshFollowups/settings`, `dshFollowups/updateSettings` | Lee o actualiza la configuración. |
| `dshFollowups/getForTurn`, `dshFollowups/regenerate` | Consulta o regenera las sugerencias de un turno. |
| `dshFollowups/preview`, `dshFollowups/clearCache`, `dshFollowups/status` | Genera una vista previa, vacía la caché o consulta el estado. |
| `dshFollowups/call` | Llama a un método a través de la pasarela RPC. |

</details>
