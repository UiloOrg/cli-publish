# @uilo/cli-publish — 子项目规则

> 共享规则：`docs/agents/`（由根仓生成，勿手改）；独立规则：`docs/agents.local/`。
> 本文件写子仓定位、命令与独立规则；共享规则按需生成。

## 定位

发布命令（站内/GitHub/Gitee/custom）。

## 命令

```bash
pnpm install
pnpm build
pnpm test
pnpm typecheck
pnpm lint
```

## 改动面 → 先读

- `docs/agents/架构与仓库.md`
- `docs/agents/发布与更新.md`
- `docs/agents/安全与签名.md`
- `docs/agents/运维与发布.md`
- `docs/agents/测试框架.md`

## 红线

- 产物默认 GitHub/Gitee Release，站内兜底。
- 外部源必须 HTTPS + 域名校验 + sha256/签名校验。
- 发布后锁定；覆盖重发用内容指纹。

## 独立开发

- 共享规则已随仓生成在 `docs/agents/`；独立规则写 `docs/agents.local/`。
- 内部包依赖走私有 registry（M1 内部包分发后可用）；在此之前请在根 workspace 内开发。
