# 发布工具 @uilo/cli-publish

[English](https://github.com/UiloOrg/cli-publish/blob/main/README.md) | 简体中文

按版本规则生成变更日志、构建、发布包并打标签与提交。

**何时使用**：需要发布 @uilo 包并同步版本、标签和变更记录时使用。

- 分类：命令行
- 仓库：[UiloOrg/cli-publish](https://github.com/UiloOrg/cli-publish)
- 文档：[uiloorg.github.io/cli/zh-CN/cli/cli-publish](https://uiloorg.github.io/cli/zh-CN/cli/cli-publish)

## 安装

```bash
pnpm add @uilo/cli-publish
```

## 使用

```bash
pnpm exec uilo-release
pnpm exec uilo-release plan
```

准备发布 PR 所需的版本与文档变更：

```bash
pnpm exec uilo-release prepare-pr --bump minor --reason "说明新增能力"
```

发布前运行发布守卫，发布后校验公网 registry：

```bash
pnpm exec uilo-release prepublish-guard
pnpm exec uilo-release verify
```

需要本地执行版本递增、构建、发布、打标与提交时：

```bash
pnpm exec uilo-release --apply --bump patch
```

包内还提供 `publish:internal`（本地受限 registry）与 `audit:published-docs`（已发布文档源语言残留检查）。

## 命令

### `uilo-release`

Uilo 包发布与版本管理

**用法**：`uilo-release [options]`

| 选项               | 类型    | 默认值 | 说明                                              |
| ------------------ | ------- | ------ | ------------------------------------------------- |
| `-a, --apply`      | boolean | —      | 执行发布（默认 dry-run）                          |
| `-P, --no-publish` | boolean | —      | 跳过 npm stage publish                            |
| `-T, --no-tag`     | boolean | —      | 跳过 git tag                                      |
| `-C, --no-commit`  | boolean | —      | 跳过 git commit                                   |
| `-b, --bump`       | string  | —      | 版本递增类型 major \| minor \| patch              |
| `--reason`         | string  | —      | Reason for non-patch version bump                 |
| `-l, --lang`       | string  | —      | 输出语言                                          |
| `-j, --json`       | boolean | —      | 结构化输出                                        |
| `--registry`       | string  | —      | npm registry（缺省读 npm 配置）                   |
| `--access`         | string  | —      | 覆盖 publishConfig.access（public \| restricted） |
| `--otp`            | string  | —      | npm 2FA OTP                                       |
| `--stage`          | boolean | —      | 使用 npm stage publish（默认直接 npm publish）    |
| `--defer-verify`   | boolean | —      | 发布已提交，稍后批量校验                          |
| `--no-docs`        | boolean | —      | 跳过文档生成                                      |
| `--no-build`       | boolean | —      | 跳过构建                                          |
| `--no-changelog`   | boolean | —      | 跳过变更日志生成                                  |
| `--batch`          | string  | —      | 按依赖拓扑顺序发布多个包目录（逗号分隔）          |

## API

### 函数

#### `publishApp`

```ts
publishApp(options: PublishOptions): Promise<PublishResult>
```

| 参数      | 类型             | 默认值 | 说明 |
| --------- | ---------------- | ------ | ---- |
| `options` | `PublishOptions` | —      | —    |

**返回值**：`Promise<PublishResult>`

### 变量

| 变量             | 类型     | 值                          | 说明 |
| ---------------- | -------- | --------------------------- | ---- |
| `MANIFEST_FILE`  | `string` | `'resources.manifest.json'` | —    |
| `ARCHIVE_FILE`   | `string` | `'resources.tar.gz'`        | —    |
| `SIGNATURE_FILE` | `string` | `'resources.manifest.sig'`  | —    |

### 类型定义

#### `PublishSource`

| 字段        | 类型                                            | 默认值 | 说明 |
| ----------- | ----------------------------------------------- | ------ | ---- |
| `type`      | `'internal' \| 'github' \| 'gitee' \| 'custom'` | `—`    | —    |
| `url`       | `string`                                        | `—`    | —    |
| `priority?` | `number`                                        | `—`    | —    |
| `region?`   | `string`                                        | `—`    | —    |

#### `PublishOptions`

| 字段              | 类型              | 默认值 | 说明 |
| ----------------- | ----------------- | ------ | ---- |
| `projectDir`      | `string`          | `—`    | —    |
| `hubUrl`          | `string`          | `—`    | —    |
| `token`           | `string`          | `—`    | —    |
| `channel?`        | `string`          | `—`    | —    |
| `sources?`        | `PublishSource[]` | `—`    | —    |
| `countries?`      | `string[]`        | `—`    | —    |
| `pollIntervalMs?` | `number`          | `—`    | —    |
| `timeoutMs?`      | `number`          | `—`    | —    |

#### `PublishResult`

| 字段     | 类型     | 默认值 | 说明 |
| -------- | -------- | ------ | ---- |
| `taskId` | `string` | `—`    | —    |
| `status` | `string` | `—`    | —    |
