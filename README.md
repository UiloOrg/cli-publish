# Release CLI @uilo/cli-publish

English | [简体中文](https://github.com/UiloOrg/cli-publish/blob/main/README.zh-CN.md)

Runs the release flow: changelog, build, publish, tags and commits according to version rules.

**When to use**: Use when releasing an @uilo package with version, tag and changelog updates.

- Category: CLI
- Repository: [UiloOrg/cli-publish](https://github.com/UiloOrg/cli-publish)
- Documentation: [uiloorg.github.io/cli/cli/cli-publish](https://uiloorg.github.io/cli/cli/cli-publish)

## Install

```bash
pnpm add @uilo/cli-publish
```

## Usage

```bash
pnpm exec uilo-release
pnpm exec uilo-release plan
```

Prepare release files for a release PR:

```bash
pnpm exec uilo-release prepare-pr --bump minor --reason "describe the new capability"
```

Run the prepublish guard before publishing and verify the public registry after publishing:

```bash
pnpm exec uilo-release prepublish-guard
pnpm exec uilo-release verify
```

Apply a version bump, build, publish, tag and commit locally when needed:

```bash
pnpm exec uilo-release --apply --bump patch
```

The package also exposes `publish:internal` for the local restricted registry and `audit:published-docs` for checking published documentation language residue.

## Commands

### `uilo-release`

Uilo package release and versioning

**Usage**: `uilo-release [options]`

| Options            | Type    | Default | Description                                                                |
| ------------------ | ------- | ------- | -------------------------------------------------------------------------- |
| `-a, --apply`      | boolean | —       | Execute the release (dry-run by default)                                   |
| `-P, --no-publish` | boolean | —       | Skip npm stage publish                                                     |
| `-T, --no-tag`     | boolean | —       | Skip git tag                                                               |
| `-C, --no-commit`  | boolean | —       | Skip git commit                                                            |
| `-b, --bump`       | string  | —       | Bump type: major \| minor \| patch                                         |
| `--reason`         | string  | —       | Reason for non-patch version bump                                          |
| `-l, --lang`       | string  | —       | Output language                                                            |
| `-j, --json`       | boolean | —       | Structured output                                                          |
| `--registry`       | string  | —       | npm registry (defaults to npm config)                                      |
| `--access`         | string  | —       | Override publishConfig.access (public \| restricted)                       |
| `--otp`            | string  | —       | npm 2FA OTP                                                                |
| `--stage`          | boolean | —       | Use npm stage publish (defaults to direct npm publish)                     |
| `--defer-verify`   | boolean | —       | Publish submitted; verify later in batch                                   |
| `--no-docs`        | boolean | —       | Skip docs generation                                                       |
| `--no-build`       | boolean | —       | Skip build                                                                 |
| `--no-changelog`   | boolean | —       | Skip changelog generation                                                  |
| `--batch`          | string  | —       | Release multiple package directories in dependency order (comma separated) |

## API

### Functions

#### `publishApp`

```ts
publishApp(options: PublishOptions): Promise<PublishResult>
```

| Parameter | Type             | Default | Description |
| --------- | ---------------- | ------- | ----------- |
| `options` | `PublishOptions` | —       | —           |

**Returns**: `Promise<PublishResult>`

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
