// 修改分类页面逻辑
const api = require('../../utils/api.js');
const categoryIcons = require('../../utils/categoryIcons.js');

Page({
  data: {
    // 导航栏高度
    navBarHeight: 0,

    // 分类信息
    categoryId: null,
    categoryName: '',
    categoryDetail: '',
    categoryIcon: '', // 分类图标显示用 Data URI
    categoryIconFileName: '', // 分类图标标识（如 icon:code）

    // 图标选择器相关数据
    showIconSelector: false, // 是否显示图标选择器
    iconList: [], // 动态从后端 /memoryCategory/icons 拉取的极简矢量图标列表
    selectedIconIndex: -1, // 当前选中的图标索引
    tempSelectedIcon: '' // 临时选中的图标
  },

  onLoad: function(options) {
    // 获取导航栏高度
    this.setNavBarHeight();

    // 初始化图标列表
    this.initIconList();

    // 如果传递了编辑数据，解析并设置到页面数据中
    if (options.editData) {
      try {
        const editData = JSON.parse(decodeURIComponent(options.editData));
        const rawIcon = editData.iconUrl || '';
        this.setData({
          categoryId: options.categoryId || null,
          categoryName: editData.name || '',
          categoryDetail: editData.details || '',
          categoryIcon: categoryIcons.resolveCategoryIconSrc(rawIcon, editData.name || '', true),
          categoryIconFileName: rawIcon
        });
      } catch (e) {
        console.error('解析编辑数据失败:', e);
        wx.showToast({
          title: '加载分类信息失败',
          icon: 'none',
          duration: 2000
        });
      }
    } else {
      if (options.categoryId) {
        this.setData({
          categoryId: options.categoryId
        });
        this.loadCategoryInfo(options.categoryId);
      }

      if (options.categoryName) {
        this.setData({
          categoryName: decodeURIComponent(options.categoryName)
        });
      }
    }
  },

  // 设置导航栏高度
  setNavBarHeight: function() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight;
    const navBarHeight = statusBarHeight + 44; // 状态栏高度 + 导航栏高度
    this.setData({
      navBarHeight: navBarHeight
    });
  },

  /**
   * 初始化图标列表（从后端 GET /memoryCategory/icons 动态拉取）
   */
  initIconList: function() {
    this.setData({
      iconList: categoryIcons.getCachedIcons()
    });
    categoryIcons.fetchCategoryIcons().then((icons) => {
      this.setData({ iconList: icons });
    });
  },

  // 加载分类信息
  loadCategoryInfo: function(categoryId) {
    const that = this;

    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;

    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 显示加载提示
    wx.showLoading({
      title: '加载中...',
      mask: true
    });

    // 获取所有分类信息，然后筛选出当前分类
    wx.request({
      url: api.BASE_URL + '/memoryCategory/searchAllCategory',
      method: 'GET',
      data: {
        keyword: '' // 空关键字获取所有分类
      },
      header: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'satoken': token
      },
      success: (res) => {
        wx.hideLoading();

        if (res.statusCode === 200) {
          let categories = [];

          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            categories = res.data.data;
          } else if (Array.isArray(res.data)) {
            categories = res.data;
          }

          // 根据categoryId找到对应的分类信息
          const categoryInfo = categories.find(cat => cat.id == categoryId);

          if (categoryInfo) {
            // 更新页面数据
            that.setData({
              categoryName: categoryInfo.name || '',
              categoryDetail: categoryInfo.details || '',
              categoryIcon: categoryInfo.iconUrl || '', // 分类图标URL
              categoryIconFileName: categoryInfo.iconFileName || '' // 分类图标文件名
            });
          } else {
            wx.showToast({
              title: '',
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          wx.showToast({
            title: '获取分类信息失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('获取分类信息失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  // 返回上一页
  goBack: function() {
    wx.navigateBack({
      delta: 1
    });
  },

  // 保存分类信息
  onSave: function() {
    const { categoryId, categoryName, categoryDetail, categoryIcon, categoryIconFileName } = this.data;

    // 验证必填字段
    if (!categoryName.trim()) {
      wx.showToast({
        title: '请输入分类名称',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;

    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 显示加载提示
    wx.showLoading({
      title: '保存中...',
      mask: true
    });

    // 直接传递轻量图标标识（如 icon:code）
    const iconUrlToSend = (categoryIconFileName && categoryIconFileName.trim()) ? categoryIconFileName.trim() : '';

    // 调用后端接口保存分类信息
    wx.request({
      url: api.BASE_URL + '/memoryCategory/updateCategory',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: {
        id: categoryId,
        name: categoryName.trim(),
        details: categoryDetail.trim(),
        iconUrl: iconUrlToSend
      },
      success: (res) => {
        wx.hideLoading();

        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          wx.showToast({
            title: '保存成功',
            icon: 'success',
            duration: 2000
          });

          // 在返回上一页前尝试刷新上一页的数据（如果上一页是 categoryDetail）
          try {
            const pagesStack = getCurrentPages();
            if (pagesStack && pagesStack.length >= 2) {
              const prevPage = pagesStack[pagesStack.length - 2];
              if (prevPage) {
                // 如果上一页有 loadCategoryDetail 方法，则调用它刷新数据
                if (typeof prevPage.loadCategoryDetail === 'function') {
                  prevPage.loadCategoryDetail(categoryId);
                } else {
                  // 否则尝试直接更新上一页的部分字段（以便 UI 立即刷新）
                  try {
                    prevPage.setData({
                      categoryName: categoryName.trim(),
                      categoryDetails: categoryDetail.trim()
                    });
                  } catch (e) {
                    // 忽略 setData 错误
                  }
                }
              }
            }
          } catch (e) {
            // 忽略刷新失败，不阻塞返回
          }

          // 跳转到计划页面（使用switchTab因为是tabBar页面）
          setTimeout(() => {
            console.log('准备跳转到计划页面');
            wx.switchTab({
              url: '/pages/plan/plan',
              success: function() {
                console.log('跳转到计划页面成功');
              },
              fail: function(err) {
                console.error('跳转到计划页面失败:', err);
                wx.showToast({
                  title: '跳转失败',
                  icon: 'none',
                  duration: 2000
                });
              }
            });
          }, 2000);
        } else {
          const errorMsg = res.data && res.data.msg ? res.data.msg : '保存失败';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('保存分类信息失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  // 分类名称输入
  onNameInput: function(e) {
    this.setData({
      categoryName: e.detail.value
    });
  },

  // 分类详情输入
  onDetailInput: function(e) {
    this.setData({
      categoryDetail: e.detail.value
    });
  },

  /**
   * 选择分类图标
   */
  selectCategoryIcon: function() {
    // 显示图标选择器
    this.setData({
      showIconSelector: true,
      selectedIconIndex: -1,
      tempSelectedIcon: ''
    });
  },

  /**
   * 关闭图标选择器
   */
  closeIconSelector: function() {
    this.setData({
      showIconSelector: false,
      selectedIconIndex: -1,
      tempSelectedIcon: ''
    });
  },

  /**
   * 选择图标
   */
  selectIcon: function(e) {
    const index = e.currentTarget.dataset.index;
    const item = this.data.iconList[index];
    this.setData({
      selectedIconIndex: index,
      tempSelectedIcon: item ? item.activeSrc : ''
    });
  },

  /**
   * 确认图标选择
   */
  confirmIconSelection: function() {
    if (this.data.selectedIconIndex === -1) {
      wx.showToast({
        title: '请选择一个图标',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    const selected = this.data.iconList[this.data.selectedIconIndex];
    if (!selected) return;

    this.setData({
      categoryIcon: selected.activeSrc,
      categoryIconFileName: selected.key,
      showIconSelector: false,
      selectedIconIndex: -1,
      tempSelectedIcon: ''
    });
  }
});

