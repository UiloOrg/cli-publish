import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  auditPublishedPackage,
  collectPublicPackages,
} from '../scripts/check-published-docs-language.mjs';

describe('published docs language audit', () => {
  it('accepts clean English description and README', () => {
    const issues = auditPublishedPackage({
      name: '@uilo/demo',
      version: '1.0.1',
      description: 'Demo package',
      readme: 'English | [简体中文](README.zh-CN.md)\n\nEnglish docs.\n',
    });
    expect(issues).toEqual([]);
  });

  it('rejects Chinese description and README residue', () => {
    const issues = auditPublishedPackage({
      name: '@uilo/demo',
      version: '1.0.0',
      description: '演示包',
      readme: 'English | [简体中文](README.zh-CN.md)\n\n中文残留。\n**Returns**：value\n',
    });
    expect(issues.map((issue) => issue.field)).toEqual(['description', 'README.md']);
    expect(issues[0].residue).toMatch(/演示包/);
  });

  it('reports missing README', () => {
    const issues = auditPublishedPackage({
      name: '@uilo/demo',
      version: '1.0.1',
      description: 'Demo package',
      readme: '',
    });
    expect(issues).toHaveLength(1);
    expect(issues[0].field).toBe('README.md');
    expect(issues[0].residue).toMatch(/missing README/);
  });

  it('collectPublicPackages 按传入 root 扫描公开 @uilo 包', async () => {
    const root = await mkdtemp(join(tmpdir(), 'uilo-docs-language-'));
    try {
      const write = async (rel, pkg) => {
        await mkdir(join(root, rel), { recursive: true });
        await writeFile(join(root, rel, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
      };
      await write('packages/cli/packages/demo', {
        name: '@uilo/cli-demo',
        version: '1.0.0',
        publishConfig: { access: 'public' },
      });
      await write('packages/cli/packages/private', {
        name: '@uilo/private',
        version: '1.0.0',
        private: true,
        publishConfig: { access: 'public' },
      });
      await write('packages/kit/packages/restricted', {
        name: '@uilo/restricted',
        version: '1.0.0',
        publishConfig: { access: 'restricted' },
      });
      await write('packages/kit/packages/other', { name: '@other/demo', version: '1.0.0' });

      expect(collectPublicPackages(root)).toEqual([
        { name: '@uilo/cli-demo', dir: 'packages/cli/packages/demo' },
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
