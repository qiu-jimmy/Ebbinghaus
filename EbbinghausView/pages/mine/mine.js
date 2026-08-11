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
    refreshing: false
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
      wx.navigateTo({
        url: '/pages/login/login'
      });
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
      wx.navigateTo({
        url: '/pages/login/login'
      });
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
   * 点击头像/用户信息区域
   */
  onAvatarTap: function() {
    wx.navigateTo({
      url: '/pages/profile/profile'
    });
  },

  /**
   * 点击设置
   */
  onSettingsTap: function() {
    wx.navigateTo({
      url: '/pages/settings/settings'
    });
  },

  /**
   * 点击关于我们
   */
  onAboutTap: function() {
    wx.navigateTo({
      url: '/pages/about/about'
    });
  },

  /**
   * 点击退出登录
   */
  onLogoutTap: function() {
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      success: function(res) {
        if (res.confirm) {
          // 清除本地存储
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          
          // 跳转到登录页
          wx.reLaunch({
            url: '/pages/login/login'
          });
          
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
        }
      }
    });
  },

  /**
   * 点击帮助与反馈
   */
  onHelpTap: function() {
    wx.navigateTo({
      url: '/pages/help/help'
    });
  },

  /**
   * 点击隐私政策
   */
  onPrivacyTap: function() {
    wx.navigateTo({
      url: '/pages/privacy/privacy'
    });
  },

  /**
   * 点击用户协议
   */
  onAgreementTap: function() {
    wx.navigateTo({
      url: '/pages/agreement/agreement'
    });
  },

  /**
   * 点击复习频率管理
   */
  navigateToFrequencyManagement: function() {
    wx.navigateTo({
      url: '/pages/reviewFrequency/reviewFrequency'
    });
  },

  /**
   * 点击权限管理
   */
  navigateToPermissionManagement: function() {
    wx.navigateTo({
      url: '/pages/contentManage/contentManage'
    });
  },

  /**
   * 点击提醒服务
   */
  navigateToReminderService: function() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
  },

  /**
   * 点击复习模式管理
   */
  navigateToReviewMode: function() {
    wx.navigateTo({
      url: '/pages/reviewMode/reviewMode'
    });
  },

  /**
   * 点击使用教程
   */
  navigateToTutorial: function() {
    const articleUrl = encodeURIComponent('https://mp.weixin.qq.com/s/DGqRtcj8-s6_dN2_qBKR-A');
    wx.navigateTo({
      url: `/pages/tutorialArticle/tutorialArticle?url=${articleUrl}`
    });
  },

  /**
   * 点击反馈建议
   */
  navigateToFeedback: function() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
  },

  /**
   * 点击请作者喝杯coffee
   */
  navigateToCoffee: function() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
  },

  /**
   * 点击已规划记忆数
   */
  navigateToPlanned: function() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
  },

  /**
   * 点击今日需复习数
   */
  navigateToTodayReview: function() {
    wx.showToast({
      title: '功能开发中',
      icon: 'none',
      duration: 2000
    });
  }
});