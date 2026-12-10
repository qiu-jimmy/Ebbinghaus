// 复习模式管理页面逻辑
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

Page({
  /**
   * 页面的初始数据
   */
  data: {
    navBarHeight: 0,
    // 当前复习模式: 'single' 快速记忆, 'loop' 轮询记忆
    currentMode: 'loop'
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    // 获取系统信息，设置导航栏高度
    this.getSystemInfo();
    // 加载当前模式
    this.loadCurrentMode();
  },

  /**
   * 获取系统信息，设置导航栏高度
   */
  getSystemInfo: function() {
    navBarUtils.setPageNavBarData(this, { log: false });
  },

  /**
   * 加载当前复习模式
   */
  loadCurrentMode: function() {
    // 从本地存储读取模式设置
    const savedMode = wx.getStorageSync('reviewMode');
    if (savedMode) {
      this.setData({
        currentMode: savedMode
      });
    } else {
      // 默认使用轮询记忆模式，并保存到本地存储
      wx.setStorageSync('reviewMode', 'loop');
    }
  },

  /**
   * 切换复习模式
   */
  switchMode: function(e) {
    const mode = e.currentTarget.dataset.mode;
    const that = this;
    
    if (mode === this.data.currentMode) {
      return; // 点击当前模式，不做处理
    }

    const modeText = mode === 'single' ? '单次记忆' : '轮询记忆';
    this._pendingSwitchMode = mode;
    this.setData({
      switchModalVisible: true,
      switchModalContent: `确定要切换到「${modeText}」模式吗？`
    });
  },

  onSwitchModalCancel: function() {
    this._pendingSwitchMode = null;
    this.setData({ switchModalVisible: false });
  },

  onSwitchModalConfirm: function() {
    const mode = this._pendingSwitchMode;
    this._pendingSwitchMode = null;
    this.setData({ switchModalVisible: false });
    if (!mode) return;
    wx.setStorageSync('reviewMode', mode);
    this.setData({ currentMode: mode });
    wx.showToast({
      title: '模式已切换',
      icon: 'success',
      duration: 1500
    });
  },

  /**
   * 同步模式到服务器（可选）
   */
  syncModeToServer: function(mode) {
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      return;
    }

    wx.request({
      url: api.BASE_URL + '/user/updateReviewMode',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: {
        reviewMode: mode
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data.code === 1) {
          console.log('复习模式同步成功');
        }
      },
      fail: (err) => {
        console.log('复习模式同步失败', err);
      }
    });
  },

  /**
   * 返回上一页
   */
  goBack: function() {
    wx.navigateBack();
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
    // 页面显示
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide: function() {
    // 页面隐藏
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload: function() {
    // 页面卸载
  }
});

