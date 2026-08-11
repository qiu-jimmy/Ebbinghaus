// 我的资料页面逻辑
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 用户信息
    userInfo: {
      nickname: '',
      avatarUrl: '',
      signature: '',
      email: ''
    },
    // 是否显示头像预览
    showAvatarPreview: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    console.log('计划页面加载');
    // 页面加载时获取系统信息，设置导航栏高度
    this.getSystemInfo();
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
    console.log('我的资料页面渲染完成');
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    console.log('我的资料页面显示');
    // 每次显示时都重新加载数据，确保从编辑页面返回时数据是最新的
    this.loadUserInfo();
  },

  /**
   * 加载用户信息
   */
  loadUserInfo: function() {
    const that = this;
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      console.log('用户未登录');
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    // 向后端发送请求获取用户详细信息
    wx.request({
      url: api.BASE_URL + '/user/getMineMessage',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        console.log('获取用户详细信息响应:', res);
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 请求成功
          const mineMessage = res.data.data;
          
          // 更新页面数据
          that.setData({
            userInfo: {
              nickname: mineMessage.nickname || '昵称_12138',
              avatarUrl: mineMessage.avatarUrl || '',
              signature: mineMessage.signature || '过于个性，没有签名',
              email: mineMessage.email || '未填写'
            }
          });
          
          console.log('用户详细信息加载成功');
        } else {
          // 请求失败
          console.error('获取用户详细信息失败:', res.data);
          wx.showToast({
            title: res.data.msg || '获取信息失败',
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        console.error('请求用户详细信息失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none'
        });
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
   * 点击头像
   */
  onAvatarTap: function() {
    console.log('点击头像');
    // 显示头像预览层
    this.setData({
      showAvatarPreview: true
    });
  },

  /**
   * 关闭头像预览
   */
  closeAvatarPreview: function() {
    this.setData({
      showAvatarPreview: false
    });
  },

  /**
   * 选择头像
   */
  chooseAvatar: function() {
    const that = this;
    
    // 让用户选择图片
    wx.chooseImage({
      count: 1, // 最多选择一张
      sizeType: ['compressed'], // 使用压缩后的图片
      sourceType: ['album', 'camera'], // 可以从相册或相机选择
      success: function(res) {
        console.log('选择的图片:', res.tempFilePaths);
        
        // 获取临时文件路径
        const tempFilePath = res.tempFilePaths[0];
        
        // 上传图片
        that.uploadAvatar(tempFilePath);
      },
      fail: function(err) {
        console.error('选择图片失败:', err);
        wx.showToast({
          title: '选择图片失败',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 上传头像
   */
  uploadAvatar: function(tempFilePath) {
    const that = this;
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    // 显示上传进度
    wx.showLoading({
      title: '上传中...',
      mask: true
    });

    // 上传图片到服务器
    wx.uploadFile({
      url: api.BASE_URL + '/user/uploadImage',
      filePath: tempFilePath,
      name: 'file',
      header: {
        'satoken': token
      },
      success: function(uploadRes) {
        console.log('上传响应:', uploadRes);
        wx.hideLoading();

        try {
          const result = JSON.parse(uploadRes.data);
          
          if (result.code === 1) {
            // 上传成功，获取图片URL
            const imageUrl = result.data;
            
            // 更新用户头像URL
            that.updateAvatarUrl(imageUrl);
          } else {
            wx.showToast({
              title: result.msg || '上传失败',
              icon: 'none'
            });
          }
        } catch (e) {
          console.error('解析上传响应失败:', e);
          wx.showToast({
            title: '上传失败',
            icon: 'none'
          });
        }
      },
      fail: function(err) {
        console.error('上传失败:', err);
        wx.hideLoading();
        wx.showToast({
          title: '网络请求失败',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 更新用户头像URL
   */
  updateAvatarUrl: function(avatarUrl) {
    const that = this;
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      return;
    }

    wx.request({
      url: api.BASE_URL + '/user/updateAvatarUrl',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: {
        avatarUrl: avatarUrl
      },
      success: function(res) {
        console.log('更新头像响应:', res);
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 更新成功，刷新页面数据
          that.setData({
            'userInfo.avatarUrl': avatarUrl,
            showAvatarPreview: false
          });
          
          wx.showToast({
            title: '更新成功',
            icon: 'success'
          });
        } else {
          wx.showToast({
            title: res.data.msg || '更新失败',
            icon: 'none'
          });
        }
      },
      fail: function(err) {
        console.error('更新头像失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none'
        });
      }
    });
  },

  /**
   * 点击昵称
   */
  onNicknameTap: function() {
    console.log('点击昵称');
    // 跳转到修改昵称页面
    wx.navigateTo({
      url: '/pages/editNickname/editNickname?nickname=' + encodeURIComponent(this.data.userInfo.nickname || '')
    });
  },

  /**
   * 点击签名
   */
  onSignatureTap: function() {
    console.log('点击签名');
    // 跳转到修改签名页面
    wx.navigateTo({
      url: '/pages/signature/signature?signature=' + encodeURIComponent(this.data.userInfo.signature || '')
    });
  },

  /**
   * 点击邮箱
   */
  onEmailTap: function() {
    console.log('点击邮箱');
    // 跳转到修改邮箱页面
    wx.navigateTo({
      url: '/pages/editEmail/editEmail?email=' + encodeURIComponent(this.data.userInfo.email || '')
    });
  }
});

