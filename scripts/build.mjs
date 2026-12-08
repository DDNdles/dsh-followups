import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');

function assertion(condition, message) {
  if (!condition) throw new Error(message);
}

assertion(Number(process.versions.node.split('.')[0]) >= 24, `Node 24 or newer is required, found ${process.version}`);

await fs.mkdir(path.join(dist, 'host'), { recursive: true });
await fs.rm(path.join(dist, 'host/index.js.map'), { force: true });
await fs.rm(path.join(dist, 'client.js.map'), { force: true });
await build({
  absWorkingDir: root,
  entryPoints: ['src/host/index.ts'],
  outfile: 'dist/host/index.js',
  platform: 'node',
  target: 'node24',
  format: 'esm',
  bundle: true,
  packages: 'external',
  sourcemap: false,
});

const client = await build({
  absWorkingDir: root,
  entryPoints: ['src/client/index.tsx'],
  platform: 'browser',
  target: 'es2022',
  format: 'cjs',
  bundle: true,
  write: false,
  external: ['react', 'react/*', '@deepseek-ai/dsh-client-*'],
  jsx: 'automatic',
  sourcemap: false,
});
await fs.writeFile(
  path.join(dist, 'client.js'),
  `window.__ModuleLoader__.load({id:"dsh-followups",factory:(require)=>{const module={exports:{}};const exports=module.exports;\n${client.outputFiles[0].text}\nreturn module.exports;}});\n`,
);

const maps = [];
const mapComments = [];
for (const entry of await fs.readdir(dist, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const file = path.join(entry.parentPath, entry.name);
  if (file.endsWith('.map')) maps.push(file);
  if (/\.(?:js|mjs|cjs|css|d\.ts)$/.test(file) && (await fs.readFile(file, 'utf8')).includes('sourceMappingURL')) {
    mapComments.push(file);
  }
}
assertion(maps.length === 0, `Source maps must not ship: ${maps.join(', ')}`);
assertion(mapComments.length === 0, `Source map comments must not ship: ${mapComments.join(', ')}`);
console.log('Built host and DSH client module without source maps');
