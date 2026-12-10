// MCP 用户引导文案、通用 AI 自动配置提示词与各客户端手动配置模板

const TEST_REVIEW_PROMPT = '请用艾宾浩斯记忆助手查询我今天还有哪些卡片要复习，只查询，不修改数据。';

const TEST_IMPORT_PROMPT = '请读取我提供的 Word 或 Excel 文件，把内容整理成带标题和正文的记忆卡片，只生成批量导入预览，等我在小程序确认保存。';

/**
 * 生成发送给电脑 AI（Codex / Cursor / Antigravity）的一键自动配置提示词
 * 注意：仅在用户主动复制时拼入内存中的真实令牌，不写入日志或本地持久化
 * @param {string} mcpUrl
 * @param {string} token
 * @returns {string}
 */
function buildUniversalSetupPrompt(mcpUrl, token) {
  const safeUrl = String(mcpUrl || '').trim();
  const safeToken = String(token || '').trim();
  return [
    '请帮我在当前电脑上配置「艾宾浩斯记忆助手」的 Streamable HTTP MCP 服务（服务名 ebbinghaus）：',
    `- MCP 地址：${safeUrl}`,
    `- Bearer 认证令牌：${safeToken}`,
    '',
    '请根据你当前所处的客户端自动完成对应配置（保留我原有其他 MCP 配置，切勿把令牌写入任何项目代码仓库、日志或提交到 Git）：',
    `1. 如果你是 Codex：帮我设置系统环境变量 EBH_MCP_TOKEN 为上述令牌，并在 ~/.codex/config.toml（Windows 为 %USERPROFILE%\\.codex\\config.toml）中加入 [mcp_servers.ebbinghaus]，设置 url = "${safeUrl}" 和 bearer_token_env_var = "EBH_MCP_TOKEN"。`,
    `2. 如果你是 Cursor：在 ~/.cursor/mcp.json（Windows 为 %USERPROFILE%\\.cursor\\mcp.json）的 mcpServers 中合并加入 ebbinghaus，配置 url 为 "${safeUrl}" 与 headers.Authorization 为 "Bearer ${safeToken}"。`,
    `3. 如果你是 Antigravity：在 ~/.gemini/config/mcp_config.json（Windows 为 %USERPROFILE%\\.gemini\\config\\mcp_config.json）的 mcpServers 中合并加入 ebbinghaus，配置 url 为 "${safeUrl}" 与 headers.Authorization 为 "Bearer ${safeToken}"。`,
    '',
    '配置完成后，请告诉我如何重启客户端并新建对话以使连接生效。'
  ].join('\n');
}

/**
 * 生成 Codex 设置系统环境变量 EBH_MCP_TOKEN 的命令（使用占位符，不含真实令牌）
 * @param {'windows'|'macos'} os
 * @returns {string}
 */
function buildCodexEnvCommand(os) {
  if (os === 'macos') {
    return 'echo \'export EBH_MCP_TOKEN="粘贴你的令牌"\' >> ~/.zshrc\nsource ~/.zshrc';
  }
  return 'setx EBH_MCP_TOKEN "粘贴你的令牌"';
}

/**
 * 生成 Codex 手动配置 TOML 模板（使用环境变量名，不含明文令牌）
 * @param {string} mcpUrl
 * @returns {string}
 */
function buildCodexToml(mcpUrl) {
  const escapedUrl = String(mcpUrl || '').trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return [
    '[mcp_servers.ebbinghaus]',
    `url = "${escapedUrl}"`,
    'bearer_token_env_var = "EBH_MCP_TOKEN"'
  ].join('\n');
}

/**
 * 生成 Cursor 手动配置 JSON 模板（使用占位符，不含明文令牌）
 * @param {string} mcpUrl
 * @returns {string}
 */
function buildCursorJson(mcpUrl) {
  return JSON.stringify({
    mcpServers: {
      ebbinghaus: {
        url: String(mcpUrl || '').trim(),
        headers: {
          Authorization: 'Bearer <你的令牌>'
        }
      }
    }
  }, null, 2);
}

/**
 * 生成 Antigravity 手动配置 JSON 模板（使用占位符，不含明文令牌）
 * @param {string} mcpUrl
 * @returns {string}
 */
function buildAntigravityJson(mcpUrl) {
  return JSON.stringify({
    mcpServers: {
      ebbinghaus: {
        url: String(mcpUrl || '').trim(),
        headers: {
          Authorization: 'Bearer <你的令牌>'
        }
      }
    }
  }, null, 2);
}

/**
 * 判断令牌接口响应是否为登录失效
 * @param {Object} res
 * @returns {boolean}
 */
function isAuthExpiredResponse(res) {
  if (!res) return false;
  if (res.statusCode === 401 || res.statusCode === 403) return true;
  const body = res.data;
  if (body && typeof body === 'object') {
    if (body.code === 401 || body.status === 401) return true;
    const msg = String(body.msg || body.message || '');
    if (/未登录|登录.*失效|无效.*token|token.*无效|satoken/i.test(msg)) return true;
  }
  return false;
}

module.exports = {
  TEST_REVIEW_PROMPT,
  TEST_IMPORT_PROMPT,
  buildUniversalSetupPrompt,
  buildCodexEnvCommand,
  buildCodexToml,
  buildCursorJson,
  buildAntigravityJson,
  isAuthExpiredResponse
};
