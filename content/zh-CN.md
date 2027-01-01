## 使用

在包目录预览发布流程或生成版本计划：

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
