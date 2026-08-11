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
    // 拦截全局wx.request，统一处理500错误
    this.interceptWxRequest();
    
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
    
    // 防抖标志，避免重复跳转
    let isRedirecting = false;
    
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

    // 跳转到登录页面
    function redirectToLogin() {
      // 如果正在跳转中，直接返回，避免重复跳转
      if (isRedirecting) {
        console.log('正在跳转中，跳过重复跳转');
        return;
      }
      
      // 先检查当前页面栈，避免重复跳转
      try {
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        const currentRoute = currentPage ? currentPage.route : '';
        
        // 如果当前已经在登录页面，直接返回
        if (currentRoute === 'pages/login/login') {
          console.log('当前已在登录页面，无需跳转');
          return;
        }
      } catch (e) {
        console.error('获取页面栈失败:', e);
      }
      
      // 设置跳转标志
      isRedirecting = true;
      
      // 清除本地存储的用户信息
      try {
        wx.removeStorageSync('userInfo');
      } catch (e) {
        console.error('清除用户信息失败:', e);
      }
      
      // 清除全局数据
      if (that && that.globalData) {
        that.globalData.token = null;
        that.globalData.userInfo = null;
      }
      
      // 使用 setTimeout 确保在下一个事件循环中执行跳转，避免阻塞
      setTimeout(() => {
        try {
          wx.reLaunch({
            url: '/pages/login/login',
            success: () => {
              console.log('跳转到登录页面成功');
              // 延迟重置标志，确保跳转完成
              setTimeout(() => {
                isRedirecting = false;
              }, 1000);
            },
            fail: (err) => {
              console.error('跳转到登录页面失败:', err);
              // 跳转失败时也重置标志，允许重试
              isRedirecting = false;
              // 如果 reLaunch 失败，尝试使用 redirectTo
              try {
                wx.redirectTo({
                  url: '/pages/login/login',
                  success: () => {
                    console.log('使用 redirectTo 跳转成功');
                  },
                  fail: (err2) => {
                    console.error('使用 redirectTo 跳转也失败:', err2);
                  }
                });
              } catch (e) {
                console.error('尝试 redirectTo 时发生异常:', e);
              }
            }
          });
        } catch (e) {
          console.error('执行跳转时发生异常:', e);
          isRedirecting = false;
        }
      }, 100);
    }
    
    // 替换wx.request
    wx.request = function(options) {
      // 保存原始的success和fail回调
      const originalSuccess = options.success;
      const originalFail = options.fail;
      
      // 包装success回调
      options.success = function(res) {
        // 检查是否是特定的500错误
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
      return originalRequest(options);
    };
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