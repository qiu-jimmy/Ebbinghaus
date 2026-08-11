// 修改昵称页面逻辑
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
    // 昵称内容
    nickname: ''
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // console.log('修改昵称页面加载', options);
    // 获取系统信息，设置导航栏高度
    this.getSystemInfo();
    
    // 从上一页接收昵称数据，需要解码 URL
    // 如果是 "undefined" 字符串或者实际为空，则设置为空字符串
    if (options.nickname && options.nickname !== 'undefined') {
      const nickname = decodeURIComponent(options.nickname);
      this.setData({
        nickname: nickname
      });
    } else {
      this.setData({
        nickname: ''
      });
    }
  },

  /**
   * 获取系统信息，设置导航栏高度
   */
  getSystemInfo: function() {
    // 使用工具函数设置页面导航栏数据（关闭日志以提升性能）
    navBarUtils.setPageNavBarData(this, { log: false });
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function() {
    // console.log('修改昵称页面渲染完成');
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    // console.log('修改昵称页面显示');
  },

  /**
   * 返回上一页
   */
  goBack: function() {
    wx.navigateBack();
  },

  /**
   * 输入框内容变化
   */
  onInput: function(e) {
    const value = e.detail.value;
    this.setData({
      nickname: value
    });
  },

  /**
   * 保存昵称
   */
  saveNickname: function() {
    const nickname = this.data.nickname.trim();
    
    // 验证昵称不能为空
    if (!nickname) {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // console.log('保存昵称:', nickname);
    
    // 显示加载提示
    wx.showLoading({
      title: '保存中...',
      mask: true
    });
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : '';
    
    // console.log('当前用户token:', token);
    
    // 调用后端接口保存昵称
    wx.request({
      url: api.BASE_URL + '/user/updateNickname',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        nickname: nickname
      },
      success: (res) => {
        // console.log('更新昵称响应:', res);
        wx.hideLoading();
        
        if (res.statusCode === 200) {
          // 更新成功（后端接口成功返回）
          
          // 更新上一页的数据
          const pages = getCurrentPages();
          const prevPage = pages[pages.length - 2];
          if (prevPage) {
            prevPage.setData({
              'userInfo.nickname': nickname
            });
          }
          
          wx.showToast({
            title: '保存成功',
            icon: 'success',
            duration: 1500
          });
          
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
          
        } else {
          // 更新失败
          const errorMsg = res.data.message || '保存失败';
          // console.error('保存昵称失败:', errorMsg);
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        // console.error('保存昵称请求失败:', err);
        wx.hideLoading();
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none',
          duration: 2000
        });
      }
    });
  }
});


