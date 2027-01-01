#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createCliI18n,
  createCliReporter,
  loadCliMessages,
  resolveCliI18nConfig,
} from '@uilo/cli-i18n';
import { loadUiloConfig } from '@uilo/config/docs';
import { Command } from 'commander';

const scriptPath = fileURLToPath(import.meta.url);
const packageRoot = join(dirname(scriptPath), '..');
const readConfig = () => {
  try {
    const loaded = loadUiloConfig(packageRoot);
    return resolveCliI18nConfig(loaded.config?.cli?.i18n ?? {});
  } catch {
    return resolveCliI18nConfig();
  }
};
const cliConfig = readConfig();
let rawArgs = process.argv.slice(2);
const i18n = createCliI18n({
  messages: loadCliMessages([join(packageRoot, cliConfig.dir)], cliConfig.locales),
  argv: rawArgs,
  available: cliConfig.locales,
  defaultLocale: cliConfig.defaultLocale,
  sourceLocale: cliConfig.sourceLocale,
});
const reporter = createCliReporter({ i18n, json: rawArgs.includes('--json') });
const t = (key, params) => i18n.format(key, params);

const FORMAL_VERSION = /^\d+\.\d+\.\d+$/;
const PUBLISH_ACCESS = new Set(['public', 'restricted']);
const STAGE_ACTIONS = ['list', 'publish', 'approve', 'reject'];

const out = (command, commandArgs, cwd = process.cwd()) => {
  try {
    return execFileSync(command, commandArgs, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5 * 60 * 1000,
    }).trim();
  } catch {
    return '';
  }
};

const isLoopbackRegistry = (value) => {
  try {
    const host = new URL(value).hostname.replace(/^\[|\]$/g, '');
    return ['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(host);
  } catch {
    return false;
  }
};

const readPackage = (cwd) => {
  const pkgPath = join(cwd, 'package.json');
  return { pkgPath, pkg: JSON.parse(readFileSync(pkgPath, 'utf8')) };
};

const resolvePublishSettings = (pkg, overrides = {}, cwd = process.cwd()) => {
  const access = overrides.access || pkg.publishConfig?.access || 'restricted';
  if (!PUBLISH_ACCESS.has(access)) {
    throw new Error(t('cli.release.error.badAccess', { access }));
  }
  const configured = overrides.registry
    ? overrides.registry
    : pkg.publishConfig?.registry ||
      out('npm', ['config', 'get', 'registry'], cwd) ||
      'https://registry.npmjs.org/';
  const registry = String(configured).replace(/\/+$/, '');
  if (access === 'public' && isLoopbackRegistry(registry)) {
    throw new Error(t('cli.release.error.loopbackRegistry', { registry }));
  }
  return { access, registry };
};

const withRegistry = (args, registry) => [
  ...args,
  '--registry',
  registry,
  '--@uilo:registry=' + registry,
];

const listStaged = (name, registry, cwd = process.cwd()) => {
  const raw = out('npm', withRegistry(['stage', 'list', name, '--json'], registry), cwd);
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

const packIntegrity = (cwd) => {
  const dir = mkdtempSync(join(tmpdir(), 'uilo-release-'));
  try {
    const raw = execFileSync(
      'npm',
      ['pack', '--ignore-scripts', '--json', '--pack-destination', dir],
      {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 5 * 60 * 1000,
      },
    );
    const [first] = JSON.parse(raw);
    return { integrity: first?.integrity ?? '', shasum: first?.shasum ?? '' };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const delay = (ms) => new Promise((resolveTimer) => setTimeout(resolveTimer, ms));

const publishedInfo = (name, version, registry, cwd) => {
  const fields = ['version', 'dist.integrity', 'dist.shasum', 'dist.tarball'];
  const raw = out(
    'npm',
    withRegistry(['view', `${name}@${version}`, ...fields, '--json'], registry),
    cwd,
  );
  if (!raw) return null;
  try {
    const info = JSON.parse(raw);
    return info.version === version && info['dist.tarball'] ? info : null;
  } catch {
    return null;
  }
};

const infoMatchesLocal = (info, local) => {
  const remoteIntegrity = info['dist.integrity'] ?? '';
  const remoteShasum = info['dist.shasum'] ?? '';
  if (remoteIntegrity) return !local.integrity || local.integrity === remoteIntegrity;
  return !(local.shasum && remoteShasum && local.shasum !== remoteShasum);
};

const verifyPublished = async ({ name, version, registry, cwd }) => {
  const deadline = Date.now() + 300_000;
  const local = packIntegrity(cwd);
  let lastIssue = t('cli.release.error.verifyFailed', { name, version });
  while (Date.now() < deadline) {
    const info = publishedInfo(name, version, registry, cwd);
    if (info && infoMatchesLocal(info, local)) return;
    if (info) {
      lastIssue = t('cli.release.error.verifyMismatch', {
        name,
        version,
        local: local.integrity || local.shasum,
        remote: info['dist.integrity'] || info['dist.shasum'],
      });
    }
    await delay(3000);
  }
  throw new Error(lastIssue);
};

const takeOption = (args, flag) => {
  const rest = [];
  let value = '';
  for (let i = 0; i < args.length; i += 1) {
    const item = args[i];
    if (item === flag) {
      value = args[i + 1] ?? '';
      i += 1;
      continue;
    }
    if (item.startsWith(`${flag}=`)) {
      value = item.slice(flag.length + 1);
      continue;
    }
    rest.push(item);
  }
  return { value, rest };
};

const resolveStageRegistry = (pkg, override, cwd) => {
  const configured =
    override ||
    pkg?.publishConfig?.registry ||
    out('npm', ['config', 'get', 'registry'], cwd) ||
    'https://registry.npmjs.org/';
  return String(configured).replace(/\/+$/, '');
};

const assertStagePublish = (pkg, access, registry) => {
  if (!pkg) throw new Error(t('cli.release.error.notUilo'));
  if (!PUBLISH_ACCESS.has(access)) {
    throw new Error(t('cli.release.error.badAccess', { access }));
  }
  if (!FORMAL_VERSION.test(pkg.version)) {
    throw new Error(t('cli.release.error.badVersion', { version: pkg.version }));
  }
  if (access === 'public' && isLoopbackRegistry(registry)) {
    throw new Error(t('cli.release.error.loopbackRegistry', { registry }));
  }
};

const runStageCommand = (args) => {
  const action = args[0];
  if (!STAGE_ACTIONS.includes(action)) {
    console.error(t('cli.release.error.stageUsage'));
    process.exitCode = 1;
    return;
  }
  const cwd = process.cwd();
  const pkg = existsSync(join(cwd, 'package.json')) ? readPackage(cwd).pkg : null;
  const registryOpt = takeOption(args.slice(1), '--registry');
  const accessOpt = takeOption(registryOpt.rest, '--access');
  const registry = resolveStageRegistry(pkg, registryOpt.value, cwd);
  const rest = accessOpt.rest;
  if (action === 'publish') {
    const access = accessOpt.value || pkg?.publishConfig?.access || 'restricted';
    assertStagePublish(pkg, access, registry);
    rest.push('--access', access);
  } else if (
    (action === 'approve' || action === 'reject') &&
    (!rest[0] || rest[0].startsWith('-'))
  ) {
    throw new Error(t('cli.release.error.stageUsage'));
  }
  const npmArgs = withRegistry(['stage', action, ...rest], registry);
  console.log(`$ npm ${npmArgs.join(' ')}`);
  execFileSync('npm', npmArgs, { cwd, stdio: 'inherit', timeout: 30 * 60 * 1000 });
};

const sortBatchEntries = (entries) => {
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const state = new Map();
  const ordered = [];
  const visit = (entry, trail) => {
    const current = state.get(entry.name);
    if (current === 'done') return;
    if (current === 'visiting') {
      throw new Error(
        t('cli.release.error.batchCycle', { trail: [...trail, entry.name].join(' -> ') }),
      );
    }
    state.set(entry.name, 'visiting');
    for (const dep of entry.deps) {
      if (dep === entry.name || !byName.has(dep)) continue;
      visit(byName.get(dep), [...trail, entry.name]);
    }
    state.set(entry.name, 'done');
    ordered.push(entry);
  };
  for (const entry of entries) visit(entry, []);
  return ordered;
};

const packageMetadataErrors = (pkg, cwd) => {
  const errors = [];
  if (!pkg.name?.startsWith('@uilo/')) errors.push('package name must start with @uilo/');
  if (!FORMAL_VERSION.test(pkg.version || '')) errors.push(`invalid version: ${pkg.version}`);
  if (pkg.private === true) errors.push('private packages cannot be published to npm');
  if (!PUBLISH_ACCESS.has(pkg.publishConfig?.access)) {
    errors.push('publishConfig.access must be public or restricted');
  }
  if (!Array.isArray(pkg.files) || pkg.files.length === 0) {
    errors.push('package.json files must list published files');
  }
  const changelogFile = join(cwd, 'CHANGELOG.md');
  if (existsSync(changelogFile) && !readFileSync(changelogFile, 'utf8').includes(pkg.version)) {
    errors.push(`CHANGELOG.md does not mention version ${pkg.version}`);
  }
  return errors;
};

const gitReleaseStateErrors = (pkg, cwd) => {
  const errors = [];
  if (!out('git', ['rev-parse', '--is-inside-work-tree'], cwd)) return errors;
  if (out('git', ['status', '--porcelain'], cwd)) errors.push('git working tree is not clean');
  const head = out('git', ['rev-parse', 'HEAD'], cwd);
  const candidates = [`${pkg.name}@${pkg.version}`, `v${pkg.version}`];
  const tag = candidates.find((item) => out('git', ['rev-list', '-n', '1', item], cwd));
  if (!tag) {
    errors.push(`missing release tag (${candidates.join(' or ')})`);
  } else if (out('git', ['rev-list', '-n', '1', tag], cwd) !== head) {
    errors.push(`release tag ${tag} does not point to HEAD`);
  }
  return errors;
};

const runPrepublishGuard = () => {
  const cwd = process.cwd();
  const { pkg } = readPackage(cwd);
  const errors = [...packageMetadataErrors(pkg, cwd), ...gitReleaseStateErrors(pkg, cwd)];
  if (errors.length) {
    for (const error of errors) console.error(`prepublish-guard: ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`prepublish-guard passed: ${pkg.name}@${pkg.version}`);
};

const bumpRank = { patch: 1, minor: 2, major: 3 };
const higherBump = (current, candidate) =>
  bumpRank[candidate] > (bumpRank[current] || 0) ? candidate : current;

const bumpFromLabels = (labels) => {
  let bump = '';
  for (const label of labels) {
    const match = /^release:(major|minor|patch)$/.exec(label);
    if (match) bump = higherBump(bump, match[1]);
  }
  return bump;
};

const bumpFromCommits = (commitMessages) => {
  let bump = '';
  const types = [];
  for (const message of commitMessages) {
    const subject = String(message).split(/\r?\n/, 1)[0] ?? '';
    if (/\bBREAKING[ -]?CHANGE\b|^[a-z]+(?:\([^)]*\))?!:/i.test(message)) {
      bump = higherBump(bump, 'major');
    }
    const type = /^([a-z]+)(?:\([^)]*\))?!?:/i.exec(subject)?.[1]?.toLowerCase();
    if (type) types.push(type);
    if (type === 'feat') bump = higherBump(bump, 'minor');
    if (['fix', 'perf', 'refactor'].includes(type)) bump = higherBump(bump, 'patch');
  }
  return { bump, types };
};

const pickBump = (labels, commitMessages) => {
  const labelBump = bumpFromLabels(labels);
  const commitResult = bumpFromCommits(commitMessages);
  return {
    bump: higherBump(commitResult.bump, labelBump),
    types: commitResult.types,
  };
};

const isRuntimeChange = (file) =>
  /(^|\/)(src|lib|bin|dist)\//.test(file) ||
  /(^|\/)(package\.json|vite\.config\.[cm]?[jt]s|tsconfig[^/]*\.json|Cargo\.toml)$/.test(file);

const nextVersionFor = (version, bump) => {
  const [major, minor, patch] = String(version).split('.').map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
};

const readPlanContext = (args, cwd) => {
  const labelsOpt = takeOption(args, '--labels');
  const reasonOpt = takeOption(args, '--reason');
  const baseOpt = takeOption(args, '--from');
  const labels = (labelsOpt.value || process.env.UILO_PR_LABELS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const reason = (reasonOpt.value || process.env.UILO_RELEASE_REASON || '').trim();
  const isGit = Boolean(out('git', ['rev-parse', '--is-inside-work-tree'], cwd));
  const baseTag =
    baseOpt.value || (isGit ? out('git', ['describe', '--tags', '--abbrev=0'], cwd) : '') || '';
  const range = baseTag ? `${baseTag}..HEAD` : 'HEAD';
  const changedFiles = isGit
    ? out('git', ['diff', '--name-only', range], cwd).split('\n').filter(Boolean)
    : [];
  const logText = isGit ? out('git', ['log', '--format=%B%x1e', range], cwd) : '';
  const commitMessages = logText
    .split('\x1e')
    .map((item) => item.trim())
    .filter(Boolean);
  return { labels, reason, isGit, baseTag, changedFiles, commitMessages };
};

const resolvePlanDecision = (detectedBump, types, changedFiles, reason) => {
  let bump = detectedBump;
  if (!bump) {
    const runtimeChanged = changedFiles.some(isRuntimeChange);
    const onlySkippable =
      types.length > 0 && types.every((type) => ['docs', 'test', 'chore', 'ci'].includes(type));
    if (runtimeChanged) bump = 'patch';
    else if (onlySkippable) return { skipReason: 'docs-test-chore-ci-only' };
    else if (reason) bump = 'patch';
  }
  if (!bump) return { skipReason: 'no-release-bump' };
  if ((bump === 'major' || bump === 'minor') && !reason) return { error: 'need-reason' };
  return { bump };
};

const runReleasePlan = (args) => {
  const cwd = process.cwd();
  const { pkg } = readPackage(cwd);
  const context = readPlanContext(args, cwd);
  const { bump: detectedBump, types } = pickBump(context.labels, context.commitMessages);
  const result = {
    publish: false,
    bump: detectedBump || '',
    currentVersion: pkg.version,
    nextVersion: pkg.version,
    baseTag: context.baseTag,
    reason: context.reason,
    changedFiles: context.changedFiles,
  };
  if (!context.isGit || context.changedFiles.length === 0) {
    result.skipReason = 'no-changes';
  } else {
    const decision = resolvePlanDecision(detectedBump, types, context.changedFiles, context.reason);
    if (decision.error) {
      console.error('release-plan: minor/major releases require --reason or UILO_RELEASE_REASON');
      process.exitCode = 1;
      return;
    }
    if (decision.skipReason) result.skipReason = decision.skipReason;
    else {
      result.publish = true;
      result.bump = decision.bump;
      result.nextVersion = nextVersionFor(pkg.version, decision.bump);
    }
  }
  console.log(JSON.stringify(result, null, 2));
};

if (rawArgs[0] === 'prepublish-guard') {
  runPrepublishGuard();
  process.exit(process.exitCode ?? 0);
}
if (rawArgs[0] === 'plan') {
  runReleasePlan(rawArgs.slice(1));
  process.exit(process.exitCode ?? 0);
}
if (rawArgs[0] === 'prepare-pr') {
  rawArgs = [
    ...rawArgs.slice(1),
    '--apply',
    '--no-publish',
    '--no-tag',
    '--no-commit',
    '--no-build',
  ];
}
if (rawArgs[0] === 'verify') {
  const cwd = process.cwd();
  const { pkg } = readPackage(cwd);
  const settings = resolvePublishSettings(pkg, {}, cwd);
  try {
    await verifyPublished({
      name: pkg.name,
      version: pkg.version,
      registry: settings.registry,
      cwd,
    });
    console.log(`Verified ${pkg.name}@${pkg.version}`);
  } catch (error) {
    console.error(`verify: ${error.message}`);
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}
if (rawArgs[0] === 'stage') {
  runStageCommand(rawArgs.slice(1));
  process.exit(process.exitCode ?? 0);
}

const verifyBatchEntry = async (entry, opts) => {
  const { pkg: entryPkg } = readPackage(entry.dir);
  const entrySettings = resolvePublishSettings(
    entryPkg,
    { access: opts.access, registry: opts.registry },
    entry.dir,
  );
  try {
    await verifyPublished({
      name: entryPkg.name,
      version: entryPkg.version,
      registry: entrySettings.registry,
      cwd: entry.dir,
    });
    console.log(`Verified ${entryPkg.name}@${entryPkg.version}`);
    return '';
  } catch (error) {
    return `${entryPkg.name}@${entryPkg.version}: ${error.message}`;
  }
};

const verifyBatch = async (ordered, opts) => {
  const failures = [];
  for (const entry of ordered) {
    const failure = await verifyBatchEntry(entry, opts);
    if (failure) failures.push(failure);
  }
  if (failures.length) {
    throw new Error(`Batch verification failed:\n${failures.join('\n')}`);
  }
};

const program = new Command();
program
  .name('uilo-release')
  .description(t('cli.release.help.description'))
  .option('-a, --apply', t('cli.release.help.apply'))
  .option('-P, --no-publish', t('cli.release.help.publish'))
  .option('-T, --no-tag', t('cli.release.help.tag'))
  .option('-C, --no-commit', t('cli.release.help.commit'))
  .option('-b, --bump <type>', t('cli.release.help.bump'))
  .option('--reason <text>', 'Reason for non-patch version bump')
  .option('-l, --lang <locale>', t('cli.release.help.lang'))
  .option('-j, --json', t('cli.release.help.json'))
  .option('--registry <url>', t('cli.release.help.registry'))
  .option('--access <access>', t('cli.release.help.access'))
  .option('--otp <otp>', t('cli.release.help.otp'))
  .option('--stage', t('cli.release.help.stage'))
  .option('--defer-verify', t('cli.release.help.deferVerify'))
  .option('--no-docs', t('cli.release.help.noDocs'))
  .option('--no-build', t('cli.release.help.noBuild'))
  .option('--no-changelog', t('cli.release.help.noChangelog'))
  .option('--batch <dirs>', t('cli.release.help.batch'));
program.parse([process.argv[0], process.argv[1], ...rawArgs]);

const opts = program.opts();
const apply = Boolean(opts.apply);
const noPublish = opts.publish === false;
const noTag = opts.tag === false;
const noCommit = opts.commit === false;
const noDocs = opts.docs === false;
const noBuild = opts.build === false;
const noChangelog = opts.changelog === false;
const deferVerify = Boolean(opts.deferVerify);
const bump = opts.bump ?? '';

if (opts.batch) {
  const batch = takeOption(rawArgs, '--batch');
  const dirs = String(batch.value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => resolve(process.cwd(), item));
  const entries = dirs.map((dir) => {
    const { pkg } = readPackage(dir);
    const deps = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
    ]);
    return { dir, name: pkg.name, deps };
  });
  const forwarded = [...batch.rest, '--defer-verify'];
  const ordered = sortBatchEntries(entries);
  for (const entry of ordered) {
    console.log(`$ uilo-release --batch ${entry.name}`);
    execFileSync(process.execPath, [scriptPath, ...forwarded], {
      cwd: entry.dir,
      stdio: 'inherit',
      timeout: 30 * 60 * 1000,
    });
  }
  if (apply && opts.publish !== false) await verifyBatch(ordered, opts);
  process.exit(0);
}

const cwd = process.cwd();
const { pkgPath, pkg } = readPackage(cwd);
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

const settings = resolvePublishSettings(pkg, { access: opts.access, registry: opts.registry }, cwd);
const registryFlags = ['--registry', settings.registry, '--@uilo:registry=' + settings.registry];
const otpFlags = opts.otp ? ['--otp', opts.otp] : [];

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
  value: noChangelog
    ? t('cli.release.skip')
    : has('changelog')
      ? t('cli.release.runChangelog')
      : t('cli.release.skipNoScript'),
});
reporter.info('cli.release.build', {
  value: noBuild
    ? t('cli.release.skip')
    : has('build')
      ? t('cli.release.runBuild')
      : t('cli.release.none'),
});
reporter.info('cli.release.docs', {
  value: noDocs
    ? t('cli.release.skip')
    : kitRoot
      ? t('cli.release.docsKit')
      : has('docs:gen')
        ? t('cli.release.docsOther')
        : t('cli.release.none'),
});
reporter.info('cli.release.publish', {
  value: noPublish
    ? t('cli.release.skip')
    : t(opts.stage ? 'cli.release.publishStageValue' : 'cli.release.publishValue', {
        access: settings.access,
        registry: settings.registry,
      }),
});
reporter.info('cli.release.tag', { value: noTag ? t('cli.release.skip') : tag });
reporter.info('cli.release.commit', {
  value: noCommit ? t('cli.release.skip') : t('cli.release.commitValue'),
});

if (!apply) {
  console.log(`\n${t('cli.release.dryRunEnd')}`);
  process.exit(0);
}

if (bump === 'minor' || bump === 'major') {
  if (!opts.reason) {
    throw new Error('Non-patch releases require --reason <text> describing the change rationale.');
  }
}
pkg.version = version;
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
if (!noChangelog && has('changelog')) run('pnpm', ['run', 'changelog']);
if (!noBuild && has('build')) run('pnpm', ['run', 'build']);

if (!noDocs && kitRoot) {
  const parts = relative(kitRoot, cwd).split(sep);
  const category = parts[1];
  const subName = parts[2];
  if (category && subName && existsSync(join(kitRoot, 'scripts', 'docs-package.mjs'))) {
    run(
      process.execPath,
      [join(kitRoot, 'scripts', 'docs-package.mjs'), '--only', `${category}/${subName}`],
      kitRoot,
    );
  } else if (has('docs:gen')) {
    run('pnpm', ['run', 'docs:gen']);
  }
} else if (!noDocs && has('docs:gen')) {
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
    const message = [`chore(release): ${tag}`];
    if (bump === 'minor' || bump === 'major') message.push('', `Reason: ${opts.reason}`);
    run('git', ['commit', '--no-verify', '-m', message.join('\n')]);
  } else {
    reporter.info('cli.release.noChanges');
  }
}

if (!noTag) {
  if (out('git', ['tag', '--list', tag])) {
    reporter.info('cli.release.tagExists', { tag });
  } else {
    const message = [
      tag,
      ...(bump === 'minor' || bump === 'major' ? ['', `Reason: ${opts.reason}`] : []),
    ].join('\n');
    run('git', ['tag', '-a', tag, '-m', message]);
  }
}

if (!noPublish) {
  if (!FORMAL_VERSION.test(version)) {
    throw new Error(t('cli.release.error.badVersion', { version }));
  }
  if (out('npm', withRegistry(['view', `${name}@${version}`, 'version'], settings.registry))) {
    reporter.info('cli.release.exists', { name, version });
  } else if (opts.stage) {
    for (const item of listStaged(name, settings.registry)) {
      if (!item?.id || item.packageName !== name) continue;
      reporter.info('cli.release.stageReject', { id: item.id, version: item.version });
      run('npm', ['stage', 'reject', item.id, ...registryFlags, ...otpFlags]);
    }
    run('npm', [
      'stage',
      'publish',
      '--access',
      settings.access,
      '--tag',
      'latest',
      ...registryFlags,
    ]);
    const staged = listStaged(name, settings.registry).filter(
      (item) => item?.packageName === name && item.version === version,
    );
    if (staged.length !== 1) {
      throw new Error(t('cli.release.error.stageMissing', { name, version }));
    }
    reporter.info('cli.release.stageApprove', { id: staged[0].id });
    run('npm', ['stage', 'approve', staged[0].id, ...registryFlags, ...otpFlags]);
    if (deferVerify) reporter.info('cli.release.publishPending', { name, version });
    else {
      reporter.info('cli.release.verify', { name, version });
      await verifyPublished({ name, version, registry: settings.registry, cwd });
    }
  } else {
    run('npm', withRegistry(['publish', '--access', settings.access], settings.registry));
    if (deferVerify) reporter.info('cli.release.publishPending', { name, version });
    else {
      reporter.info('cli.release.verify', { name, version });
      await verifyPublished({ name, version, registry: settings.registry, cwd });
    }
  }
}

console.log(`\n${t('cli.release.done', { tag })}`);
