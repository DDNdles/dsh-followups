import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const privateFile = { encoding: 'utf8', mode: 0o600, flag: 'wx' } as const;

export function writeJsonAtomic(file: string, value: unknown): void {
  const temp = `${file}.${randomUUID()}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, privateFile);
    fs.renameSync(temp, file);
  } finally {
    try {
      fs.rmSync(temp, { force: true });
    } catch {
      // Preserve the original failure if cleanup also fails.
    }
  }
}

export async function writeCacheJsonAtomic(file: string, value: unknown): Promise<void> {
  const temp = `${file}.${randomUUID()}.tmp`;
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  try {
    await fs.promises.writeFile(temp, `${JSON.stringify(value)}\n`, privateFile);
    await fs.promises.rename(temp, file);
  } finally {
    await fs.promises.rm(temp, { force: true }).catch(() => undefined);
  }
}
