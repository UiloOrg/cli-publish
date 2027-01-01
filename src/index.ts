import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

export const MANIFEST_FILE = 'resources.manifest.json';
export const ARCHIVE_FILE = 'resources.tar.gz';
export const SIGNATURE_FILE = 'resources.manifest.sig';

export interface PublishSource {
  type: 'internal' | 'github' | 'gitee' | 'custom';
  url: string;
  priority?: number;
  region?: string;
}

export interface PublishOptions {
  projectDir: string;
  hubUrl: string;
  token: string;
  channel?: string;
  sources?: PublishSource[];
  countries?: string[];
  pollIntervalMs?: number;
  timeoutMs?: number;
}

export interface PublishResult {
  taskId: string;
  status: string;
}

interface Manifest {
  appId: string;
  version: string;
  mode: string;
}

const sha256 = (data: Buffer): string => createHash('sha256').update(data).digest('hex');

const require = createRequire(import.meta.url);
const pkg = require('../package.json') as { version: string };
const USER_AGENT = `UiloCli/${pkg.version}`;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface WaitOptions {
  base: string;
  taskId: string;
  token: string;
  interval: number;
  deadline: number;
}

const waitForTask = async (options: WaitOptions): Promise<string> => {
  const { base, taskId, token, interval, deadline } = options;
  let status = 'PENDING';
  while (Date.now() < deadline) {
    const response = await fetch(`${base}/v1/tasks/${encodeURIComponent(taskId)}`, {
      headers: { authorization: `Bearer ${token}`, 'user-agent': USER_AGENT },
    });
    if (response.ok) {
      const task = (await response.json()) as { status: string };
      status = task.status;
      if (status === 'READY' || status === 'FAILED') return status;
    }
    await sleep(interval);
  }
  return status;
};

export const publishApp = async (options: PublishOptions): Promise<PublishResult> => {
  const root = resolve(options.projectDir);
  const outDir = join(root, 'dist', 'release');
  const manifest = JSON.parse(await readFile(join(outDir, MANIFEST_FILE), 'utf8')) as Manifest;
  if (manifest.mode !== 'isolated') throw new Error('一期只支持 isolated，shared 必须拒绝');

  const [archive, archiveInfo, signature] = await Promise.all([
    readFile(join(outDir, ARCHIVE_FILE)),
    stat(join(outDir, ARCHIVE_FILE)),
    readFile(join(outDir, SIGNATURE_FILE), 'utf8').catch(() => undefined),
  ]);

  const base = options.hubUrl.replace(/\/$/, '');
  const response = await fetch(`${base}/v1/apps/${encodeURIComponent(manifest.appId)}/releases`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': USER_AGENT,
      authorization: `Bearer ${options.token}`,
    },
    body: JSON.stringify({
      version: manifest.version,
      channel: options.channel ?? 'stable',
      signature,
      hostingType: options.sources?.[0]?.type ?? 'internal',
      assets: [
        {
          kind: 'resources',
          platform: 'all',
          arch: 'all',
          name: ARCHIVE_FILE,
          size: archiveInfo.size,
          sha256: sha256(archive),
          path: `${ARCHIVE_FILE}`,
        },
      ],
      sources: options.sources ?? [],
      countries: options.countries ?? [],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`发布失败：${response.status} ${body}`);
  }
  const { taskId } = (await response.json()) as { taskId: string };

  const status = await waitForTask({
    base,
    taskId,
    token: options.token,
    interval: options.pollIntervalMs ?? 500,
    deadline: Date.now() + (options.timeoutMs ?? 60_000),
  });
  return { taskId, status };
};
