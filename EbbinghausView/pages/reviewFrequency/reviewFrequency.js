// 复习频率管理页面逻辑
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 曲线列表数据（从后端获取）
    curvesList: []
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    // 页面加载时获取系统信息，设置导航栏高度
    this.getSystemInfo();
    // 从后端加载曲线数据
    this.loadCurvesData();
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
    // 页面渲染完成
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    // 每次页面显示时刷新数据（从编辑页面返回时会触发）
    this.loadCurvesData();
  },

  /**
   * 返回上一页
   */
  goBack: function() {
    wx.navigateBack();
  },

  /**
   * 从后端加载曲线数据
   */
  loadCurvesData: function() {
    const that = this;
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      // 延迟返回上一页
      setTimeout(() => {
        wx.navigateBack();
      }, 2000);
      return;
    }

    // 显示加载提示
    wx.showLoading({
      title: '加载中...',
      mask: true
    });

    // 向后端请求曲线数据
    wx.request({
      url: api.BASE_URL + '/curves/getCurves',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (res) => {
        wx.hideLoading();
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 获取成功的曲线数据
          const curves = res.data.data || [];
          
          // 更新页面数据
          that.setData({
            curvesList: curves
          });
        } else {
          // 请求失败
          const errorMsg = res.data.msg || '获取曲线数据失败';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 获取曲线信息（用于获取指定曲线）
   */
  getCurveInfo: function(index) {
    const curves = this.data.curvesList;
    if (curves && curves.length > index) {
      return curves[index];
    }
    return null;
  },

  /**
   * 曲线卡片点击事件 - 跳转到编辑曲线页面
   */
  onCurveCardClick: function(e) {
    const curve = e.currentTarget.dataset.curve;
    
    // 跳转到编辑曲线页面，只传递曲线ID（详情从后端获取）
    wx.navigateTo({
      url: '/pages/editCurve/editCurve?curveId=' + curve.id
    });
  },

  /**
   * 添加曲线按钮点击事件
   */
  onAddCurveClick: function() {
    // 跳转到编辑曲线页面（新建模式）
    wx.navigateTo({
      url: '/pages/editCurve/editCurve'
    });
  },

  /**
   * 图片预览 - 点击放大查看
   */
  previewImage: function() {
    // 图片路径（使用绝对路径）
    const imagePath = '/images/URL/curve.png';
    
    // 直接使用微信小程序原生API预览图片（最简单最快的方式）
    wx.previewImage({
      urls: [imagePath], // 图片地址数组
      current: imagePath, // 当前显示的图片地址
      fail: function(err) {
        // 如果直接路径失败，尝试获取临时路径
        wx.getImageInfo({
          src: imagePath,
          success: function(imgRes) {
            wx.previewImage({
              urls: [imgRes.path], // 使用获取到的路径
              current: imgRes.path
            });
          },
          fail: function(imgErr) {
            wx.showToast({
              title: '图片加载失败',
              icon: 'none',
              duration: 2000
            });
          }
        });
      }
    });
  }
});

