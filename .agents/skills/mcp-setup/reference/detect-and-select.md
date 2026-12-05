# MCP 检测与选择

> **引用方式**：需要判断"是否存在 MCP"或"使用哪个 MCP"时引用本文件

## 配置读取范围约束（强制）

默认只允许读取"本地开发环境"相关配置：
- [√] 允许：`local` / `dev` / `development` / `docker-compose`
- [x] 禁止：`sit` / `uat` / `stage` / `prod` / `prd`

发现非本地配置文件时默认跳过。

## 1) 检测 MCP 是否已配置（强制）

按优先级检查 `{工作空间根目录}/.agents/mcp_config.json`、`.gemini/settings.json`（如存在也可兼容检查 `.cursor/mcp.json`），提取 `mcpServers` 下的 server 列表。

结论三选一：
- **未配置**：无 MCP 配置文件或 `mcpServers` 为空
- **已配置且唯一**：只有一个 server
- **已配置但多个**：存在多个 server

## 2) 推断应使用哪个 MCP（强制建议）

仅在"已配置但多个"时执行：

- 搜索与目标系统相关的证据：
  - Mongo：`mongodb://`、`getCollection(`
  - SQL：`jdbc:`、`dsn`、`gorm`
- 仅从 local/dev 配置提取系统类型

输出：推断理由 + 候选列表 + 最可能的一个
**禁止直接选**：需用户确认

## 3) 用户最小补充信息（强制）

| 情况 | 处理 |
|------|------|
| 未配置 MCP | 提示配置，转入 `mcp-setup` |
| 多个且无法推断 | 要求用户选择（只问 1 个问题） |

## 4) 记录选择结果（强制）

把确认的 MCP server 名称落盘到文档：

```markdown
## MCP 使用记录
- 目标：{例如"Mongo 索引设计"}
- 选用 MCP：`{mcp_server_name}`
- 选择依据：{引用代码/配置证据}
```

落盘位置：
- step2：`设计方案.md`
- step3：`执行步骤.md`
- bugfix/small：记录文件
