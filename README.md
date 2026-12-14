# @uilo/cli-publish

English | [简体中文](https://github.com/UiloOrg/cli-publish/blob/main/README.zh-CN.md)

> Auto-generated. Edit `content/zh-CN.md` in this package, then run `pnpm docs:gen`.

- Category: CLI
- Since: 0.1.2
- Repository: [UiloOrg/cli-publish](https://github.com/UiloOrg/cli-publish)
- Documentation: [uiloorg.github.io/cli/cli/cli-publish](https://uiloorg.github.io/cli/cli/cli-publish)

## Install

```bash
pnpm add @uilo/cli-publish
```

## API

### Functions

#### `publishApp`

```ts
publishApp(options: PublishOptions): Promise<PublishResult>
```

| Parameter | Type             | Default | Description |
| --------- | ---------------- | ------- | ----------- |
| `options` | `PublishOptions` | —       | —           |

**Returns**：`Promise<PublishResult>`

### Variables

| Variable         | Type     | Value                       | Description |
| ---------------- | -------- | --------------------------- | ----------- |
| `MANIFEST_FILE`  | `string` | `'resources.manifest.json'` | —           |
| `ARCHIVE_FILE`   | `string` | `'resources.tar.gz'`        | —           |
| `SIGNATURE_FILE` | `string` | `'resources.manifest.sig'`  | —           |

### Type definitions

#### `PublishSource`

| Field       | Type                                            | Default | Description |
| ----------- | ----------------------------------------------- | ------- | ----------- |
| `type`      | `'internal' \| 'github' \| 'gitee' \| 'custom'` | `—`     | —           |
| `url`       | `string`                                        | `—`     | —           |
| `priority?` | `number`                                        | `—`     | —           |
| `region?`   | `string`                                        | `—`     | —           |

#### `PublishOptions`

| Field             | Type              | Default | Description |
| ----------------- | ----------------- | ------- | ----------- |
| `projectDir`      | `string`          | `—`     | —           |
| `hubUrl`          | `string`          | `—`     | —           |
| `token`           | `string`          | `—`     | —           |
| `channel?`        | `string`          | `—`     | —           |
| `sources?`        | `PublishSource[]` | `—`     | —           |
| `countries?`      | `string[]`        | `—`     | —           |
| `pollIntervalMs?` | `number`          | `—`     | —           |
| `timeoutMs?`      | `number`          | `—`     | —           |

#### `PublishResult`

| Field    | Type     | Default | Description |
| -------- | -------- | ------- | ----------- |
| `taskId` | `string` | `—`     | —           |
| `status` | `string` | `—`     | —           |
