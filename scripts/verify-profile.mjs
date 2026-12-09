#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pluginName = 'dsh-followups';
const files = ['package.json', 'dist/host/index.js', 'dist/client.js', 'cordis.patch.yml', 'icon.svg', 'LICENSE'];
const argv = process.argv.slice(2);
const json = argv.includes('--json');
const report = { mode: 'context', profile: null, checks: [], ok: true };

function option(flag) {
  const index = argv.indexOf(flag);
  if (index < 0) return undefined;
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value.`);
  return value;
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function record(name, value) {
  report.checks.push({ name, value });
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw result.error;
  check(result.status === 0, `${path.basename(command)} exited ${result.status ?? 'without a status'}.\n${result.stderr || result.stdout}`);
  return result.stdout;
}

function verifyFiles(list, read) {
  for (const file of files) check(list.includes(file), `Missing ${file}. Run npm run build before packing.`);
  check(!list.some((file) => file.endsWith('.map')), 'The package contains a source map.');
  for (const file of list.filter((file) => /\.(?:js|mjs|cjs|css|d\.ts)$/.test(file))) {
    check(!read(file).includes('sourceMappingURL'), `${file} contains a source-map reference.`);
  }
  check(read('dist/client.js').includes(`window.__ModuleLoader__.load({id:"${pluginName}"`), 'Unexpected client module wrapper.');
  const manifest = JSON.parse(read('package.json'));
  check(manifest.name === pluginName, `Unexpected package name ${manifest.name}.`);
  record('version', manifest.version);
  record('engine', manifest.engines?.dsh);
}

function verifyProfile(profile) {
  check(/^[A-Za-z0-9._-]+$/.test(profile) && profile !== '.' && profile !== '..', 'Invalid profile name.');
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const profileDir = path.join(dshHome, 'profiles', profile);
  const manifest = JSON.parse(fs.readFileSync(path.join(profileDir, 'package.json'), 'utf8'));
  check(manifest.dependencies?.[pluginName] || manifest.devDependencies?.[pluginName], `${profile} has no ${pluginName} dependency.`);
  check(manifest.dsh?.profile?.bundles?.includes(pluginName), `${profile} does not select the ${pluginName} bundle.`);
  const installed = path.join(profileDir, 'node_modules', pluginName);
  const read = (file) => fs.readFileSync(path.join(installed, file), 'utf8');
  const runtime = fs.readdirSync(path.join(installed, 'dist'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(installed, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
  verifyFiles([...files.filter((file) => !file.startsWith('dist/') && fs.existsSync(path.join(installed, file))), ...runtime], read);
  record('installedPath', installed);
}

function pack(directory) {
  const bundledNpm = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const npmCli = [process.env.npm_execpath, bundledNpm].find((file) => file?.endsWith('.js') && fs.existsSync(file));
  const args = ['pack', '--json', '--pack-destination', directory];
  check(npmCli || process.platform !== 'win32', 'Run npm run verify:context so npm supplies its CLI path.');
  const output = npmCli ? run(process.execPath, [npmCli, ...args]) : run('npm', args);
  const packed = JSON.parse(output);
  const filename = packed[0]?.filename;
  check(filename, 'npm pack returned no tarball.');
  return path.resolve(directory, filename);
}

async function verifyContext(tarballOption) {
  const base = path.join(root, '.tmp-install');
  fs.mkdirSync(base, { recursive: true });
  check(path.relative(fs.realpathSync(root), fs.realpathSync(base)) === '.tmp-install', 'Invalid verification directory.');
  const directory = fs.mkdtempSync(path.join(base, 'verify-'));
  try {
    const tarball = tarballOption ? path.resolve(tarballOption) : pack(directory);
    const systemTar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
    const tar = process.platform === 'win32' && fs.existsSync(systemTar) ? systemTar : 'tar';
    const list = run(tar, ['-tzf', tarball]).split(/\r?\n/).filter((file) => file.startsWith('package/'))
      .map((file) => file.slice('package/'.length));
    const read = (file) => run(tar, ['-xOzf', tarball, `package/${file}`]);
    verifyFiles(list, read);

    fs.writeFileSync(path.join(directory, 'package.json'), read('package.json'));
    const host = path.join(directory, 'dist', 'host');
    fs.mkdirSync(host, { recursive: true });
    const entry = path.join(host, 'index.js');
    fs.writeFileSync(entry, read('dist/host/index.js'));
    const [{ Context }, { TypertRegistry }, { TypertGatewayService }, plugin] = await Promise.all([
      import('@deepseek-ai/cordis'),
      import('@deepseek-ai/dsh-typert-registry'),
      import('@deepseek-ai/dsh-api-gateway'),
      import(pathToFileURL(entry).href),
    ]);
    const ctx = new Context();
    new TypertRegistry(ctx);
    ctx.provide('remoteAccess', { decide: () => ({ allowed: true }) });
    ctx.provide('agentDefaultModel', { currentSelection: () => ({ provider: 'verify', model: 'verify-model' }) });
    ctx.provide('llm', {
      async *stream() {
        yield { type: 'block-start', index: 0, blockType: 'text' };
        yield {
          type: 'text-delta',
          index: 0,
          text: JSON.stringify({ suggestions: ['Show a minimal test.', 'Explain the edge cases.', 'What should I try next?'] }),
        };
        yield { type: 'finish', reason: { kind: 'stop' } };
      },
    });
    const gateway = new TypertGatewayService(ctx, {
      websocketHeartbeatIntervalMs: 2000,
      streamInboxBytes: 262144,
      websocketCompression: 'deflate',
    });
    const fiber = ctx.plugin(plugin, { dataDir: ':memory:' });
    try {
      await fiber;
      for (const endpoint of ['call', 'getForTurn', 'regenerate']) {
        check(gateway.claimsEndpoint(`dshFollowups/${endpoint}`), `Missing RPC endpoint ${endpoint}.`);
      }
      const remote = ctx.get('dshFollowups');
      const turnRecord = await remote.getForTurn({
        sessionId: 'verify-session',
        turn: 1,
        seq: 1,
        assistantText: 'Here is a short example.',
      });
      check(turnRecord?.suggestions.length === 3, 'Host getForTurn did not return three suggestions.');
      record('context', 'Packed host activated and getForTurn returned three suggestions.');
    } finally {
      await fiber.dispose();
    }
  } finally {
    const resolved = fs.realpathSync(directory);
    if (path.dirname(resolved) === fs.realpathSync(base) && path.basename(resolved).startsWith('verify-')) {
      fs.rmSync(resolved, { recursive: true, force: true });
    }
  }
}

try {
  const profile = option('--profile');
  const tarball = option('--tarball');
  report.mode = profile ? 'profile' : 'context';
  report.profile = profile ?? null;
  if (profile && (tarball || argv.includes('--context'))) throw new Error('Choose either --context [--tarball <file>] or --profile <name>.');
  if (profile) verifyProfile(profile);
  else await verifyContext(tarball);
} catch (error) {
  report.ok = false;
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
}

if (json) console.log(JSON.stringify(report, null, 2));
else if (report.ok) console.log(`verify-profile: ${report.mode} checks passed`);
else console.error(`verify-profile: ${report.error}`);
