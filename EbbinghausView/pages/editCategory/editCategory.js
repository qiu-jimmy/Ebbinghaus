// 修改分类页面逻辑
const api = require('../../utils/api.js');
const iconCache = require('../../utils/iconCache.js');

// CDN图标基础URL配置（请替换为你的实际CDN地址）
const ICON_CDN_BASE_URL = 'https://recall-qzm.oss-cn-beijing.aliyuncs.com/icons_category/icons';

Page({
  data: {
    // 导航栏高度
    navBarHeight: 0,

    // 分类信息
    categoryId: null,
    categoryName: '',
    categoryDetail: '',
    categoryIcon: '', // 分类图标URL
    categoryIconFileName: '', // 分类图标文件名

    // 图标选择器相关数据
    showIconSelector: false, // 是否显示图标选择器
    iconList: [], // 预设图标列表（完整CDN URL，在onLoad中生成）
    selectedIconIndex: -1, // 当前选中的图标索引
    tempSelectedIcon: '', // 临时选中的图标

    // 图标文件名列表（只需配置文件名，完整URL由getIconUrl函数生成）
    iconFileNames: [
      '1762237697673.png',
      '1762237752718.png',
      '1762237756811.png',
      '1762237792825.png',
      '1762237798076.png',
      '1762237807968.png',
      '1762237810967.png',
      '1762237816709.png',
      '1762237817670.png',
      '1762237875401.png',
      '1762237876982.png',
      '1762244181040.png',
      '1762244182017.png',
      '1762244281352.png',
      '1762244285815.png',
      '1762244288793.png',
      '1762244292944.png',
      '1762244295795.png',
      '1762244297237.png',
      '1762244302387.png',
      '1762244303970.png',
      '1762244309663.png',
      '1762244315013.png',
      '1762244318361.png',
      '1762244322626.png',
      '1762244324623.png',
      '1762244327693.png',
      '1762244332693.png',
      '1762244333863.png',
      '1762244337952.png',
      '1762244339552.png',
      '1762244340587.png',
      '1762244342930.png',
      '1762244344979.png',
      '1762244345949.png',
      '1762244346949.png',
      '1762244347949.png',
      '1762244348949.png',
      '1762244349949.png',
      '1762244350949.png',
      '1762244351949.png',
      '1762244352949.png',
      '1762244353949.png',
      '1762244354949.png',
      '1762244355949.png',
      '1762244356949.png',
      '1762244357949.png',
      '1762244358949.png'
    ]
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
        this.setData({
          categoryId: options.categoryId || null,
          categoryName: editData.name || '',
          categoryDetail: editData.details || '',
          categoryIcon: editData.iconUrl || ''
        });
        // 如果有分类ID，尝试提取图标文件名
        if (options.categoryId && editData.iconUrl) {
          const extractedFileName = this.extractFileNameFromUrl(editData.iconUrl);
          if (extractedFileName) {
            this.setData({
              categoryIconFileName: extractedFileName
            });
          }
        }
      } catch (e) {
        console.error('解析编辑数据失败:', e);
        wx.showToast({
          title: '数据解析失败',
          icon: 'none',
          duration: 2000
        });
      }
    } else {
      // 如果没有编辑数据，则按原有逻辑处理
      // 如果有传递分类ID，则加载分类信息
      if (options.categoryId) {
        this.setData({
          categoryId: options.categoryId
        });
        this.loadCategoryInfo(options.categoryId);
      }

      // 如果传递了分类名称，也设置到页面数据中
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
   * 获取图标URL
   * @param {string} fileName - 图标文件名
   * @returns {string} 完整的图标URL
   */
  getIconUrl(fileName) {
    // 如果 ICON_CDN_BASE_URL 未配置，返回空字符串（避免错误）
    if (!ICON_CDN_BASE_URL || ICON_CDN_BASE_URL === 'https://your-cdn.com/images/category') {
      console.warn('⚠️ 请先在 editCategory.js 顶部配置 ICON_CDN_BASE_URL 为你的实际CDN地址');
      return '';
    }

    // 返回完整的CDN URL
    return `${ICON_CDN_BASE_URL}/${fileName}`;
  },

  /**
   * 从已知的图标URL中尝试提取文件名（最后一段）
   * @param {string} url
   * @returns {string} fileName or ''
   */
  extractFileNameFromUrl: function(url) {
    if (!url || typeof url !== 'string') return '';
    try {
      const parts = url.split('/');
      const last = parts[parts.length - 1] || '';
      // 简单校验：必须包含扩展名（如 .png .jpg .jpeg .webp）
      if (/\.(png|jpg|jpeg|webp|gif)$/i.test(last)) {
        return last;
      }
      return '';
    } catch (e) {
      return '';
    }
  },

  /**
   * 初始化图标列表
   */
  initIconList: function() {
    // 生成图标CDN URL列表
    const iconCdnUrls = this.data.iconFileNames.map(fileName => this.getIconUrl(fileName));
    this.setData({
      iconList: iconCdnUrls
    });

    // 异步检查本地缓存并更新图标列表（优先使用本地缓存）
    this.updateIconListWithCache();
  },

  /**
   * 异步更新图标列表（优先使用本地缓存）
   */
  updateIconListWithCache: async function() {
    const iconFileNames = this.data.iconFileNames;
    const updatedIconList = [];

    for (let i = 0; i < iconFileNames.length; i++) {
      const fileName = iconFileNames[i];
      const cdnUrl = this.getIconUrl(fileName);
      try {
        const iconUrl = await iconCache.getIconUrl(cdnUrl, fileName);
        updatedIconList.push(iconUrl);
      } catch (e) {
        // 如果获取失败，使用CDN URL
        updatedIconList.push(cdnUrl);
      }
    }

    this.setData({
      iconList: updatedIconList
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

    // 生成要发送给后端的 iconUrl（图标现在是可选的）
    let iconUrlToSend = '';
    if (categoryIconFileName && categoryIconFileName.trim() !== '') {
      // 如果有文件名，生成完整的CDN URL
      iconUrlToSend = this.getIconUrl(categoryIconFileName);
    } else if (categoryIcon) {
      // 回退方案：尝试从已选的 categoryIcon URL 中提取文件名
      const extracted = this.extractFileNameFromUrl(categoryIcon);
      if (extracted) {
        iconUrlToSend = this.getIconUrl(extracted);
      }
    }
    // 如果没有图标，iconUrlToSend 保持为空字符串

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
    const icon = e.currentTarget.dataset.icon;
    const index = e.currentTarget.dataset.index;

    this.setData({
      selectedIconIndex: index,
      tempSelectedIcon: icon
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

    // 获取选中的图标文件名，用于后续生成完整的CDN URL
    const selectedFileName = this.data.iconFileNames[this.data.selectedIconIndex];

    // 更新分类图标（保存文件名和显示用的URL）
    this.setData({
      categoryIcon: this.data.tempSelectedIcon,  // 用于界面显示的URL（可能是本地缓存路径）
      categoryIconFileName: selectedFileName,    // 保存文件名，用于生成完整的CDN URL
      showIconSelector: false,
      selectedIconIndex: -1,
      tempSelectedIcon: ''
    });
  }
});

