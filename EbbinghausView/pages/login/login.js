// 登录页面逻辑 - 微信一键登录功能
const api = require('../../utils/api.js');
Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 页面数据
    loading: false, // 登录加载状态
    agreedPrivacy: false, // 默认不勾选隐私协议，由用户主动同意
    privacyModalVisible: false
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 页面显示
  },

  /**
   * 切换隐私指引同意状态
   */
  togglePrivacyAgree() {
    this.setData({
      agreedPrivacy: !this.data.agreedPrivacy
    });
  },

  /**
   * 打开微信官方用户隐私保护指引
   */
  openPrivacyContract() {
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

  /**
   * 隐私指引兜底弹窗
   */
  showPrivacyFallbackModal() {
    this.setData({ privacyModalVisible: true });
  },

  closePrivacyModal() {
    this.setData({ privacyModalVisible: false });
  },

  /**
   * 暂不登录，返回体验
   */
  handleSkipLogin() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.switchTab({
        url: '/pages/review/review'
      });
    }
  },

  /**
   * 微信一键登录处理函数
   */
  handleWechatLogin() {
    if (this.data.loading) {
      return; // 防止重复点击
    }

    if (!this.data.agreedPrivacy) {
      wx.showToast({
        title: '请先阅读并勾选《用户隐私保护指引》',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    this.setData({ loading: true });

    // 调用微信登录API获取code
    wx.login({
      success: (res) => {
        if (res.code) {
          this.loginWithCode(res.code);
        } else {
          this.showError('获取登录凭证失败');
          this.setData({ loading: false });
        }
      },
      fail: (err) => {
        this.showError('微信登录失败');
        this.setData({ loading: false });
      }
    });
  },

  /**
   * 使用code调用后端登录接口
   * @param {string} code 微信登录code
   */
  loginWithCode(code) {
    wx.request({
      url: api.BASE_URL + '/user/login',
      method: 'POST',
      header: {
        'Content-Type': 'application/json'
      },
      data: {
        code: code
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 1) {
          // 登录成功
          const userData = res.data.data;
          
          // 保存用户信息和token到本地存储
          wx.setStorageSync('userInfo', {
            id: userData.id,
            openid: userData.openid,
            token: userData.token
          });
          
          // 保存token到全局
          getApp().globalData.token = userData.token;
          getApp().globalData.userInfo = userData;
          
          // 登录成功后，触发每日复习请求
          try {
            getApp().checkAndRequestDailyReview();
          } catch (err) {
            console.error('触发每日复习请求失败:', err);
          }
          
          // 显示成功提示
          wx.showToast({
            title: '登录成功',
            icon: 'success',
            duration: 1500
          });
          
          // 延迟跳转到首页
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/review/review'
            });
          }, 1500);
          
        } else {
          // 登录失败
          const errorMsg = res.data.message || '登录失败';
          this.showError(errorMsg);
        }
      },
      fail: (err) => {
        this.showError('网络请求失败');
      },
      complete: () => {
        this.setData({ loading: false });
      }
    });
  },

  /**
   * 显示错误信息
   * @param {string} message 错误信息
   */
  showError(message) {
    wx.showToast({
      title: message,
      icon: 'none',
      duration: 2000
    });
  }
});