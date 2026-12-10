const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
const mcpGuide = require('../../utils/mcpGuide.js');
const batchDialog = require('../../utils/batchDialog.js');

Page({
  ...batchDialog,

  data: {
    navBarHeight: 0,
    batchDialog: null,
    isLoggedIn: false,
    currentStep: 1,
    issuing: false,
    revoking: false,
    tokenStatus: 'loading',
    // 真实令牌仅保存在当前页面内存中，不写入本地持久化、日志、分享或公开模板
    mcpToken: '',
    tokenPreview: '',
    mcpUrl: '',
    manualOpen: false,
    manualTab: 'codex',
    codexOs: 'windows',
    codexEnvCmd: '',
    codexToml: '',
    cursorJson: '',
    antigravityJson: '',
    faqOpen: false,
    testReviewPrompt: mcpGuide.TEST_REVIEW_PROMPT,
    testImportPrompt: mcpGuide.TEST_IMPORT_PROMPT
  },

  onLoad() {
    navBarUtils.setPageNavBarData(this, { log: false });
    this.initEndpointTemplates();
  },

  onShow() {
    this.syncLoginState();
    this.loadCredential();
  },

  onUnload() {
    // 离开页面时立即清空内存中的真实令牌
    this.unloaded = true;
    this.ownerId = null;
    this.data.mcpToken = '';
  },

  initEndpointTemplates() {
    const mcpUrl = api.getMcpUrl();
    this.setData({
      mcpUrl,
      codexEnvCmd: mcpGuide.buildCodexEnvCommand(this.data.codexOs),
      codexToml: mcpGuide.buildCodexToml(mcpUrl),
      cursorJson: mcpGuide.buildCursorJson(mcpUrl),
      antigravityJson: mcpGuide.buildAntigravityJson(mcpUrl)
    });
  },

  syncLoginState() {
    const userInfo = wx.getStorageSync('userInfo') || null;
    const token = userInfo && userInfo.token ? userInfo.token : '';
    const ownerId = userInfo && userInfo.id != null ? String(userInfo.id) : null;
    const accountChanged = this.ownerId && this.ownerId !== ownerId;

    if (!token || accountChanged) {
      this.ownerId = ownerId;
      this.setData({
        isLoggedIn: Boolean(token),
        tokenStatus: 'loading',
        mcpToken: '',
        tokenPreview: ''
      });
      return;
    }

    this.ownerId = ownerId;
    this.setData({ isLoggedIn: true });
  },

  getLoginToken() {
    const userInfo = wx.getStorageSync('userInfo');
    return userInfo && userInfo.token ? userInfo.token : '';
  },

  isCurrentSession(loginToken) {
    return !this.unloaded && this.getLoginToken() === loginToken;
  },

  loadCredential() {
    const loginToken = this.getLoginToken();
    if (!loginToken || this.data.issuing || this.data.revoking) return;
    const request = {};
    this.credentialRequest = request;
    this.setData({ tokenStatus: 'loading' });
    wx.request({
      url: api.BASE_URL + '/user/mcp-token',
      method: 'GET',
      header: { satoken: loginToken },
      success: res => {
        if (this.credentialRequest !== request || !this.isCurrentSession(loginToken)) return;
        if (mcpGuide.isAuthExpiredResponse(res)) {
          this.handleAuthExpired();
        } else if (res.statusCode === 200 && typeof res.data?.exists === 'boolean') {
          this.setSessionToken(res.data.token, res.data.exists);
        } else {
          this.setSessionToken('', false, 'error');
        }
      },
      fail: () => {
        if (this.credentialRequest === request && this.isCurrentSession(loginToken)) {
          this.setSessionToken('', false, 'error');
        }
      }
    });
  },

  promptLogin(content) {
    this.showDialog({
      title: '登录提示',
      content: content || '登录后即可生成和管理你的 MCP 连接令牌。',
      showCancel: true,
      cancelText: '暂不登录',
      confirmText: '去登录',
      success: res => {
        if (res.confirm) {
          wx.navigateTo({ url: '/pages/login/login' });
        }
      }
    });
  },

  handleAuthExpired() {
    try {
      wx.removeStorageSync('userInfo');
      wx.removeStorageSync('token');
    } catch (_) {}
    const app = typeof getApp === 'function' ? getApp() : null;
    if (app && app.globalData) {
      app.globalData.token = null;
      app.globalData.userInfo = null;
    }
    this.ownerId = null;
    this.setData({
      isLoggedIn: false,
      mcpToken: '',
      tokenPreview: ''
    });
    this.promptLogin('登录状态已失效，请重新登录后再试。');
  },

  setSessionToken(token, exists = Boolean(token), status) {
    const value = String(token || '').trim();
    const preview = value.length > 14 ? value.slice(0, 14) + '••••••••' : value;
    this.setData({
      mcpToken: value,
      tokenPreview: preview,
      tokenStatus: status || (value ? 'active' : (exists ? 'legacy' : 'empty'))
    });
  },

  onIssueTap() {
    if (this.data.issuing || this.data.revoking) return;
    const loginToken = this.getLoginToken();
    if (!loginToken) {
      this.promptLogin('登录后即可生成个人 MCP 连接令牌。');
      return;
    }
    if (this.data.tokenStatus === 'empty') this.requestIssueToken(loginToken);
  },

  onRegenerateTap() {
    if (this.data.issuing || this.data.revoking) return;
    const loginToken = this.getLoginToken();
    if (!loginToken) {
      this.promptLogin('登录后即可重新生成 MCP 连接令牌。');
      return;
    }
    this.showDialog({
      title: '重新生成令牌？',
      content: '重新生成后，旧令牌将立即失效。已在电脑客户端配置的旧令牌需要同步更新，否则将无法连接。',
      showCancel: true,
      cancelText: '取消',
      confirmText: '确认重新生成',
      destructive: true,
      success: res => {
        if (res.confirm) {
          this.requestIssueToken(loginToken, true);
        }
      }
    });
  },

  onRevokeTap() {
    if (this.data.issuing || this.data.revoking) return;
    const loginToken = this.getLoginToken();
    if (!loginToken) {
      this.promptLogin('登录后即可撤销 MCP 连接令牌。');
      return;
    }
    this.showDialog({
      title: '撤销连接令牌？',
      content: '撤销后，已配置此令牌的所有电脑客户端将立即失去访问权限。如需再次使用，可重新生成。',
      showCancel: true,
      cancelText: '取消',
      confirmText: '确认撤销',
      destructive: true,
      success: res => {
        if (res.confirm) {
          this.requestRevokeToken(loginToken);
        }
      }
    });
  },

  requestIssueToken(loginToken, regenerate = false) {
    if (!this.isCurrentSession(loginToken) || this.data.issuing || this.data.revoking) return Promise.resolve(false);
    this.credentialRequest = null;
    this.setData({ issuing: true });
    return new Promise(resolve => {
      wx.request({
        url: api.BASE_URL + '/user/mcp-token',
        method: regenerate ? 'PUT' : 'POST',
        header: {
          'Content-Type': 'application/json',
          satoken: loginToken
        },
        success: res => {
          if (!this.isCurrentSession(loginToken)) return resolve(false);
          if (mcpGuide.isAuthExpiredResponse(res)) {
            this.handleAuthExpired();
            resolve(false);
            return;
          }
          const issued = res.data && typeof res.data === 'object' ? res.data.token : '';
          if (res.statusCode === 200 && typeof issued === 'string' && issued.trim()) {
            this.setSessionToken(issued);
            wx.showToast({ title: '令牌已生成', icon: 'success' });
            resolve(true);
            return;
          }
          if (res.statusCode === 200 && res.data?.exists === true) {
            this.setSessionToken('', true);
            resolve(false);
            return;
          }
          wx.showToast({
            title: (res.data && (res.data.msg || res.data.message)) || '生成令牌失败，请稍后重试',
            icon: 'none'
          });
          resolve(false);
        },
        fail: () => {
          wx.showToast({ title: '网络异常，请稍后重试', icon: 'none' });
          resolve(false);
        },
        complete: () => {
          if (!this.unloaded) this.setData({ issuing: false });
        }
      });
    });
  },

  requestRevokeToken(loginToken) {
    if (!this.isCurrentSession(loginToken) || this.data.issuing || this.data.revoking) return Promise.resolve(false);
    this.credentialRequest = null;
    this.setData({ revoking: true });
    return new Promise(resolve => {
      wx.request({
        url: api.BASE_URL + '/user/mcp-token',
        method: 'DELETE',
        header: {
          satoken: loginToken
        },
        success: res => {
          if (!this.isCurrentSession(loginToken)) return resolve(false);
          if (mcpGuide.isAuthExpiredResponse(res)) {
            this.handleAuthExpired();
            resolve(false);
            return;
          }
          if (res.statusCode === 204 || res.statusCode === 200) {
            this.setSessionToken('');
            wx.showToast({ title: '令牌已撤销', icon: 'success' });
            resolve(true);
            return;
          }
          wx.showToast({
            title: (res.data && (res.data.msg || res.data.message)) || '撤销令牌失败，请稍后重试',
            icon: 'none'
          });
          resolve(false);
        },
        fail: () => {
          wx.showToast({ title: '网络异常，请稍后重试', icon: 'none' });
          resolve(false);
        },
        complete: () => {
          if (!this.unloaded) this.setData({ revoking: false });
        }
      });
    });
  },

  copyText(data, toastTitle) {
    if (typeof wx.setClipboardData !== 'function') {
      wx.showToast({ title: '当前微信版本不支持复制', icon: 'none' });
      return;
    }
    wx.setClipboardData({
      data,
      success: () => wx.showToast({ title: toastTitle, icon: 'none' }),
      fail: error => {
        const errno = Number(error?.errno);
        const message = String(error?.errMsg || '');
        let title = '复制失败，请重试';
        if (errno === 112 || /scope is not declared in the privacy agreement/i.test(message)) {
          title = '小程序未声明剪贴板权限';
        } else if (errno === 103 || errno === 104 || /privacy permission is not authorized/i.test(message)) {
          title = '请同意微信隐私授权后重试';
        }
        console.warn('[MCP] setClipboardData failed', Number.isFinite(errno) ? errno : 'unknown');
        wx.showToast({ title, icon: 'none' });
      }
    });
  },

  onCopyToken() {
    if (this.data.tokenStatus !== 'active') return;
    this.copyText(this.data.mcpToken, '已复制令牌，请妥善保管');
  },

  onCopyServerUrl() {
    this.copyText(this.data.mcpUrl, '已复制服务器地址');
  },

  onCopySetupPrompt() {
    if (this.data.tokenStatus !== 'active') {
      this.showDialog({
        title: '请先生成令牌',
        content: '复制自动配置提示词前，请先在第 1 步生成你的连接令牌。',
        showCancel: true,
        cancelText: '取消',
        confirmText: '去第 1 步',
        success: res => {
          if (res.confirm) {
            this.setData({ currentStep: 1 });
          }
        }
      });
      return;
    }
    const prompt = mcpGuide.buildUniversalSetupPrompt(this.data.mcpUrl, this.data.mcpToken);
    this.copyText(prompt, '已复制配置提示词，请仅发给本机 AI');
  },

  onCopyCodexEnv() {
    this.copyText(this.data.codexEnvCmd, '已复制环境变量命令');
  },

  onCopyConfigTemplate() {
    if (this.data.manualTab === 'codex') {
      this.copyText(this.data.codexToml, '已复制 Codex 配置模板');
    } else if (this.data.manualTab === 'cursor') {
      this.copyText(this.data.cursorJson, '已复制 Cursor 配置模板');
    } else {
      this.copyText(this.data.antigravityJson, '已复制 Antigravity 配置模板');
    }
  },

  onCopyTestReview() {
    this.copyText(this.data.testReviewPrompt, '已复制测试指令');
  },

  onCopyTestImport() {
    this.copyText(this.data.testImportPrompt, '已复制导入指令');
  },

  onSelectStep(e) {
    const step = Number(e.currentTarget.dataset.step);
    if (step >= 1 && step <= 3) {
      this.setData({ currentStep: step });
    }
  },

  onPrevStep() {
    if (this.data.currentStep > 1) {
      this.setData({ currentStep: this.data.currentStep - 1 });
    }
  },

  onNextStep() {
    if (this.data.currentStep < 3) {
      this.setData({ currentStep: this.data.currentStep + 1 });
    }
  },

  onToggleManual() {
    this.setData({ manualOpen: !this.data.manualOpen });
  },

  onSelectManualTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === 'codex' || tab === 'cursor' || tab === 'antigravity') {
      this.setData({ manualTab: tab });
    }
  },

  onSelectCodexOs(e) {
    const os = e.currentTarget.dataset.os === 'macos' ? 'macos' : 'windows';
    this.setData({
      codexOs: os,
      codexEnvCmd: mcpGuide.buildCodexEnvCommand(os)
    });
  },

  onToggleFaq() {
    this.setData({ faqOpen: !this.data.faqOpen });
  },

  onGoBatchUpload() {
    wx.navigateTo({ url: '/pages/batchUpload/batchUpload' });
  },

  onBackTap() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/mine/mine' });
    }
  }
});
