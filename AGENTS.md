# @uilo/cli-publish — 子项目规则

> 规则源：`docs/uilo-rules/`（submodule）。首次 clone 后执行 `git submodule update --init`。
> 本文件只写子仓特有内容；通用规则以规则源为准，不在此复制。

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

- `docs/uilo-rules/docs/agents/架构与仓库.md`
- `docs/uilo-rules/docs/agents/发布与更新.md`
- `docs/uilo-rules/docs/agents/安全与签名.md`
- `docs/uilo-rules/docs/agents/运维与发布.md`
- `docs/uilo-rules/docs/agents/测试框架.md`

## 红线

- 产物默认 GitHub/Gitee Release，站内兜底。
- 外部源必须 HTTPS + 域名校验 + sha256/签名校验。
- 发布后锁定；覆盖重发用内容指纹。

## 独立开发

- 先 `git submodule update --init`；规则在 `docs/uilo-rules/`。
- 内部包依赖走私有 registry（M1 内部包分发后可用）；在此之前请在根 workspace 内开发。
