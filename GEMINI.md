# Gemini / Antigravity 项目开发与 Skill 调度规范

## 目录与组件约定

- **Skills 目录**：`.agents/skills/`（Gemini / Antigravity 自动发现各子目录下的 `SKILL.md`）
- **共享原子组件库**：`.agents/atomic/`（各 Skill 文档中引用的 `atomic/...` 路径均相对于 `.agents/`，即 `.agents/atomic/...`）
- **MCP 配置路径**：优先使用 `.agents/mcp_config.json`（兼容 `.gemini/settings.json`）

## 可用 Skill 清单（`.agents/skills/`）

| Skill | 适用场景 |
| :--- | :--- |
| `code-change` | 需求整理、方案设计、编码实现、测试验收、Bug 修复（含 `mode-feature` / `mode-small` / `mode-bugfix`） |
| `code-review` | 代码走读、分支对比、历史合并回溯与风险评估 |
| `config-change` | 配置变更、影响评估、多环境同步与回滚方案 |
| `db-script` | 数据库初始化、索引维护与数据修复脚本生成 |
| `proto-update` | `.proto` 定义变更、兼容性评估与代码生成 |
| `git-commit` | 生成 Conventional Commits 提交信息并经确认后提交 |
| `mcp-setup` | 检测并配置 `.agents/mcp_config.json`（或 `.gemini/settings.json`） |
| `skill-update` | 维护本仓库 `.agents/skills/` 与 `.agents/atomic/` 架构 |

## 输出规范

- 每次执行任务开头声明：`**当前引用 skills**：{skill_name}`
- 除了简单问答/咨询，其他研发与工程类请求都必须匹配 `.agents/skills/` 中的对应 Skill；若无匹配项，输出：`**无适用 skill**，原因：{实际原因}`，并列出不匹配的 skill 名称清单。

## 文档沉淀规范

- 当 Skill 包含文档沉淀要求时，必须严格遵守对应规范（如 `code-change` 中的 `doc-sedimentation.md`）。
- 在 Skill 结束、准备切换到下一步或提醒进入下一步前，必须自检文档沉淀是否完成；未完成则触发门禁并补齐，禁止跳过。

## 门禁规范

- 当 Skill 包含阶段门禁或确认门禁（Step Completion Gate / Decision Gate）时，必须严格遵守并等待用户确认，禁止私自跳过或自动进入下一步。
