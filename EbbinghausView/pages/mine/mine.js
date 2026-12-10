// 我的页面逻辑 - 对接后端API
var app = getApp();
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 状态栏高度
    statusBarHeight: 0,
    // 导航栏高度
    navBarHeight: 0,
    // 总导航高度（状态栏+导航栏）
    totalNavHeight: 0,
    // 胶囊按钮信息
    menuButtonInfo: null,
    // 用户信息
    userInfo: {
      nickname: '',
      avatarUrl: '',
      signature: ''
    },

    // 用户统计（用于WXML显示）
    userStats: {
      continuousDays: 0,
      totalDays: 0,
      totalHours: 0,
      memoryPlanned: 0,
      todayReviewNumbers: 0,
      todayMemoryNumbers: 0
    },
    // 页面状态
    loading: true,
    refreshing: false,
    isLoggedIn: false,
    darkModal: {
      visible: false,
      title: '登录提示',
      content: '',
      showCancel: true,
      cancelText: '暂不登录',
      confirmText: '去登录',
      action: ''
    }
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    this.getSystemInfo();
    // 数据加载在 onShow 中处理，避免重复加载
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function() {
    // 页面渲染完成
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    // 每次显示时都重新加载数据，确保从其他页面返回时数据是最新的
    this.loadUserData();
  },

  /**
   * 获取系统信息 - 使用全局导航栏高度参数
   */
  getSystemInfo: function() {
    // 使用工具函数设置页面导航栏数据（关闭日志以提升性能）
    navBarUtils.setPageNavBarData(this, { log: false });
  },

  /**
   * 发起用户信息请求（内部方法）
   */
  _requestUserData: function() {
    var that = this;
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo');
    // 从对象中提取 token
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      that.setGuestState();
      return;
    }

    // 向后端发送请求获取用户信息
    wx.request({
      url: api.BASE_URL + '/user/mine',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {},
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 1) {
          // 请求成功
          const userData = res.data.data;
          
          // 更新页面数据
          that.setData({
            isLoggedIn: true,
            userInfo: {
              nickname: userData.nickname || '昵称_12138',
              avatarUrl: userData.avatarUrl || '',
              signature: userData.signature || '过于个性，没有签名'
            },
            userStats: {
              continuousDays: userData.continuousDays || 0,
              totalDays: userData.totalDays || 0,
              totalHours: userData.totalHours || 0,
              memoryPlanned: userData.memoryPlanned || 0,
              todayReviewNumbers: userData.todayReviewNumbers || 0,
              todayMemoryNumbers: userData.todayMemoryNumbers || 0
            },
            loading: false
          });
        } else {
          // 请求失败
          that.handleApiError('获取用户信息失败');
        }
      },
      fail: (err) => {
        that.handleApiError('网络请求失败');
      },
      complete: () => {
        that.setData({
          loading: false,
          refreshing: false
        });
        
        // 停止下拉刷新
        wx.stopPullDownRefresh();
      }
    });
  },

  /**
   * 加载用户数据
   */
  loadUserData: function() {
    var that = this;
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo');
    // 从对象中提取 token
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      that.setGuestState();
      return;
    }

    // 显示加载状态
    that.setData({
      loading: true
    });

    // 先等待每日复习请求完成（如果存在），然后再发起用户信息请求
    app.waitForDailyReview().then(() => {
      // 每日复习请求已完成（或无需等待），现在发起用户信息请求
      that._requestUserData();
    }).catch(() => {
      // 即使每日复习请求失败，也继续执行用户信息请求
      that._requestUserData();
    });
  },

  /**
   * 处理API错误
   */
  handleApiError: function(message) {
    this.setData({
      loading: false,
      refreshing: false
    });
    
    // 停止下拉刷新
    wx.stopPullDownRefresh();
    
    // 显示错误提示
    wx.showToast({
      title: message,
      icon: 'none',
      duration: 2000
    });
  },






  /**
   * 设置未登录游客展示态（不强制跳转登录页）
   */
  setGuestState: function() {
    this.setData({
      isLoggedIn: false,
      loading: false,
      refreshing: false,
      userInfo: {
        nickname: '点击登录 / 同步数据',
        avatarUrl: '/images/URL/def.jpg',
        signature: '未登录状态，登录后可云端保存记忆与进度'
      },
      userStats: {
        continuousDays: 0,
        totalDays: 0,
        totalHours: 0,
        memoryPlanned: 0,
        todayReviewNumbers: 0,
        todayMemoryNumbers: 0
      }
    });
    wx.stopPullDownRefresh();
  },

  /**
   * 深色自定义弹窗控制
   */
  openDarkModal: function(opts) {
    this.setData({
      darkModal: {
        visible: true,
        title: opts.title || '提示',
        content: opts.content || '',
        showCancel: opts.showCancel !== false,
        cancelText: opts.cancelText || '暂不登录',
        confirmText: opts.confirmText || '去登录',
        action: opts.action || ''
      }
    });
  },

  onDarkModalCancel: function() {
    this.setData({ 'darkModal.visible': false });
  },

  onDarkModalConfirm: function() {
    const action = this.data.darkModal.action;
    this.setData({ 'darkModal.visible': false });
    if (action === 'login') {
      wx.navigateTo({ url: '/pages/login/login' });
    } else if (action === 'logout') {
      wx.removeStorageSync('token');
      wx.removeStorageSync('userInfo');
      if (app && app.globalData) {
        app.globalData.token = null;
        app.globalData.userInfo = null;
      }
      this.setGuestState();
      wx.showToast({
        title: '已退出登录',
        icon: 'success'
      });
    }
  },

  /**
   * 需要登录的统一引导弹窗
   */
  requireLogin: function(actionDesc) {
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (token) {
      return true;
    }
    this.openDarkModal({
      title: '登录提示',
      content: `登录后即可使用${actionDesc || '该功能'}并云端同步数据。`,
      showCancel: true,
      cancelText: '暂不登录',
      confirmText: '去登录',
      action: 'login'
    });
    return false;
  },

  /**
   * 点击头像/用户信息区域
   */
  onAvatarTap: function() {
    if (!this.data.isLoggedIn) {
      wx.navigateTo({
        url: '/pages/login/login'
      });
      return;
    }
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  },

  /**
   * 点击退出登录
   */
  onLogoutTap: function() {
    this.openDarkModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      showCancel: true,
      cancelText: '取消',
      confirmText: '退出登录',
      action: 'logout'
    });
  },

  /**
   * 点击隐私保护指引
   */
  onPrivacyTap: function() {
    if (wx.openPrivacyContract) {
      wx.openPrivacyContract({
        fail: () => {
          this.showPrivacyFallbackModal();
        }
      });
    } else {
      this.showPrivacyFallbackModal();
    }
  },

  showPrivacyFallbackModal: function() {
    this.openDarkModal({
      title: '用户隐私保护指引',
      content: '本小程序仅在您主动登录或编辑资料时收集必要的账号标识、头像、昵称、邮箱及您主动保存的记忆内容，用于提供艾宾浩斯间隔复习与数据同步服务，不会向无关第三方泄露。',
      showCancel: false,
      confirmText: '我知道了',
      action: ''
    });
  },

  /**
   * 点击复习频率管理
   */
  navigateToFrequencyManagement: function() {
    if (!this.requireLogin('复习频率管理')) return;
    wx.navigateTo({
      url: '/pages/reviewFrequency/reviewFrequency'
    });
  },

  /**
   * 点击内容管理
   */
  navigateToPermissionManagement: function() {
    if (!this.requireLogin('内容管理')) return;
    wx.navigateTo({
      url: '/pages/contentManage/contentManage'
    });
  },

  /**
   * 点击复习模式管理
   */
  navigateToReviewMode: function() {
    if (!this.requireLogin('复习模式管理')) return;
    wx.navigateTo({
      url: '/pages/reviewMode/reviewMode'
    });
  },

  /**
   * 点击 MCP 连接
   */
  navigateToMcpConnect: function() {
    wx.navigateTo({
      url: '/pages/mcpConnect/mcpConnect'
    });
  },

  /**
   * 点击使用教程（打开原生图文使用指南）
   */
  navigateToTutorial: function() {
    wx.navigateTo({
      url: '/pages/tutorialArticle/tutorialArticle'
    });
  }
});