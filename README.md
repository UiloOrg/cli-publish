# @uilo/cli-publish

> Uilo 子应用发布与上传

## 安装

```bash
pnpm add -D @uilo/cli-publish
```

## 使用

通过 `@uilo/cli` 调用，或在脚本中导入 `@uilo/cli-publish`。

## 用途

按 Hub 发布 API 上传已签名 release。

## 命令

| 命令             | 说明     |
| ---------------- | -------- |
| `pnpm build`     | 构建     |
| `pnpm typecheck` | 类型检查 |
| `pnpm lint`      | 代码检查 |
| `pnpm test`      | 运行测试 |
| `pnpm format`    | 格式化   |

## 环境变量

无。

## 规则与克隆

- 共用规则：`docs/agents/AGENTS.md`；本仓差异：`AGENTS.md`。
- 独立克隆需带规则 submodule：`git clone --recurse-submodules <repo>`。
- 规则只在规则子仓修改，本仓只更新 submodule 指针。
