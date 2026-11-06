import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { publishApp } from '../src/index';

const prepare = async (): Promise<string> => {
  const dir = await mkdtemp(join(tmpdir(), 'uilo-publish-'));
  await mkdir(join(dir, 'dist', 'release'), { recursive: true });
  await writeFile(
    join(dir, 'dist', 'release', 'resources.manifest.json'),
    JSON.stringify({ appId: 'com.demo.app', version: '1.0.0', mode: 'isolated' }),
  );
  await writeFile(join(dir, 'dist', 'release', 'resources.tar.gz'), Buffer.from('tar'));
  await writeFile(join(dir, 'dist', 'release', 'resources.manifest.sig'), 'sig');
  return dir;
};

describe('publishApp', () => {
  afterEach(() => vi.restoreAllMocks());

  it('提交发布并轮询到 READY', async () => {
    const dir = await prepare();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ taskId: 't1' }), { status: 202 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'RUNNING' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'READY' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    try {
      const result = await publishApp({
        projectDir: dir,
        hubUrl: 'http://hub.local',
        token: 'token',
        pollIntervalMs: 1,
        timeoutMs: 2000,
      });
      expect(result).toEqual({ taskId: 't1', status: 'READY' });
      expect(fetchMock).toHaveBeenCalledWith(
        'http://hub.local/v1/apps/com.demo.app/releases',
        expect.objectContaining({ method: 'POST' }),
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('发布失败抛错', async () => {
    const dir = await prepare();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('forbidden', { status: 403 })));
    try {
      await expect(
        publishApp({ projectDir: dir, hubUrl: 'http://hub.local', token: 't' }),
      ).rejects.toThrow('403');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
