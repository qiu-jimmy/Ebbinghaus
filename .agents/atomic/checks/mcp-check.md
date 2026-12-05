# MCP 检测与配置（atomic）

> **引用方式**：在 flow 的 instructions 中引用 `atomic/checks/mcp-check.md`

## 触发条件

当任务涉及数据库/存储（Mongo/SQL/TSDB 等）时，必须执行本检测。

## 执行步骤

1. **检测**：执行 `mcp-setup/reference/detect-and-select.md`
2. **处理未配置情况**（三选一，必须由用户确认）：
   - **配置 MCP**：转入 `mcp-setup` 完成配置后再继续设计
   - **跳过 MCP**：用户明确说"跳过 MCP" / "不需要 MCP"，Agent 记录跳过原因
   - **禁止 Agent 自行决定跳过**：即使是新建集合，也需用户确认是否跳过
3. **记录**：将结果写入文档记录区：
   - 已配置：`MCP server: {名称}`
   - 用户确认跳过：`MCP: 用户确认跳过，原因：{原因}`

落盘位置：
- 四步流程：`{功能文档目录}/设计方案.md`
- 小需求/bugfix：需求/方案记录文件
