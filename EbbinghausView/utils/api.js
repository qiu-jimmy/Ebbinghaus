// API统一配置文件
// 用于管理所有API请求的基础地址
// 只需修改此文件中的BASE_URL，即可全局切换API地址

// 生产环境地址（正式版与兜底使用）
const PROD_BASE_URL = 'https://qmemorizezm.top';

// 开发环境地址（开发时使用，上线前切换为 PROD_BASE_URL）
const BASE_URL = 'http://localhost:8090';

/**
 * 判断地址是否为本地开发地址
 * @param {string} url
 * @returns {boolean}
 */
function isLocalUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/i.test(String(url || '').trim());
}

/**
 * 获取供桌面客户端配置的生产 MCP Streamable HTTP 地址
 * @returns {string}
 */
function getMcpUrl() {
  return PROD_BASE_URL + '/mcp';
}

/**
 * 检查响应是否是特定的500错误格式
 * 格式：{"timestamp":"2025-11-17 13:35:55","status":500,"error":"Internal Server Error","path":"/api/path"}
 * @param {Object} res 响应对象
 * @returns {Boolean} 是否是特定的500错误
 */
function isSpecific500Error(res) {
  if (!res || !res.data) {
    return false;
  }
  
  const data = res.data;
  // 检查是否是对象类型
  if (typeof data !== 'object') {
    return false;
  }
  
  // 检查HTTP状态码是否为500，或者响应数据中的status字段为500
  const is500Status = res.statusCode === 500 || data.status === 500;
  
  // 检查是否包含特定字段：timestamp, status, error, path
  if (is500Status && 
      data.timestamp && 
      data.error && 
      data.path) {
    return true;
  }
  
  return false;
}

/**
 * 检查响应是否为404未找到
 * @param {Object} res 响应对象
 * @returns {Boolean} 是否需要按404处理
 */
function isNotFoundError(res) {
  if (!res) {
    return false;
  }

  const statusCode = res.statusCode;
  if (statusCode === 404) {
    return true;
  }

  const data = res.data;
  if (data && typeof data === 'object') {
    return data.status === 404 || data.code === 404;
  }

  return false;
}

/**
 * 跳转到登录页面
 * 使用全局数据中的防抖标志，避免重复跳转
 */
function redirectToLogin() {
  const app = getApp();
  const globalData = app ? (app.globalData = app.globalData || {}) : {};

  if (!globalData.token) {
    return;
  }

  if (globalData.isRedirectingToLogin) {
    return;
  }

  globalData.isRedirectingToLogin = true;

  try {
    wx.removeStorageSync('userInfo');
  } catch (e) {
    console.error('清除用户信息失败:', e);
  }

  globalData.token = null;
  globalData.userInfo = null;

  wx.showToast({
    title: '登录已失效，请重新登录',
    icon: 'none',
    duration: 2000
  });

  setTimeout(() => {
    globalData.isRedirectingToLogin = false;
  }, 1500);
}

/**
 * 统一的请求封装函数
 * 自动处理特定的500错误，跳转到登录页面
 * @param {Object} options 请求配置，与wx.request的参数相同
 * @returns {RequestTask} 请求任务对象
 */
function request(options) {
  // 保存原始的success和fail回调
  const originalSuccess = options.success;
  const originalFail = options.fail;
  
  // 包装success回调
  options.success = function(res) {
    // 检查是否是特定的500错误或404
    if (isSpecific500Error(res)) {
      console.error('检测到特定的500错误，跳转到登录页面:', res.data);
      redirectToLogin();
      return; // 不执行原始success回调
    }

    if (isNotFoundError(res)) {
      console.error('检测到404未找到，跳转到登录页面');
      redirectToLogin();
      return;
    }

    // 正常情况，执行原始success回调
    if (originalSuccess) {
      originalSuccess(res);
    }
  };
  
  // 包装fail回调（虽然fail通常不会返回这种格式，但为了完整性也检查一下）
  options.fail = function(err) {
    // 如果err中包含响应数据，也检查一下
    if (err && err.data && isSpecific500Error({ data: err.data })) {
      console.error('检测到特定的500错误（在fail中），跳转到登录页面:', err.data);
      redirectToLogin();
      return; // 不执行原始fail回调
    }

    if (isNotFoundError(err)) {
      console.error('检测到404未找到（在fail中），跳转到登录页面');
      redirectToLogin();
      return;
    }

    // 正常情况，执行原始fail回调
    if (originalFail) {
      originalFail(err);
    }
  };
  
  // 调用原始的wx.request
  return wx.request(options);
}

// 导出BASE_URL、MCP地址派生与request函数供其他文件使用
module.exports = {
  PROD_BASE_URL: PROD_BASE_URL,
  BASE_URL: BASE_URL,
  isLocalUrl: isLocalUrl,
  getMcpUrl: getMcpUrl,
  request: request
};

