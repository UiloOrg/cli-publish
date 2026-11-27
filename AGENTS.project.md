# @uilo/cli-publish — 子项目规则

> 共用规则与加载顺序：`docs/agents/AGENTS.md`；独立规则：`docs/agents.project/`。
> 本文件只写差异与强制项，不复制通用规则。

## 差异

- 定位：发布命令（站内/GitHub/Gitee/custom）。
- 命令：`pnpm install`、`pnpm build`、`pnpm test`、`pnpm typecheck`、`pnpm lint`

## 强制读取

- `docs/agents/core/规则体系.md`（必读：规则分层、读取顺序、归属判定）
- `docs/agents/core/架构与仓库.md`
- `docs/agents/release/发布与更新.md`
- `docs/agents/security/安全与签名.md`
- `docs/agents/release/运维与发布.md`
- `docs/agents/testing/测试框架.md`

## 强制红线

- 产物默认 GitHub/Gitee Release，站内兜底。
- 外部源必须 HTTPS + 域名校验 + sha256/签名校验。
- 发布后锁定；覆盖重发用内容指纹。
