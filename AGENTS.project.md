# @uilo/cli-publish — 子项目规则

> 共用规则与加载顺序：`docs/agents/AGENTS.md`；独立规则：`docs/agents.project/`。
> 本文件只写差异与强制项，不复制通用规则。

## 差异

- 定位：发布命令（站内/GitHub/Gitee/custom）。
- 命令：`pnpm install`、`pnpm build`、`pnpm test`、`pnpm typecheck`、`pnpm lint`

## 强制红线

- 产物默认 GitHub/Gitee Release，站内兜底。
- 外部源必须 HTTPS + 域名校验 + sha256/签名校验。
- 发布后锁定；覆盖重发用内容指纹。
