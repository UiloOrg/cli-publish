import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const script = resolve(fileURLToPath(new URL('../scripts/release.mjs', import.meta.url)));

const FAKE_NPM = `#!/bin/sh
echo "$@" >> "$NPM_LOG"
case "$1 $2" in
  "config get")
    echo "https://registry.npmjs.org/"
    exit 0
    ;;
  "view "*)
    if echo "$*" | grep -q -- "--json"; then
      echo '{"version":"1.1.0","dist.integrity":"sha512-abc","dist.shasum":"abc","dist.tarball":"https://registry.npmjs.org/demo.tgz"}'
      exit 0
    fi
    exit 1
    ;;
  "stage list")
    if [ -f "$NPM_PUBLISHED" ]; then
      echo '[{"id":"stage-new","packageName":"@uilo/demo","version":"1.1.0"}]'
    else
      echo '[{"id":"stage-old","packageName":"@uilo/demo","version":"1.0.0"}]'
    fi
    exit 0
    ;;
  "stage publish")
    touch "$NPM_PUBLISHED"
    exit 0
    ;;
  "stage approve"|"stage reject")
    exit 0
    ;;
  pack*)
    echo '[{"integrity":"sha512-abc","shasum":"abc"}]'
    exit 0
    ;;
esac
exit 0
`;

const setup = (
  pkg = { name: '@uilo/demo', version: '1.0.0', publishConfig: { access: 'public' } },
) => {
  const dir = mkdtempSync(join(tmpdir(), 'uilo-release-test-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const npm = join(bin, 'npm');
  writeFileSync(npm, FAKE_NPM);
  chmodSync(npm, 0o755);
  const work = join(dir, 'pkg');
  mkdirSync(work);
  writeFileSync(join(work, 'package.json'), JSON.stringify(pkg, null, 2));
  const log = join(dir, 'npm.log');
  const published = join(dir, 'published');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    NPM_LOG: log,
    NPM_PUBLISHED: published,
  };
  const run = (args, cwd = work) =>
    spawnSync(process.execPath, [script, ...args], {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 20000,
    });
  const readLog = () => (existsSyncSafe(log) ? readFileSync(log, 'utf8') : '');
  return { dir, work, log, published, env, run, readLog };
};

const existsSyncSafe = (path: string) => {
  try {
    return readFileSync(path) !== undefined;
  } catch {
    return false;
  }
};

const active: string[] = [];
afterEach(() => {
  for (const dir of active.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('uilo-release', () => {
  it('stages, rejects stale records, approves and verifies with public registry override', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const result = ctx.run([
      '--apply',
      '--bump',
      'minor',
      '--reason',
      'minor feature reason',
      '--no-tag',
      '--no-commit',
      '--stage',
      '--registry',
      'https://registry.npmjs.org',
    ]);
    expect(result.status).toBe(0);
    const pkg = JSON.parse(readFileSync(join(ctx.work, 'package.json'), 'utf8'));
    expect(pkg.version).toBe('1.1.0');
    const log = ctx.readLog();
    expect(log).toContain('stage reject stage-old');
    expect(log).toContain('stage publish --access public --tag latest');
    expect(log).toContain('stage approve stage-new');
    const publishLine = log.split('\n').find((line) => line.startsWith('stage publish'));
    expect(publishLine).toContain('--@uilo:registry=https://registry.npmjs.org');
    expect(log.indexOf('stage reject stage-old')).toBeLessThan(
      log.indexOf('stage publish --access public'),
    );
    expect(log).toContain('pack --ignore-scripts --json');
  });

  it('publishes directly with publishConfig access and verifies integrity', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const result = ctx.run([
      '--apply',
      '--bump',
      'minor',
      '--reason',
      'minor feature reason',
      '--no-tag',
      '--no-commit',
      '--registry',
      'https://registry.npmjs.org',
    ]);
    expect(result.status).toBe(0);
    const log = ctx.readLog();
    const publishLine = log.split('\n').find((line) => line.startsWith('publish '));
    expect(publishLine).toContain('publish --access public');
    expect(publishLine).toContain('--@uilo:registry=https://registry.npmjs.org');
    expect(log).not.toContain('stage publish');
    expect(log).toContain('pack --ignore-scripts --json');
  });

  it('rejects loopback registry for public packages and invalid access', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const loopback = ctx.run(['--registry', 'http://localhost:4873']);
    expect(loopback.status).not.toBe(0);
    expect(loopback.stderr).toContain('loopback registry');
    const badAccess = ctx.run(['--access', 'everyone']);
    expect(badAccess.status).not.toBe(0);
    expect(badAccess.stderr).toContain('Invalid publish access');
  });

  it('delegates stage list/publish/approve/reject to npm with scope registry', () => {
    const ctx = setup({
      name: '@uilo/demo',
      version: '1.1.0',
      publishConfig: { access: 'public' },
    });
    active.push(ctx.dir);
    const list = ctx.run(['stage', 'list', '@uilo/demo', '--json']);
    expect(list.status).toBe(0);
    const publish = ctx.run(['stage', 'publish', '--registry', 'https://registry.npmjs.org']);
    expect(publish.status).toBe(0);
    const approve = ctx.run([
      'stage',
      'approve',
      'stage-new',
      '--registry',
      'https://registry.npmjs.org',
    ]);
    expect(approve.status).toBe(0);
    const reject = ctx.run([
      'stage',
      'reject',
      'stage-old',
      '--registry',
      'https://registry.npmjs.org',
    ]);
    expect(reject.status).toBe(0);
    const invalid = ctx.run(['stage', 'unknown']);
    expect(invalid.status).not.toBe(0);
    const log = ctx.readLog();
    expect(log).toContain('stage list @uilo/demo --json --registry');
    expect(log).toContain('stage publish --access public');
    expect(log).toContain('stage approve stage-new');
    expect(log).toContain('stage reject stage-old');
    expect(log).toContain('--@uilo:registry=https://registry.npmjs.org');
  });

  it('defers post-publish verification when requested', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const result = ctx.run([
      '--apply',
      '--bump',
      'minor',
      '--reason',
      'minor feature reason',
      '--no-tag',
      '--no-commit',
      '--no-docs',
      '--defer-verify',
      '--registry',
      'https://registry.npmjs.org',
    ]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Publish submitted; verify later in batch');
    expect(ctx.readLog()).not.toContain('view @uilo/demo@1.1.0 version dist.integrity');
  });

  it('skips docs generation with --no-docs in dry run', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const result = ctx.run(['--no-docs']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Docs: skipped');
  });

  it('skips changelog and build with --no-changelog/--no-build in dry run', () => {
    const ctx = setup({
      name: '@uilo/demo',
      version: '1.0.0',
      scripts: { build: 'echo build', changelog: 'echo changelog' },
    });
    active.push(ctx.dir);
    const result = ctx.run(['--no-build', '--no-changelog']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('changelog: skipped');
    expect(result.stdout).toContain('build: skipped');
  });

  it('orders batch releases by dependency topology', () => {
    const ctx = setup();
    active.push(ctx.dir);
    const a = join(ctx.dir, 'a');
    const b = join(ctx.dir, 'b');
    mkdirSync(a);
    mkdirSync(b);
    writeFileSync(
      join(a, 'package.json'),
      JSON.stringify({ name: '@uilo/a', version: '1.0.0', publishConfig: { access: 'public' } }),
    );
    writeFileSync(
      join(b, 'package.json'),
      JSON.stringify({
        name: '@uilo/b',
        version: '1.0.0',
        dependencies: { '@uilo/a': '^1.0.0' },
        publishConfig: { access: 'public' },
      }),
    );
    const result = ctx.run(['--batch', `${b},${a}`], ctx.dir);
    expect(result.status).toBe(0);
    const posA = result.stdout.indexOf('--batch @uilo/a');
    const posB = result.stdout.indexOf('--batch @uilo/b');
    expect(posA).toBeGreaterThanOrEqual(0);
    expect(posB).toBeGreaterThan(posA);
  });
});
