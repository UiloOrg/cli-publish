import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  dependencyOrder,
  discoverPackages,
  integrityOf,
  npmrcFor,
  parseArgs,
  selectPackages,
} from '../scripts/publish-internal.mjs';

const entry = (name, deps = {}) => ({
  name,
  version: '0.1.0',
  dir: `/tmp/${name}`,
  pkg: { name, version: '0.1.0', dependencies: deps },
});

describe('publish internal', () => {
  it('parseArgs 默认预览，--apply 才发布', () => {
    expect(parseArgs([]).apply).toBe(false);
    expect(parseArgs(['--apply']).apply).toBe(true);
    expect(parseArgs(['--apply', '--dry-run']).apply).toBe(false);
    const parsed = parseArgs(['--registry', 'http://reg:5000', '--tag', 'next', '--filter', 'kit']);
    expect(parsed.registry).toBe('http://reg:5000');
    expect(parsed.tag).toBe('next');
    expect(parsed.filters).toEqual(['kit']);
    expect(parseArgs(['--root', '/tmp/repo']).root).toBe('/tmp/repo');
    expect(() => parseArgs(['--unknown'])).toThrow(/未知参数/);
  });

  it('依赖先于依赖者排序', () => {
    const ordered = dependencyOrder([
      entry('@uilo/kit', { '@uilo/kit-button': '^0.1.0' }),
      entry('@uilo/kit-button', { '@uilo/kit-config': '^0.1.0' }),
      entry('@uilo/kit-config', { '@uilo/kit-overlay': '^0.1.0' }),
      entry('@uilo/kit-overlay'),
    ]);
    const names = ordered.map((item) => item.name);
    expect(names.indexOf('@uilo/kit-overlay')).toBeLessThan(names.indexOf('@uilo/kit-config'));
    expect(names.indexOf('@uilo/kit-config')).toBeLessThan(names.indexOf('@uilo/kit-button'));
    expect(names.indexOf('@uilo/kit-button')).toBeLessThan(names.indexOf('@uilo/kit'));
  });

  it('循环依赖直接报错而不是死循环', () => {
    expect(() =>
      dependencyOrder([
        entry('@uilo/a', { '@uilo/b': '^0.1.0' }),
        entry('@uilo/b', { '@uilo/a': '^0.1.0' }),
      ]),
    ).toThrow(/循环依赖/);
  });

  it('--filter 自动带上内部依赖', () => {
    const packages = [entry('@uilo/a'), entry('@uilo/b', { '@uilo/a': '^0.1.0' })];
    const selected = selectPackages(packages, ['@uilo/b']);
    expect(selected.map((item) => item.name).sort()).toEqual(['@uilo/a', '@uilo/b']);
    expect(selectPackages(packages, [])).toHaveLength(2);
  });

  it('integrity 与 npm SRI 格式一致且稳定', () => {
    const first = integrityOf(Buffer.from('uilo'));
    expect(first).toMatch(/^sha512-[A-Za-z0-9+/]+=*$/);
    expect(integrityOf(Buffer.from('uilo'))).toBe(first);
    expect(integrityOf(Buffer.from('uilo2'))).not.toBe(first);
  });

  it('npmrc 同时覆盖 localhost 与 127.0.0.1 的 token', () => {
    const content = npmrcFor('http://localhost:4873', 'secret-token');
    expect(content).toMatch(/^registry=http:\/\/localhost:4873$/m);
    expect(content).toMatch(/^\/\/localhost:4873\/:_authToken=secret-token$/m);
    expect(content).toMatch(/^\/\/127\.0\.0\.1:4873\/:_authToken=secret-token$/m);
  });
});

describe('publish internal discovery', () => {
  it('discoverPackages 只收非 private 的 @uilo 包', async () => {
    const root = await mkdtemp(join(tmpdir(), 'uilo-publish-'));
    try {
      const write = async (rel, pkg) => {
        await mkdir(join(root, rel), { recursive: true });
        await writeFile(join(root, rel, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
      };
      await write('packages/a', { name: '@uilo/a', version: '0.1.0' });
      await write('packages/b', { name: '@uilo/b', version: '0.1.0', private: true });
      await write('packages/c', { name: '@other/c', version: '0.1.0' });
      await write('packages/a/node_modules/ignored', { name: '@uilo/ignored', version: '0.1.0' });
      const found = await discoverPackages(root);
      expect(found.map((item) => item.name)).toEqual(['@uilo/a']);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('真实仓库按 tokens/overlay/config → 组件 → kit 顺序', async (context) => {
    const monorepoRoot = resolve(import.meta.dirname, '../../../../..');
    if (!existsSync(join(monorepoRoot, 'packages', 'kit'))) {
      context.skip();
      return;
    }
    const ordered = dependencyOrder(await discoverPackages(monorepoRoot));
    const index = (name) => ordered.findIndex((item) => item.name === name);
    expect(index('@uilo/kit-tokens')).toBeLessThan(index('@uilo/kit'));
    expect(index('@uilo/kit-overlay')).toBeLessThan(index('@uilo/kit-config'));
    expect(index('@uilo/kit-config')).toBeLessThan(index('@uilo/kit-dialog'));
    expect(index('@uilo/kit-dialog')).toBeLessThan(index('@uilo/kit'));
  });
});
