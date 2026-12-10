const previewDraft = require('./utils/previewDraft.js');
// app.js
const api = require('./utils/api.js');

App({
  globalData: {
    statusBarHeight: 0,
    navBarHeight: 0,
    totalNavHeight: 0,
    menuButtonInfo: null,
    systemInfo: null,
    userInfo: null,
    token: null,  // 保存登录token
    dailyReviewPromise: null  // 每日复习请求的Promise，用于其他请求等待
  },
  
  onLaunch() {
    try {
      previewDraft.cleanupOrphans();
    } catch (error) {
      console.warn('未能清理预览残留目录', error);
    }
    // 拦截全局wx.request与wx.showToast，实现静默续期并杜绝token暴露
    this.interceptWxRequest();
    this.interceptWxToast();
    // 静默检查小程序更新（下次冷启动自动生效，不打扰用户）
    this.setupSilentUpdate();
    
    // 展示本地存储能力
    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)
    
    // 获取系统信息
    const systemInfo = wx.getSystemInfoSync();
    this.globalData.statusBarHeight = systemInfo.statusBarHeight;
    this.globalData.systemInfo = systemInfo;
    
    // 计算导航栏高度
    this.calculateNavBarHeight();
    
    // 初始化登录信息（从存储中读取）
    try {
      const userInfo = wx.getStorageSync('userInfo');
      if (userInfo) {
        this.globalData.userInfo = userInfo;
        this.globalData.token = userInfo.token;
      }
    } catch (err) {
      console.error('初始化登录信息失败:', err);
    }
    
    // 检查并执行每日复习请求
    this.checkAndRequestDailyReview();
  },

  /**
   * 拦截全局wx.request，统一处理特定的500错误
   */
  interceptWxRequest() {
    // 保存原始的wx.request
    const originalRequest = wx.request;
    const that = this;
    
    // 防抖标志与并发静默续期 Promise 锁
    let isRedirecting = false;
    let silentRefreshPromise = null;

    // 检测 Sa-Token 返回的 token 无效 / 过期响应（兼容 JSON 对象和 responseType:'text' 字符串）
    function isTokenInvalidError(res) {
      if (!res || res.data === undefined || res.data === null) {
        return false;
      }
      let data = res.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch (e) {
          return /token\s*无效|未能读取到有效\s*token|token\s*已过期/i.test(data);
        }
      }
      if (!data || typeof data !== 'object') {
        return false;
      }
      const msg = String(data.msg || data.message || '');
      if (data.code === 401 || res.statusCode === 401) {
        return true;
      }
      if ((data.code === 500 || res.statusCode === 500) &&
          /token\s*无效|未能读取到有效\s*token|token\s*已过期|登录状态已失效|已被顶下线|已被踢下线/i.test(msg)) {
        return true;
      }
      return false;
    }

    // 静默通过 wx.login 重新换取新 token（并发请求复用同一个 Promise）
    function silentRefreshToken() {
      if (silentRefreshPromise) {
        return silentRefreshPromise;
      }
      silentRefreshPromise = new Promise((resolve, reject) => {
        wx.login({
          success: (loginRes) => {
            if (!loginRes || !loginRes.code) {
              reject(new Error('wx.login 未返回 code'));
              return;
            }
            originalRequest({
              url: api.BASE_URL + '/user/login',
              method: 'POST',
              header: { 'Content-Type': 'application/json' },
              data: { code: loginRes.code },
              success: (res) => {
                if (res.statusCode === 200 && res.data && res.data.code === 1 && res.data.data && res.data.data.token) {
                  const userData = res.data.data;
                  const prevStored = wx.getStorageSync('userInfo') || {};
                  const nextUserInfo = Object.assign({}, prevStored, {
                    id: userData.id,
                    openid: userData.openid,
                    token: userData.token
                  });
                  try {
                    wx.setStorageSync('userInfo', nextUserInfo);
                  } catch (e) {}
                  if (that && that.globalData) {
                    that.globalData.token = userData.token;
                    that.globalData.userInfo = nextUserInfo;
                  }
                  resolve(userData.token);
                } else {
                  reject(new Error('静默续期登录失败'));
                }
              },
              fail: (err) => reject(err)
            });
          },
          fail: (err) => reject(err)
        });
      }).finally(() => {
        silentRefreshPromise = null;
      });
      return silentRefreshPromise;
    }
    
    // 检查响应是否是特定的500错误格式
    // 格式：{"timestamp":"2025-11-17 13:35:55","status":500,"error":"Internal Server Error","path":"/api/path"}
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
    
    function isNotFoundError(res) {
      if (!res) {
        return false;
      }

      if (res.statusCode === 404) {
        return true;
      }

      const data = res.data;
      if (data && typeof data === 'object') {
        return data.status === 404 || data.code === 404;
      }

      return false;
    }

    // 跳转到登录页面（仅在已登录用户凭证失效时按需引导，游客态不强制跳转）
    function redirectToLogin() {
      const hasToken = !!(that && that.globalData && that.globalData.token);
      if (!hasToken) {
        return;
      }

      if (isRedirecting) {
        return;
      }

      try {
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        const currentRoute = currentPage ? currentPage.route : '';
        if (currentRoute === 'pages/login/login') {
          return;
        }
      } catch (e) {
        console.error('获取页面栈失败:', e);
      }

      isRedirecting = true;

      try {
        wx.removeStorageSync('userInfo');
      } catch (e) {
        console.error('清除用户信息失败:', e);
      }

      if (that && that.globalData) {
        that.globalData.token = null;
        that.globalData.userInfo = null;
      }

      wx.showToast({
        title: '登录已失效，请重新登录',
        icon: 'none',
        duration: 2000
      });

      setTimeout(() => {
        isRedirecting = false;
      }, 1500);
    }
    
    // 包装后的 wx.request（兼容只读属性的 Object.defineProperty 挂载）
    const wrappedRequest = function(options) {
      // 保存原始的success和fail回调
      const originalSuccess = options.success;
      const originalFail = options.fail;
      const requestUrl = String(options.url || '');
      const isLoginRequest = requestUrl.indexOf('/user/login') !== -1;

      // 包装success回调
      options.success = function(res) {
        // 1. 检测到 Sa-Token 无效/过期：自动静默续期并重放当前请求
        if (!isLoginRequest && !options._retriedAfterRefresh && isTokenInvalidError(res)) {
          const hadToken = !!(
            (options.header && options.header.satoken) ||
            (that && that.globalData && that.globalData.token) ||
            (wx.getStorageSync('userInfo') && wx.getStorageSync('userInfo').token)
          );
          if (hadToken) {
            silentRefreshToken().then((newToken) => {
              const retryOptions = Object.assign({}, options, {
                _retriedAfterRefresh: true,
                header: Object.assign({}, options.header || {}, { satoken: newToken }),
                success: originalSuccess,
                fail: originalFail
              });
              originalRequest(retryOptions);
            }).catch(() => {
              redirectToLogin();
              if (originalSuccess) {
                // 脱敏后再回调，绝不透传原始 token
                const safeRes = Object.assign({}, res, {
                  data: { code: 401, msg: '登录状态已失效，请重新登录', data: null }
                });
                originalSuccess(safeRes);
              }
            });
            return;
          }
        }

        // 2. 检查是否是特定的500错误
        if (isSpecific500Error(res)) {
          console.error('检测到特定的500错误');
          redirectToLogin();
          return;
        }

        if (isNotFoundError(res)) {
          console.error('检测到404未找到');
          redirectToLogin();
          return;
        }

        // 正常情况，执行原始success回调
        if (originalSuccess) {
          originalSuccess(res);
        }
      };

      // 包装fail回调
      options.fail = function(err) {
        if (err && err.data && isSpecific500Error({ data: err.data })) {
          redirectToLogin();
          return;
        }
        if (isNotFoundError(err)) {
          redirectToLogin();
          return;
        }
        if (originalFail) {
          originalFail(err);
        }
      };

      return originalRequest(options);
    };

    try {
      Object.defineProperty(wx, 'request', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: wrappedRequest
      });
    } catch (e) {
      try {
        wx.request = wrappedRequest;
      } catch (e2) {}
    }
  },

  /**
   * 拦截 wx.showToast，全局兜底防止任何 token / UUID 敏感串被展示在界面上
   */
  interceptWxToast() {
    const originalShowToast = wx.showToast;
    if (typeof originalShowToast !== 'function') return;
    const safeShowToast = function(options) {
      if (options && typeof options.title === 'string') {
        const hasTokenLeak = /token\s*无效|未能读取到有效\s*token|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(options.title);
        if (hasTokenLeak) {
          options = Object.assign({}, options, {
            title: '正在刷新登录状态，请稍候'
          });
        }
      }
      return originalShowToast(options);
    };
    try {
      Object.defineProperty(wx, 'showToast', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: safeShowToast
      });
    } catch (e) {
      try {
        wx.showToast = safeShowToast;
      } catch (e2) {}
    }
  },

  /**
   * 前端发版静默更新：后台下载新版本，不打断当前用户，下次冷启动自动生效
   */
  setupSilentUpdate() {
    if (!wx.getUpdateManager) return;
    try {
      const updateManager = wx.getUpdateManager();
      updateManager.onCheckForUpdate(() => {});
      updateManager.onUpdateReady(() => {
        // 仅记录标记，不弹窗打断用户；下次冷启动微信将自动启用新版本
      });
      updateManager.onUpdateFailed(() => {});
    } catch (e) {}
  },

  /**
   * 检查当前时间是否在凌晨2点到次日2点之间
   * 时间段定义：从今天凌晨2:00:00开始，到明天凌晨2:00:00结束（不包含明天2点）
   * @returns {Boolean} 是否在指定时间范围内
   */
  isInTimeRange() {
    const now = new Date();
    const hour = now.getHours();
    // 时间段：今天 02:00:00 ~ 明天 01:59:59
    // 即 hour >= 2（今天2点之后）或 hour < 2（明天2点之前）
    // 由于hour的范围是0-23，所以这个条件总是true
    // 但为了代码清晰，我们明确表达：hour >= 2 或 hour < 2
    // 实际上所有时间都在这个范围内，所以直接返回true
    return true; // 所有时间都在"从今天2点到明天2点"这个24小时周期内
  },

  /**
   * 获取今天的日期字符串（用于判断是否今天已经发起过请求）
   * 注意：由于时间范围是凌晨2点到次日2点，所以"今天"的定义是：
   * - 如果当前时间 >= 2点，则"今天"是当前日期
   * - 如果当前时间 < 2点，则"今天"是昨天的日期（因为还在昨天的时间范围内）
   * @returns {String} 日期字符串，格式：YYYY-MM-DD
   */
  getTodayDateString() {
    const now = new Date();
    const hour = now.getHours();
    
    // 如果当前时间 < 2点，说明还在昨天的时间范围内，所以"今天"应该是昨天的日期
    if (hour < 2) {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const year = yesterday.getFullYear();
      const month = String(yesterday.getMonth() + 1).padStart(2, '0');
      const day = String(yesterday.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } else {
      // 如果当前时间 >= 2点，说明在今天的时间范围内
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  },

  /**
   * 检查今天是否已经发起过每日复习请求
   * @returns {Boolean} 是否已经发起过
   */
  hasRequestedToday() {
    const todayKey = 'dailyReview_' + this.getTodayDateString();
    const hasRequested = wx.getStorageSync(todayKey);
    return !!hasRequested;
  },

  /**
   * 标记今天已经发起过每日复习请求
   */
  markAsRequested() {
    const todayKey = 'dailyReview_' + this.getTodayDateString();
    wx.setStorageSync(todayKey, true);
  },

  /**
   * 发起每日复习请求
   * @returns {Promise} 请求的Promise
   */
  requestDailyReview() {
    return new Promise((resolve, reject) => {
      try {
        // 获取token - 优先从globalData获取，如果不存在再从存储获取
        let userInfo = this.globalData.userInfo;
        let token = this.globalData.token;
        
        // 如果globalData中没有，尝试从存储中获取
        if (!userInfo || !token) {
          try {
            userInfo = wx.getStorageSync('userInfo');
            token = userInfo ? userInfo.token : null;
            
            // 如果从存储中获取到了，同步到globalData
            if (userInfo && token) {
              this.globalData.userInfo = userInfo;
              this.globalData.token = token;
            }
          } catch (storageErr) {
            console.error('读取存储失败:', storageErr);
            // 如果读取存储失败，尝试使用globalData中的值
            userInfo = this.globalData.userInfo;
            token = this.globalData.token;
          }
        }
        
        // 如果没有token，说明用户未登录，直接resolve（不发起请求，也不标记为已请求）
        // 这样如果用户之后登录了，还可以在首次进入时发起请求
        if (!token) {
          console.log('每日复习请求：用户未登录，跳过请求');
          resolve({ skip: true, reason: '未登录' });
          return;
        }

        console.log('每日复习请求：开始发起请求');
        
        // 发起请求
        wx.request({
          url: api.BASE_URL + '/dailyReview/getDailyReview',
          method: 'GET',
          header: {
            'Content-Type': 'application/json',
            'satoken': token  // 携带登录token
          },
          success: (res) => {
            console.log('每日复习请求：请求成功', res);
            // 请求成功，无论后端返回什么，都标记为已请求（避免重复请求）
            this.markAsRequested();
            resolve({ success: true, data: res.data });
          },
          fail: (err) => {
            console.error('每日复习请求：请求失败', err);
            // 请求失败，也标记为已请求（避免重复请求）
            // 注意：即使请求失败，也标记为已请求，避免网络问题导致重复请求
            this.markAsRequested();
            reject(err);
          }
        });
      } catch (err) {
        console.error('每日复习请求：发生异常', err);
        // 发生异常时，不标记为已请求，允许重试
        reject(err);
      }
    });
  },

  /**
   * 检查并执行每日复习请求
   * 如果满足条件（在时间范围内且是首次进入），则发起请求
   * 并将Promise保存到globalData，供其他请求等待
   */
  checkAndRequestDailyReview() {
    console.log('检查每日复习请求：开始检查');
    
    // 检查是否在时间范围内
    if (!this.isInTimeRange()) {
      console.log('检查每日复习请求：不在时间范围内');
      // 不在时间范围内，直接返回
      this.globalData.dailyReviewPromise = Promise.resolve({ skip: true, reason: '不在时间范围内' });
      return;
    }

    // 检查今天是否已经发起过请求
    if (this.hasRequestedToday()) {
      console.log('检查每日复习请求：今天已发起过请求');
      // 已经发起过，直接返回
      this.globalData.dailyReviewPromise = Promise.resolve({ skip: true, reason: '今天已发起过请求' });
      return;
    }

    console.log('检查每日复习请求：满足条件，发起请求');
    
    // 满足条件，发起请求
    const promise = this.requestDailyReview();
    this.globalData.dailyReviewPromise = promise;
    
    // 等待请求完成（无论成功失败）
    promise.then((result) => {
      console.log('每日复习请求完成:', result);
    }).catch((err) => {
      console.error('每日复习请求失败:', err);
      // 请求失败时的处理（已在requestDailyReview中标记为已请求）
    });
  },

  /**
   * 等待每日复习请求完成（供其他页面调用）
   * @returns {Promise} 每日复习请求的Promise
   */
  waitForDailyReview() {
    // 如果还没有Promise，说明不在时间范围内或已经请求过，返回已完成的Promise
    if (!this.globalData.dailyReviewPromise) {
      return Promise.resolve({ skip: true, reason: '无需等待' });
    }
    return this.globalData.dailyReviewPromise;
  },

  /**
   * 计算导航栏高度 - 全局方法
   * 基于技术文章的最佳实践：https://blog.csdn.net/m0_69660072/article/details/140147814
   */
  calculateNavBarHeight() {
    const res = wx.getSystemInfoSync();
    const statusBarHeight = res.statusBarHeight;
    
    // 获取胶囊按钮位置信息
    var menuButtonInfo = wx.getMenuButtonBoundingClientRect();
    this.globalData.menuButtonInfo = menuButtonInfo;
    
    let navBarHeight = 0;
    
    if (menuButtonInfo && menuButtonInfo.top > 0) {
      // 精确计算公式：胶囊按钮顶部到状态栏底部的距离 * 2 + 胶囊按钮高度 + 状态栏高度
      navBarHeight = (menuButtonInfo.top - statusBarHeight) * 2 + menuButtonInfo.height + statusBarHeight;
    } else {
      // 降级方案：根据系统类型设置默认值
      if (res.system && res.system.indexOf('Android') > 0) {
        navBarHeight = 48; // Android默认48px
      } else {
        navBarHeight = 44; // iOS默认44px
      }
    }
    
    this.globalData.navBarHeight = navBarHeight;
    this.globalData.totalNavHeight = statusBarHeight + navBarHeight;
  },

  /**
   * 获取全局导航栏高度 - 供其他页面调用
   * @returns {Object} 包含状态栏高度、导航栏高度、总高度的对象
   */
  getNavBarInfo() {
    return {
      statusBarHeight: this.globalData.statusBarHeight,
      navBarHeight: this.globalData.navBarHeight,
      totalNavHeight: this.globalData.totalNavHeight,
      menuButtonInfo: this.globalData.menuButtonInfo
    };
  }
})