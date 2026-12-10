const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, loadPage } = require('./previewTestHelpers');
const api = require('../utils/api');
const mcpGuide = require('../utils/mcpGuide');

function initMcpConnectPage(t, options = {}) {
  const env = setup(t);
  global.getApp = () => ({
    globalData: { token: options.loggedIn === false ? null : 'session-token', userInfo: null },
    getNavBarInfo: () => ({ statusBarHeight: 20, navBarHeight: 64, totalNavHeight: 84, menuButtonInfo: null })
  });
  global.getCurrentPages = () => [{ route: 'pages/mine/mine' }, { route: 'pages/mcpConnect/mcpConnect' }];

  const calls = {
    requests: [],
    clipboard: [],
    toasts: [],
    navigated: [],
    storageWrites: []
  };

  const origSetStorage = wx.setStorageSync;
  wx.setStorageSync = (key, value) => {
    calls.storageWrites.push({ key, value });
    return origSetStorage(key, value);
  };
  wx.getAccountInfoSync = () => ({ miniProgram: { envVersion: options.envVersion || 'develop' } });
  wx.setClipboardData = opts => { calls.clipboard.push(opts.data); opts.success?.(); };
  wx.showToast = opts => calls.toasts.push(opts.title);
  wx.navigateTo = opts => calls.navigated.push(opts.url);
  wx.navigateBack = () => calls.navigated.push('BACK');
  wx.switchTab = opts => calls.navigated.push(opts.url);

  if (options.loggedIn !== false) {
    origSetStorage('userInfo', { id: 42, token: 'session-token' });
  }

  wx.request = opts => {
    calls.requests.push(opts);
    if (options.onRequest) return options.onRequest(opts);
    if (opts.method === 'GET' && opts.url.endsWith('/user/mcp-token')) {
      opts.success?.({ statusCode: 200, data: options.credential || { exists: false } });
      opts.complete?.();
    } else if (['POST', 'PUT'].includes(opts.method) && opts.url.endsWith('/user/mcp-token')) {
      opts.success?.({ statusCode: 200, data: { token: 'ebh_mcp_42.secret_token_value_12345678901234567890123', expiresIn: -1 } });
      opts.complete?.();
    } else if (opts.method === 'DELETE' && opts.url.endsWith('/user/mcp-token')) {
      opts.success?.({ statusCode: 204 });
      opts.complete?.();
    }
  };

  const page = loadPage('../pages/mcpConnect/mcpConnect.js');
  page.onLoad();
  page.onShow();
  return { page, calls, ...env };
}

test('uses the production HTTPS MCP URL in release and development', t => {
  setup(t);
  wx.getAccountInfoSync = () => ({ miniProgram: { envVersion: 'release' } });
  assert.equal(api.getMcpUrl(), 'https://qmemorizezm.top/mcp');
  assert.equal(api.isLocalUrl(api.getMcpUrl()), false);

  wx.getAccountInfoSync = () => ({ miniProgram: { envVersion: 'develop' } });
  assert.equal(api.getMcpUrl(), 'https://qmemorizezm.top/mcp');
  assert.equal(api.isLocalUrl('http://localhost:8090/mcp'), true);
});

test('generates valid TOML/JSON templates without plaintext tokens and universal AI setup prompt with token', () => {
  const url = 'https://qmemorizezm.top/mcp';
  const token = 'ebh_mcp_99.abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG';

  const toml = mcpGuide.buildCodexToml(url);
  assert.match(toml, /\[mcp_servers\.ebbinghaus\]/);
  assert.match(toml, /url = "https:\/\/qmemorizezm\.top\/mcp"/);
  assert.match(toml, /bearer_token_env_var = "EBH_MCP_TOKEN"/);
  assert.equal(toml.includes(token), false);

  const cursor = JSON.parse(mcpGuide.buildCursorJson(url));
  assert.equal(cursor.mcpServers.ebbinghaus.url, url);
  assert.equal(cursor.mcpServers.ebbinghaus.headers.Authorization, 'Bearer <你的令牌>');

  const antigravity = JSON.parse(mcpGuide.buildAntigravityJson(url));
  assert.equal(antigravity.mcpServers.ebbinghaus.url, url);
  assert.equal(antigravity.mcpServers.ebbinghaus.headers.Authorization, 'Bearer <你的令牌>');

  const prompt = mcpGuide.buildUniversalSetupPrompt(url, token);
  assert.ok(prompt.includes(url));
  assert.ok(prompt.includes(token));
  assert.ok(prompt.includes('~/.codex/config.toml'));
  assert.ok(prompt.includes('~/.cursor/mcp.json'));
  assert.ok(prompt.includes('~/.gemini/config/mcp_config.json'));
});

test('issues, copies, regenerates, revokes token with confirmation and never persists token to storage', async t => {
  const { page, calls } = initMcpConnectPage(t, { envVersion: 'release' });

  // 初始状态：不自动签发，手动配置默认收起，正式版为生产地址
  assert.equal(page.data.mcpToken, '');
  assert.equal(page.data.manualOpen, false);
  assert.equal(page.data.mcpUrl, 'https://qmemorizezm.top/mcp');
  assert.deepEqual(calls.requests.map(request => request.method), ['GET']);

  // 未生成令牌时点击复制配置提示词，弹窗引导回第 1 步
  page.setData({ currentStep: 2 });
  page.onCopySetupPrompt();
  assert.equal(page.data.batchDialog.title, '请先生成令牌');
  page.confirmDialog();
  assert.equal(page.data.currentStep, 1);

  // 生成令牌
  page.onIssueTap();
  assert.equal(calls.requests.length, 2);
  assert.equal(calls.requests[1].method, 'POST');
  assert.equal(calls.requests[1].header.satoken, 'session-token');
  assert.ok(page.data.mcpToken.startsWith('ebh_mcp_42.'));
  assert.equal(calls.storageWrites.length, 0);

  // 复制令牌与复制一键配置提示词（自动带入令牌）
  page.onCopyToken();
  assert.equal(calls.clipboard[0], page.data.mcpToken);
  page.onCopySetupPrompt();
  assert.ok(calls.clipboard[1].includes(page.data.mcpToken));
  assert.ok(calls.clipboard[1].includes('https://qmemorizezm.top/mcp'));

  // 重新生成：先取消不发请求，再确认发请求
  page.onRegenerateTap();
  assert.equal(page.data.batchDialog.destructive, true);
  page.cancelDialog();
  assert.equal(calls.requests.length, 2);

  page.onRegenerateTap();
  page.confirmDialog();
  assert.equal(calls.requests.length, 3);
  assert.equal(calls.requests[2].method, 'PUT');

  // 撤销令牌：先取消不发请求，再确认发 DELETE 并清空内存令牌
  page.onRevokeTap();
  assert.equal(page.data.batchDialog.destructive, true);
  page.cancelDialog();
  assert.equal(calls.requests.length, 3);

  page.onRevokeTap();
  page.confirmDialog();
  assert.equal(calls.requests.length, 4);
  assert.equal(calls.requests[3].method, 'DELETE');
  assert.equal(page.data.mcpToken, '');
  assert.equal(calls.storageWrites.length, 0);
});

test('prevents duplicate issue requests and handles 401 auth expiration gracefully', t => {
  let pendingSuccess;
  const { page, calls } = initMcpConnectPage(t, {
    onRequest: opts => {
      if (opts.method === 'GET') {
        opts.success({ statusCode: 200, data: { exists: false } });
        return;
      }
      pendingSuccess = () => {
        opts.success?.({ statusCode: 401, data: { msg: '未登录' } });
        opts.complete?.();
      };
    }
  });

  page.onIssueTap();
  page.onIssueTap(); // 重复点击应被拦截
  assert.equal(calls.requests.length, 2);
  assert.equal(page.data.issuing, true);

  pendingSuccess();
  assert.equal(page.data.issuing, false);
  assert.equal(page.data.isLoggedIn, false);
  assert.equal(page.data.batchDialog.title, '登录提示');
  page.confirmDialog();
  assert.deepEqual(calls.navigated, ['/pages/login/login']);
});

test('reloads the existing credential without sending a generation request', t => {
  const token = 'ebh_mcp_42.existing-test-credential';
  const { page, calls } = initMcpConnectPage(t, { credential: { exists: true, token } });
  assert.equal(page.data.tokenStatus, 'active');
  assert.equal(page.data.mcpToken, token);
  page.onShow();
  page.onIssueTap();
  assert.deepEqual(calls.requests.map(request => request.method), ['GET', 'GET']);
  assert.equal(page.data.mcpToken, token);
});

test('reports a missing clipboard declaration without opening a manual-copy dialog', t => {
  const token = 'ebh_mcp_42.existing-test-credential';
  const { page, calls } = initMcpConnectPage(t, { credential: { exists: true, token } });
  wx.setClipboardData = opts => {
    assert.equal(opts.data, mcpGuide.buildUniversalSetupPrompt(page.data.mcpUrl, token));
    opts.fail({ errno: 112 });
  };
  page.onCopySetupPrompt();
  assert.equal(page.data.batchDialog, null);
  assert.deepEqual(calls.toasts, ['小程序未声明剪贴板权限']);
});

test('mine page navigates directly to mcpConnect page', t => {
  setup(t);
  global.getApp = () => ({ waitForDailyReview: () => Promise.resolve() });
  const navigated = [];
  wx.navigateTo = opts => navigated.push(opts.url);
  const mine = loadPage('../pages/mine/mine.js');
  mine.navigateToMcpConnect();
  assert.deepEqual(navigated, ['/pages/mcpConnect/mcpConnect']);
});
