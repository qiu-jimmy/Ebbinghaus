# MCP 配置示例 - MySQL

> **何时查阅**：当需要配置 MySQL 类型的 MCP server 时查阅。
>
> **官方文档**：https://cursor.com/cn/docs/cli/mcp
>
> **MCP Server 目录**：https://cursor.com/docs/context/mcp/directory

## 查找可用的 MySQL MCP Server

1. 访问 [Gemini / Antigravity MCP Directory](https://cursor.com/docs/context/mcp/directory) 搜索 "mysql"
2. 或在 npm 搜索：`npm search mcp mysql`
3. 常见包名可能包括：`@f4ww4z/mcp-mysql-server`、`mysql-mcp-server` 等

## 命令方式配置模板（推荐）

使用 `mcprunner` 方式传递环境变量：

```json
{
  "mcpServers": {
    "项目名-mysql-环境": {
      "disabled": false,
      "timeout": 60,
      "command": "npx",
      "args": [
        "mcprunner",
        "MYSQL_HOST=127.0.0.1",
        "MYSQL_PORT=3306",
        "MYSQL_USER=your_username",
        "MYSQL_PASS=your_password",
        "MYSQL_DB=your_database",
        "ALLOW_INSERT_OPERATION=true",
        "ALLOW_UPDATE_OPERATION=true",
        "ALLOW_DELETE_OPERATION=false",
        "--",
        "npx",
        "-y",
        "@f4ww4z/mcp-mysql-server"
      ]
    }
  }
}
```

### 配置字段说明

| 字段 | 说明 |
|------|------|
| `disabled` | 设为 `false` 表示启用，配置后自动启动 |
| `timeout` | 连接超时时间（秒） |
| `MYSQL_HOST` | MySQL 主机地址 |
| `MYSQL_PORT` | MySQL 端口，默认 3306 |
| `MYSQL_USER` | 数据库用户名 |
| `MYSQL_PASS` | 数据库密码 |
| `MYSQL_DB` | 目标数据库名 |
| `ALLOW_INSERT_OPERATION` | 是否允许 INSERT 操作 |
| `ALLOW_UPDATE_OPERATION` | 是否允许 UPDATE 操作 |
| `ALLOW_DELETE_OPERATION` | 是否允许 DELETE 操作（建议设为 false） |

### 命名规范

MCP server 名称建议采用 `{项目名}-{类型}-{环境/用途}` 格式，便于识别和管理：

| 示例名称 | 说明 |
|----------|------|
| `csdp-mysql-dev` | CSDP 项目的 MySQL 开发环境 |
| `report-mysql-readonly` | 报表服务的 MySQL 只读连接 |
| `user-mysql-prod` | 用户服务的 MySQL 生产环境 |

## 实际配置示例

```json
{
  "mcpServers": {
    "support-mysql-dev": {
      "disabled": false,
      "timeout": 60,
      "command": "npx",
      "args": [
        "mcprunner",
        "MYSQL_HOST=200.200.4.189",
        "MYSQL_PORT=3306",
        "MYSQL_USER=root",
        "MYSQL_PASS=YjBlNmQwYjIz",
        "MYSQL_DB=service_portal",
        "ALLOW_INSERT_OPERATION=true",
        "ALLOW_UPDATE_OPERATION=true",
        "ALLOW_DELETE_OPERATION=false",
        "--",
        "npx",
        "-y",
        "@f4ww4z/mcp-mysql-server"
      ]
    }
  }
}
```

## 配置完成后

1. 设置 `"disabled": false` 后，MCP server 会自动启动
2. Gemini / Antigravity Settings → MCP → 找到对应 server 名称
3. 确认状态变为绿色 [√]
4. 如遇问题，点击 "Show Output" 查看日志

## 注意事项

- 使用 `mcprunner` 方式可以更方便地传递多个环境变量
- 密码中的特殊字符可能需要适当转义
- 建议在开发环境将 `ALLOW_DELETE_OPERATION` 设为 `false`，避免误操作
- `timeout` 参数可根据网络情况调整
