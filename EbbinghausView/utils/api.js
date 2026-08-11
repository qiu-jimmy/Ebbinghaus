// API统一配置文件
// 用于管理所有API请求的基础地址
// 只需修改此文件中的BASE_URL，即可全局切换API地址

// 生产环境地址（上线时使用）
// const BASE_URL = 'https://qmemorizezm.top';


// 开发环境地址（开发时使用，上线前注释掉上面的BASE_URL，取消注释下面的）
const BASE_URL = 'http://localhost:8090';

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
  
  // 如果正在跳转中，直接返回
  if (globalData.isRedirectingToLogin) {
    console.log('正在跳转到登录页面，忽略重复请求');
    return;
  }
  
  // 检查当前页面是否已经在登录页
  try {
    const pages = getCurrentPages();
    const currentPage = pages[pages.length - 1];
    const currentRoute = currentPage ? currentPage.route : '';
    if (currentRoute === 'pages/login/login') {
      console.log('当前已在登录页面，无需跳转');
      return;
    }
  } catch (err) {
    console.error('获取页面栈失败:', err);
  }
  
  // 设置防抖标志
  globalData.isRedirectingToLogin = true;
  
  // 清除本地存储的用户信息
  try {
    wx.removeStorageSync('userInfo');
  } catch (e) {
    console.error('清除用户信息失败:', e);
  }
  
  // 清除全局数据
  if (globalData) {
    globalData.token = null;
    globalData.userInfo = null;
  }
  
  // 延迟执行跳转，避免阻塞当前调用栈
  setTimeout(() => {
    try {
      wx.reLaunch({
        url: '/pages/login/login',
        success: () => {
          console.log('跳转到登录页面成功');
          setTimeout(() => {
            globalData.isRedirectingToLogin = false;
          }, 1000);
        },
        fail: (err) => {
          console.error('跳转到登录页面失败:', err);
          globalData.isRedirectingToLogin = false;
          // 如果 reLaunch 失败，尝试使用 redirectTo 作为兜底
          try {
            wx.redirectTo({
              url: '/pages/login/login',
              success: () => {
                console.log('使用 redirectTo 跳转成功');
              },
              fail: (fallbackErr) => {
                console.error('使用 redirectTo 跳转失败:', fallbackErr);
              }
            });
          } catch (fallbackException) {
            console.error('尝试 redirectTo 时发生异常:', fallbackException);
          }
        }
      });
    } catch (jumpErr) {
      console.error('执行跳转时发生异常:', jumpErr);
      globalData.isRedirectingToLogin = false;
    }
  }, 100);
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

// 导出BASE_URL和request函数供其他文件使用
module.exports = {
  BASE_URL: BASE_URL,
  request: request
};

