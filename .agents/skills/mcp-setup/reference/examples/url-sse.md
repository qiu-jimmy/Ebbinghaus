# MCP 配置示例 - URL/SSE 方式

> **何时查阅**：当 MCP server 以 HTTP SSE 形式提供服务时查阅。
>
> **官方文档**：https://cursor.com/cn/docs/cli/mcp

## URL 方式配置（HTTP SSE）

适用于远程托管的 MCP server，通过 HTTP Server-Sent Events (SSE) 提供服务。

```json
{
  "mcpServers": {
    "项目名-服务名-环境": {
      "disabled": false,
      "timeout": 60,
      "url": "http://localhost:5235/gateway/service/sse"
    }
  }
}
```

**说明**：
- `disabled`：设为 `false` 表示启用，配置保存后自动启动
- `timeout`：连接超时时间（秒），建议设为 60
- `mcpServers` 的 key 就是 **MCP server 名称**，后续在 Gemini / Antigravity 里启用也用这个名字
- `url`：MCP server 的 SSE 端点地址

### 命名规范

MCP server 名称建议采用 `{项目名}-{服务名}-{环境/用途}` 格式：

| 示例名称 | 说明 |
|----------|------|
| `csdp-gateway-dev` | CSDP 项目的网关服务开发环境 |
| `internal-tools-prod` | 内部工具服务生产环境 |
| `ai-assistant-api` | AI 助手 API 服务 |

## 带认证的 URL 配置

如果 MCP server 需要认证，可以在 URL 中包含 token 或通过 headers：

```json
{
  "mcpServers": {
    "csdp-api-dev": {
      "disabled": false,
      "timeout": 60,
      "url": "http://localhost:5235/gateway/service/sse",
      "headers": {
        "Authorization": "Bearer your-token-here"
      }
    }
  }
}
```

## 配置完成后

1. Gemini / Antigravity Settings → MCP → 找到对应 server 名称
2. 启用开关，等待状态变为绿色 [√]
3. 如遇问题，点击 "Show Output" 查看日志

## URL vs 命令方式对比

| 方式 | 适用场景 | 优点 | 缺点 |
|------|----------|------|------|
| URL (SSE) | 远程/托管 MCP server | 无需本地安装 | 依赖网络 |
| Command (stdio) | 本地 MCP server | 离线可用 | 需要安装依赖 |
