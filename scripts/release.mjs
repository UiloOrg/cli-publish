#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createCliI18n,
  createCliReporter,
  loadCliMessages,
  resolveCliI18nConfig,
} from '@uilo/cli-i18n';
import { loadUiloConfig } from '@uilo/config/docs';
import { Command } from 'commander';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const readConfig = () => {
  try {
    const loaded = loadUiloConfig(packageRoot);
    return resolveCliI18nConfig(loaded.config?.cli?.i18n ?? {});
  } catch {
    return resolveCliI18nConfig();
  }
};
const cliConfig = readConfig();
const argv = process.argv.slice(2);
const i18n = createCliI18n({
  messages: loadCliMessages([join(packageRoot, cliConfig.dir)], cliConfig.locales),
  argv,
  available: cliConfig.locales,
  defaultLocale: cliConfig.defaultLocale,
  sourceLocale: cliConfig.sourceLocale,
});
const reporter = createCliReporter({ i18n, json: argv.includes('--json') });
const t = (key, params) => i18n.format(key, params);

const program = new Command();
program
  .name('uilo-release')
  .description(t('cli.release.help.description'))
  .option('-a, --apply', t('cli.release.help.apply'))
  .option('-P, --no-publish', t('cli.release.help.publish'))
  .option('-T, --no-tag', t('cli.release.help.tag'))
  .option('-C, --no-commit', t('cli.release.help.commit'))
  .option('-b, --bump <type>', t('cli.release.help.bump'))
  .option('-l, --lang <locale>', t('cli.release.help.lang'))
  .option('-j, --json', t('cli.release.help.json'));
program.parse();

const opts = program.opts();
const apply = Boolean(opts.apply);
const noPublish = opts.publish === false;
const noTag = opts.tag === false;
const noCommit = opts.commit === false;
const bump = opts.bump ?? '';

const cwd = process.cwd();
const pkgPath = join(cwd, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const name = pkg.name;
if (!name?.startsWith('@uilo/')) throw new Error(t('cli.release.error.notUilo'));

let version = pkg.version;
if (bump) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (bump === 'major') version = `${major + 1}.0.0`;
  else if (bump === 'minor') version = `${major}.${minor + 1}.0`;
  else if (bump === 'patch') version = `${major}.${minor}.${patch + 1}`;
  else throw new Error(t('cli.release.error.unknownBump', { type: bump }));
}
const tag = `${name}@${version}`;

const run = (command, commandArgs, cwdOverride) => {
  console.log(`$ ${command} ${commandArgs.join(' ')}`);
  if (apply) {
    execFileSync(command, commandArgs, {
      cwd: cwdOverride ?? cwd,
      stdio: 'inherit',
      timeout: 30 * 60 * 1000,
    });
  }
};
const out = (command, commandArgs) => {
  try {
    return execFileSync(command, commandArgs, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
};
const has = (script) => typeof pkg.scripts?.[script] === 'string';
const kitRoot = (() => {
  let dir = cwd;
  for (let i = 0; i < 8; i += 1) {
    if (existsSync(join(dir, 'scripts', 'sync-readmes.mjs'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return '';
})();

reporter.info('cli.release.version', {
  from: pkg.version,
  to: version,
  suffix: apply ? '' : t('cli.release.dryRunSuffix'),
});
reporter.info('cli.release.changelog', {
  value: has('changelog') ? t('cli.release.runChangelog') : t('cli.release.skipNoScript'),
});
reporter.info('cli.release.build', {
  value: has('build') ? t('cli.release.runBuild') : t('cli.release.none'),
});
reporter.info('cli.release.docs', {
  value: kitRoot
    ? t('cli.release.docsKit')
    : has('docs:gen')
      ? t('cli.release.docsOther')
      : t('cli.release.none'),
});
reporter.info('cli.release.publish', {
  value: noPublish ? t('cli.release.skip') : t('cli.release.publishValue'),
});
reporter.info('cli.release.tag', { value: noTag ? t('cli.release.skip') : tag });
reporter.info('cli.release.commit', {
  value: noCommit ? t('cli.release.skip') : t('cli.release.commitValue'),
});

if (!apply) {
  console.log(`\n${t('cli.release.dryRunEnd')}`);
  process.exit(0);
}

pkg.version = version;
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
if (has('changelog')) run('pnpm', ['run', 'changelog']);
if (has('build')) run('pnpm', ['run', 'build']);

if (!noPublish) {
  if (out('npm', ['view', `${name}@${version}`, 'version'])) {
    reporter.info('cli.release.exists', { name, version });
  } else {
    run('npm', ['publish', '--access', 'restricted']);
  }
}

if (!noTag) {
  if (out('git', ['tag', '--list', tag])) {
    reporter.info('cli.release.tagExists', { tag });
  } else {
    run('git', ['tag', '-a', tag, '-m', tag]);
  }
}

if (kitRoot) {
  const parts = relative(kitRoot, cwd).split(sep);
  const category = parts[1];
  const name = parts[2];
  if (category && name && existsSync(join(kitRoot, 'scripts', 'docs-package.mjs'))) {
    run(
      process.execPath,
      [join(kitRoot, 'scripts', 'docs-package.mjs'), '--only', `${category}/${name}`],
      kitRoot,
    );
  } else if (has('docs:gen')) {
    run('pnpm', ['run', 'docs:gen']);
  }
} else if (has('docs:gen')) {
  run('pnpm', ['run', 'docs:gen']);
}

if (!noCommit) {
  const files = [
    'package.json',
    'CHANGELOG.md',
    'CHANGELOG.zh-CN.md',
    'README.md',
    'README.zh-CN.md',
    'changelog.zh-CN.config.mjs',
  ].filter((file) => existsSync(join(cwd, file)));
  run('git', ['add', ...files]);
  if (out('git', ['diff', '--cached', '--name-only'])) {
    run('git', ['commit', '--no-verify', '-m', `chore(release): ${tag}`]);
  } else {
    reporter.info('cli.release.noChanges');
  }
}

console.log(`\n${t('cli.release.done', { tag })}`);
