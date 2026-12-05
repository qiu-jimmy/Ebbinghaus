# Skills 变更日志

## 2026-12-05

### 从 `.claude` 迁移并适配 Gemini / Antigravity 规范
- 将全部 8 个工程 Skill（`code-change`、`code-review`、`config-change`、`db-script`、`git-commit`、`mcp-setup`、`proto-update`、`skill-update`）及 `atomic/` 共享组件库迁移至 `.agents/` 目录。
- 将所有内部 `.claude/` 路径引用统一更新为 `.agents/`。
- 将 `mcp-setup` 及其示例从 Cursor 配置适配为 Gemini / Antigravity 配置（`.agents/mcp_config.json`，兼容 `.gemini/settings.json`）。
- 在仓库根目录新增 `GEMINI.md`，承载 Skill 调度、门禁与文档沉淀全局规则。
