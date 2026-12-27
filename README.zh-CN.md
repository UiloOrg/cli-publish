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

## 命令

### `uilo-release`

Uilo 包发布与版本管理

**用法**：`uilo-release [options]`

| 选项               | 类型    | 默认值 | 说明                                 |
| ------------------ | ------- | ------ | ------------------------------------ |
| `-a, --apply`      | boolean | —      | 执行发布（默认 dry-run）             |
| `-P, --no-publish` | boolean | —      | 跳过 npm publish                     |
| `-T, --no-tag`     | boolean | —      | 跳过 git tag                         |
| `-C, --no-commit`  | boolean | —      | 跳过 git commit                      |
| `-b, --bump`       | string  | —      | 版本递增类型 major \| minor \| patch |
| `-l, --lang`       | string  | —      | 输出语言                             |
| `-j, --json`       | boolean | —      | 结构化输出                           |

## 使用

在包目录预览发布流程：

```bash
pnpm exec uilo-release
```

执行版本递增、变更日志、构建、npm 发布、打标签与提交：

```bash
pnpm exec uilo-release --apply --bump patch
```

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
