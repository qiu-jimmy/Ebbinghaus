# MCP 配置示例 - Mongo

> **何时查阅**：当需要配置 MongoDB 类型的 MCP server 时查阅。
>
> **官方文档**：https://cursor.com/cn/docs/cli/mcp

## 命令方式（推荐）

使用官方 `mongodb-mcp-server` 包：

```json
{
  "mcpServers": {
    "项目名-mongo-环境": {
      "disabled": false,
      "timeout": 60,
      "command": "npx",
      "args": ["-y", "mongodb-mcp-server"],
      "env": {
        "MDB_MCP_CONNECTION_STRING": "mongodb://username:password@host:port/database"
      }
    }
  }
}
```

### 命名规范

MCP server 名称建议采用 `{项目名}-{类型}-{环境/用途}` 格式，便于识别和管理：

| 示例名称 | 说明 |
|----------|------|
| `csdp-mongo-dev` | CSDP 项目的 MongoDB 开发环境 |
| `csdp-mongo-sit` | CSDP 项目的 MongoDB SIT 环境 |
| `order-mongo-readonly` | 订单服务的 MongoDB 只读连接 |

**说明**：
- `disabled`：设为 `false` 表示启用，配置保存后自动启动
- `timeout`：连接超时时间（秒），建议设为 60
- `command`：使用 `npx` 运行 MongoDB MCP Server
- `args`：`-y` 自动确认安装，`mongodb-mcp-server` 是官方包名
- `MDB_MCP_CONNECTION_STRING`：MongoDB 连接字符串（注意：密码中的特殊字符需 URL 编码，如 `#` → `%23`）

## 配置完成后

1. Gemini / Antigravity Settings → MCP → 找到 `mongo`
2. 启用开关，等待状态变为绿色 [√]
3. 如遇问题，点击 "Show Output" 查看日志

## 常见问题

| 问题 | 解决方案 |
|------|----------|
| 包不存在 404 | 确认包名为 `mongodb-mcp-server`（不是 `@modelcontextprotocol/server-mongodb`） |
| 连接失败 | 检查网络是否可达、密码特殊字符是否已 URL 编码 |
| 状态红色 | 点击 "Show Output" 查看详细错误日志 |
