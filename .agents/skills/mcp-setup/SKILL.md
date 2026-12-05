---
name: mcp-setup
description: MCP 配置流程（自包含）：引导用户在 Gemini / Antigravity 中创建或完善 .agents/mcp_config.json（兼容 .gemini/settings.json），提供格式 demo，并以最少问题收集信息协助完成配置与启用。
---

# mcp-setup

## When to Use

- 用户尚未配置 MCP，但任务需要用 MCP 连接外部系统/工具
- 工作区缺少 `.agents/mcp_config.json`（或 `.gemini/settings.json`）或其中 `mcpServers` 为空

## Inputs（最小输入）

- 你要接入的 MCP server 类型/用途（必须）：例如"数据库查询/索引验证/内部网关工具"等
- 连接方式（二选一，必须用户确认）：
  - **HTTP(S) SSE URL**（用户提供 URL）
  - **本地命令启动**（用户提供 command/args 或你提供 demo 让用户补齐）

## Instructions

执行本流程前，先加载 `reference/instructions.md` 获取具体步骤。

**流程概述**（7 步）：
1. 检测是否已存在 MCP 配置
2. 尝试从本地开发环境配置推断
3. 最少信息收集
4. 一键完成配置
5. 官方格式 demo（按需查阅 `reference/examples/`）
6. 在 Gemini / Antigravity 中启用并验证连接
7. 记录

## Step Completion Gate (required)

- [ ] 已创建/更新 `.agents/mcp_config.json`（或 `.gemini/settings.json`），并在 Gemini / Antigravity 中启用对应 MCP server
- [ ] 暂不配置 MCP，改用非 MCP 的方式继续（说明限制与替代方案）

## Acceptance Criteria

- [ ] MCP 配置文件存在且 JSON 可解析
- [ ] `mcpServers` 至少包含一个 server，且 server 名称可被用户选择/复用
