# MCP 配置流程 - 执行步骤

> **何时查阅**：当确定要执行 MCP 配置流程时，加载本文件获取具体执行步骤。

必须遵循：`atomic/workflows/change-workstyle.md`。
进度展示（强制）：遵循 `atomic/display/progress-display.md`。

## 1) 检测是否已存在 MCP 配置（强制）

- 按优先级检查 `{工作空间根目录}/.agents/mcp_config.json` 与 `.gemini/settings.json`（若存在也可兼容参考 `.cursor/mcp.json`）
  - 若存在且 `mcpServers` 非空：**不得重复提醒用户配置**；仅在用户明确要求新增/调整某个 server 时才继续本流程
  - 若存在但缺目标 server：增量补齐配置
  - 若不存在：创建 `{工作空间根目录}/.agents/mcp_config.json`

## 2) 尝试从本地开发环境配置推断（强制建议）

目标：减少向用户追问，尽可能基于仓库证据给出可选项。

当 `.agents/mcp_config.json`（及 `.gemini/settings.json`）不存在或 `mcpServers` 为空时，先在仓库内搜索"本地开发环境配置"的常见线索（存在即可）：

- 环境变量文件：`.env` / `.env.local` / `.env.development`
- 配置目录：`configs/`、`config/`、`config-dev/`、`config-local/`
- 容器编排：`docker-compose.yml` / `docker-compose.dev.yml`
- README/脚本：`Makefile` / `scripts/` / `README.md`（查找 MCP/工具启动说明）

配置读取范围约束（强制）：

- 默认只允许读取 **local/dev/development** 相关配置与片段
- **默认跳过** `sit/uat/stage/prod/prd` 环境配置（不读取、不解析、不引用其中信息）
- 仅当用户主动提及要读取某个非本地环境配置文件/目录时，才在获得用户明确授权后读取

若找到疑似 MCP 相关信息（例如 server URL、启动命令、端口、服务名）：

- 输出候选清单（1～3 个即可），并让用户选择是否"一键完成配置"

若未找到可用的 local/dev 配置线索：只问用户 1 个最小问题，请用户提供"本地开发环境配置文件"的路径（例如 `.env.local`、`config-local/xxx.yaml` 等）；否则进入下一节"最少信息收集"，只问必要信息。

## 3) 最少信息收集（强制）

你只问用户必要信息，默认不追问无关细节：

- **server 名称**：采用 `{项目名}-{类型}-{环境/用途}` 格式，便于识别和管理
  - 示例：`csdp-mongo-dev`、`order-mysql-readonly`、`erp-mssql-prod`
  - 避免使用过于通用的名称（如 `mongo`、`db`），因为多项目/多环境时会混淆
- **连接方式**：
  - 若选 URL：需要 `url`
  - 若选命令：需要 `command` 与 `args`

## 4) 一键完成配置（可选，需用户确认）

当你已具备足够信息（来自"推断结果"或用户输入）时，提供门禁让用户选择：

- [ ] 一键写入/更新 `{工作空间根目录}/.agents/mcp_config.json`
- [ ] 我先确认配置内容（只输出 JSON，不落盘）

执行规则：

- 一键写入时，只做**增量更新**（保留用户已有的 `mcpServers`，仅新增/更新目标 server）
- 配置写入后，回显：server 名称列表（不回显敏感信息）

## 5) 官方格式 demo

配置文件路径：`{工作空间根目录}/.agents/mcp_config.json`（Gemini CLI 也可写入 `.gemini/settings.json`）

两种连接方式：
- **命令方式**：`command` + `args`（适合本地启动的 MCP server，推荐使用 `mcprunner` 传递环境变量）
- **URL 方式**：`url`（适合 HTTP SSE 形式的 MCP server）

### 自动启动配置

在 MCP server 配置中添加以下字段可实现配置后自动启动：

```json
{
  "mcpServers": {
    "server-name": {
      "disabled": false,
      "timeout": 60,
      "command": "...",
      "args": [...]
    }
  }
}
```

| 字段 | 说明 |
|------|------|
| `disabled` | 设为 `false` 表示启用，配置保存后自动启动 |
| `timeout` | 连接超时时间（秒），建议设为 60 |

按需查阅对应示例：
- Mongo：`reference/examples/mongo.md`
- MySQL：`reference/examples/mysql.md`
- URL/SSE 方式：`reference/examples/url-sse.md`

## 6) 在 Gemini / Antigravity 中启用（强制建议）

- 保存 `.agents/mcp_config.json`（或 `.gemini/settings.json`）后，在 Antigravity MCP 面板或 Gemini CLI 中刷新并启用对应 server
- 若有状态指示：确认连接正常后再开始依赖 MCP 的任务

## 7) 记录（强制建议）

配置完成后，建议把以下信息记录到 `{功能文档目录}` 的 `设计方案.md` 或记录文件中：

- MCP server 名称
- 用途（为什么需要）
