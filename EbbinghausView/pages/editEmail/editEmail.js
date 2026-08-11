// 修改邮箱页面逻辑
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
    // 邮箱内容
    email: ''
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // console.log('修改邮箱页面加载', options);
    // 获取系统信息，设置导航栏高度
    this.getSystemInfo();
    
    // 从上一页接收邮箱数据，需要解码 URL
    // 如果是 "undefined" 字符串或者实际为空，则设置为空字符串
    if (options.email && options.email !== 'undefined') {
      const email = decodeURIComponent(options.email);
      this.setData({
        email: email
      });
    } else {
      this.setData({
        email: ''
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
    // console.log('修改邮箱页面渲染完成');
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    // console.log('修改邮箱页面显示');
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
      email: value
    });
  },

  /**
   * 保存邮箱
   */
  saveEmail: function() {
    const email = this.data.email.trim();
    
    // 简单的邮箱格式验证
    const emailReg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailReg.test(email)) {
      wx.showToast({
        title: '请输入正确的邮箱格式',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // console.log('保存邮箱:', email);
    
    // 显示加载提示
    wx.showLoading({
      title: '保存中...',
      mask: true
    });
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : '';
    
    // console.log('当前用户token:', token);
    
    // 调用后端接口保存邮箱
    wx.request({
      url: api.BASE_URL + '/user/updateEmail',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        email: email
      },
      success: (res) => {
        // console.log('更新邮箱响应:', res);
        wx.hideLoading();
        
        if (res.statusCode === 200) {
          // 更新成功（后端接口成功返回）
          
          // 更新上一页的数据
          const pages = getCurrentPages();
          const prevPage = pages[pages.length - 2];
          if (prevPage) {
            prevPage.setData({
              'userInfo.email': email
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
          // console.error('保存邮箱失败:', errorMsg);
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        // console.error('保存邮箱请求失败:', err);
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


