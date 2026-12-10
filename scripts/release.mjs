#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const noPublish = args.includes('--no-publish');
const noTag = args.includes('--no-tag');
const noCommit = args.includes('--no-commit');
const bumpIndex = args.indexOf('--bump');
const bump = bumpIndex >= 0 ? args[bumpIndex + 1] : '';

const cwd = process.cwd();
const pkgPath = join(cwd, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const name = pkg.name;
if (!name?.startsWith('@uilo/')) throw new Error('不是 @uilo 包，无法发布');

let version = pkg.version;
if (bump) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (bump === 'major') version = `${major + 1}.0.0`;
  else if (bump === 'minor') version = `${major}.${minor + 1}.0`;
  else if (bump === 'patch') version = `${major}.${minor}.${patch + 1}`;
  else throw new Error(`未知 bump 类型：${bump}`);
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

console.log(`uilo-release ${tag}${apply ? '' : '（dry-run）'}`);
console.log(`- 版本：${pkg.version} -> ${version}${bump ? '' : '（未 bump，用当前）'}`);
console.log(`- changelog：${has('changelog') ? 'pnpm changelog' : '无脚本，跳过'}`);
console.log(`- build：${has('build') ? 'pnpm build' : '无'}`);
console.log(
  `- 文档：${kitRoot ? 'kit sync-readmes（聚合）' : has('docs:gen') ? 'pnpm docs:gen' : '无'}`,
);
console.log(`- 发布：${noPublish ? '跳过' : 'npm publish（当前 npm 配置，已存在跳过）'}`);
console.log(`- tag：${noTag ? '跳过' : tag}`);
console.log(`- 提交：${noCommit ? '跳过' : 'CHANGELOG/README/package.json'}`);

if (!apply) {
  console.log('\n================ dry-run 结束（加 --apply 执行）================');
  process.exit(0);
}

pkg.version = version;
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
if (has('changelog')) run('pnpm', ['run', 'changelog']);
if (has('build')) run('pnpm', ['run', 'build']);

if (!noPublish) {
  if (out('npm', ['view', `${name}@${version}`, 'version'])) {
    console.log(`已存在 ${name}@${version}，跳过发布`);
  } else {
    run('npm', ['publish', '--access', 'restricted']);
  }
}

if (!noTag) {
  if (out('git', ['tag', '--list', tag])) {
    console.log(`tag ${tag} 已存在，跳过`);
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
    console.log('无产物改动，跳过提交');
  }
}

console.log(`\n================ 发布完成：${tag} ================`);
