// 计划页面逻辑文件
// 页面数据和方法定义
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
const categoryIcons = require('../../utils/categoryIcons.js');
const app = getApp();

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 状态栏高度
    statusBarHeight: 0,
    darkModal: {
      visible: false,
      title: '登录提示',
      content: '',
      showCancel: true,
      cancelText: '暂不登录',
      confirmText: '去登录',
      cancelAction: ''
    },
    // 导航栏高度
    navBarHeight: 0,
    // 总导航高度（状态栏+导航栏）
    totalNavHeight: 0,
    // 胶囊按钮信息
    menuButtonInfo: null,
    // 分类列表数据
    categoryList: [],
    // 原始分类列表数据（保存完整列表）
    originalCategoryList: [],
    // 搜索关键词
    searchKeyword: '',
    // 是否显示标签页（点击搜索框时显示）
    showStatsBar: false,
    // 活动标签：'unselected' 或 'selected'（默认选中"我的分类"）
    activeTab: 'unselected',
    // 是否显示搜索覆盖层（点击搜索框时弹出）
    showSearchOverlay: false,
    // 计划页面信息
    planMessage: {
      planedNums: 0,  // 已规划记忆数
      reviewNums: 0   // 预复习记忆数
    },
    // 今日学习时长（小时，保留一位小数）
    studyHours: 0.0,
    // 添加分类弹出框相关数据
    showAddCategory: false,  // 是否显示弹出框
    categoryIcon: '',  // 分类图标（初始为空，不显示"图标"文字）
    categoryIconFileName: '',  // 分类图标文件名（用于生成完整的CDN URL）
    categoryName: '',  // 分类名称
    categoryDescription: '',  // 分类说明
    // 图标选择器相关数据
    showIconSelector: false,  // 是否显示图标选择器
    // 知识库列表数据
    knowledgeBaseList: [],
    iconList: [],  // 动态从后端 /memoryCategory/icons 拉取的极简矢量图标列表
    selectedIconIndex: -1,  // 当前选中的图标索引
    tempSelectedIcon: '',  // 临时选中的图标
    // 可滚动内容高度（px）
    contentHeight: 0,
    // 可选底部偏移（若自定义 TabBar 覆盖内容，可在运行时测量并设置）
    bottomOffset: 0,
  },

  /**
   * 为分类列表附加可渲染的极简矢量图标
   */
  decorateCategories(list) {
    if (!Array.isArray(list)) return [];
    return list.map(item => Object.assign({}, item, {
      displayIcon: categoryIcons.resolveCategoryIconSrc(item.iconUrl, item.name, false)
    }));
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 页面加载时获取系统信息，设置导航栏高度
    this.getSystemInfo();

    // 先用缓存/内置图标立即渲染，同时从后端 GET /memoryCategory/icons 动态同步最新清单
    this.setData({
      iconList: categoryIcons.getCachedIcons()
    });
    categoryIcons.fetchCategoryIcons().then((icons) => {
      this.setData({ iconList: icons });
      if (this.data.categoryList && this.data.categoryList.length > 0) {
        this.setData({
          categoryList: this.decorateCategories(this.data.categoryList),
          originalCategoryList: this.decorateCategories(this.data.originalCategoryList)
        });
      }
    });

    // 先等待每日复习请求完成（如果存在），然后再发起其他请求
    app.waitForDailyReview().then(() => {
      this.loadCategoryList();
      this.loadPlanMessage();
    }).catch(() => {
      this.loadCategoryList();
      this.loadPlanMessage();
    });
  },

  /**
   * 异步更新图标列表，优先使用本地缓存
   * 
   * 工作流程：
   * 1. 检查每个图标的本地缓存状态
   * 2. 如果缓存存在，使用本地路径（速度快）
   * 3. 如果缓存不存在（首次使用或缓存被清理），使用CDN URL
   * 4. 后台会自动下载并缓存，下次打开即可使用本地缓存
   */
  async updateIconListWithCache() {
    const iconFileNames = this.data.iconFileNames;
    const updatedIconList = [];
    
    // 并行检查所有图标的缓存状态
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
    
    // 更新图标列表（只更新有变化的）
    const currentList = this.data.iconList;
    let hasChange = false;
    for (let i = 0; i < updatedIconList.length; i++) {
      if (currentList[i] !== updatedIconList[i]) {
        hasChange = true;
        break;
      }
    }
    
    if (hasChange) {
      this.setData({
        iconList: updatedIconList
      });
    }
  },

  /**
   * 后台预加载所有图标到本地缓存
   * 
   * 说明：
   * - 异步下载所有图标到本地永久存储
   * - 不阻塞页面渲染，用户可立即看到CDN图标
   * - 下载完成后，下次打开小程序即可使用本地缓存（速度更快）
   * - 如果用户清理了缓存，下次打开会自动重新下载
   */
  preloadAllIcons() {
    const iconFileNames = this.data.iconFileNames;
    const iconCdnUrls = iconFileNames.map(fileName => this.getIconUrl(fileName));
    
    // 异步预加载，不阻塞页面
    iconCache.preloadIcons(iconCdnUrls, iconFileNames, (completed, total) => {
      // 预加载进度回调（可选，用于调试）
      // console.log(`图标预加载进度: ${completed}/${total}`);
      
      // 每完成几个图标，更新一次列表（优化：批量更新）
      if (completed % 5 === 0 || completed === total) {
        this.updateIconListWithCache();
      }
    });
  },

  /**
   * 获取系统信息，设置导航栏高度
   */
  getSystemInfo: function() {
    // 使用工具函数设置页面导航栏数据（关闭日志以提升性能）
    navBarUtils.setPageNavBarData(this, { log: false });
  },

  /**
   * 计算并设置可滚动内容高度（px）
   * - 精确测量页面顶部 `.fixed-header` 的高度（px）
   * - 尝试测量常见自定义 TabBar 选择器（类名：.custom-tabbar, .tabbar, #tabbar），作为底部偏移
   */
  computeContentHeight: function() {
    const that = this;
    const sysInfo = wx.getSystemInfoSync();
    const windowHeight = sysInfo.windowHeight || 0;

    const query = wx.createSelectorQuery();
    // 同时测量 header 和可能的自定义 tabbar
    query.select('.fixed-header').boundingClientRect();
    query.select('.custom-tabbar').boundingClientRect();
    query.select('.tabbar').boundingClientRect();
    query.select('#tabbar').boundingClientRect();
    query.exec(function(rects) {
      // rects 对应上面四个选择器的结果
      const headerRect = rects[0] || null;
      const customTabbarRect = rects[1] || rects[2] || rects[3] || null;

      const headerHeight = headerRect && headerRect.height ? headerRect.height : (that.data.navBarHeight || 0);
      const bottomOffset = customTabbarRect && customTabbarRect.height ? customTabbarRect.height : (that.data.bottomOffset || 0);

      const contentHeight = Math.max(0, windowHeight - headerHeight - bottomOffset);
      that.setData({
        contentHeight,
        bottomOffset
      });
    });
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady: function() {
    // 渲染后测量 header/tabbar，确保不会遮挡搜索框或列表
    this.computeContentHeight();
    // 监听窗口尺寸变化（若环境支持）
    if (wx.onWindowResize) {
      const that = this;
      wx.onWindowResize(function() {
        that.computeContentHeight();
      });
    }
  },

  /**
   * 加载分类列表
   */
  loadCategoryList: function() {
    const that = this;
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      const demoCategories = that.decorateCategories([
        {
          id: 'demo-cat-1',
          name: '艾宾浩斯入门示例',
          iconUrl: 'icon:book',
          collectNum: 3,
          reviewNum: 3,
          isDemo: true
        }
      ]);
      that.setData({
        categoryList: demoCategories,
        originalCategoryList: demoCategories,
        planMessage: {
          planedNums: 3,
          reviewNums: 3
        }
      });
      return;
    }
    
    // 向后端发送请求获取分类列表
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getCategoryList',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let categoryList = [];
          
          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            categoryList = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            categoryList = res.data;
          }
          
          // 更新页面数据（附加极简矢量图标）
          const decorated = that.decorateCategories(categoryList);
          that.setData({
            categoryList: decorated,
            originalCategoryList: decorated  // 保存原始完整列表
          });
        } else {
          // 请求失败
          wx.showToast({
            title: '获取分类列表失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 加载知识库列表（搜索所有记忆内容分类）
   * @param {string} keyword - 可选的搜索关键词
   */
  loadKnowledgeBaseList: function(keyword = '') {
    const that = this;

    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;

    if (!token) {
      const demoCategories = that.decorateCategories([
        {
          id: 'demo-cat-1',
          name: '艾宾浩斯入门示例',
          iconUrl: 'icon:book',
          collectNum: 3,
          reviewNum: 3,
          isDemo: true
        }
      ]);
      that.setData({
        categoryList: demoCategories,
        originalCategoryList: demoCategories,
        planMessage: {
          planedNums: 3,
          reviewNums: 3
        }
      });
      return;
    }

    // 构建请求数据
    const requestData = {};
    if (keyword && keyword.trim()) {
      requestData.keyword = keyword.trim();
    }

    // 向后端发送请求获取所有记忆内容分类
    wx.request({
      url: api.BASE_URL + '/memoryCategory/searchAllCategory',
      method: 'GET',
      data: requestData,
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let knowledgeBaseList = [];

          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            knowledgeBaseList = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            knowledgeBaseList = res.data;
          }

          // 更新页面数据
          that.setData({
            knowledgeBaseList: knowledgeBaseList
          });
        } else {
          // 请求失败
          wx.showToast({
            title: '获取知识库列表失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 加载计划页面信息
   */
  loadPlanMessage: function() {
    const that = this;
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      return;
    }
    
    // 向后端发送请求获取计划信息
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getPlanMessage',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let planMessage = {
            planedNums: 0,
            reviewNums: 0
          };
          
          // 兼容不同的返回格式
          let studyHoursFromServer = 0.0;
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: {...}}
            const data = res.data.data;
            planMessage = {
              planedNums: data.planedNums || data.PlanedNums || 0,
              reviewNums: data.reviewNums || data.ReviewNums || 0
            };
            // 从服务端获取今日总学习时长（todayTotalHours），如果不存在则为0
            studyHoursFromServer = data.todayTotalHours || data.TodayTotalHours || 0.0;
          } else if (res.data.planedNums !== undefined || res.data.PlanedNums !== undefined) {
            // 如果直接返回对象
            planMessage = {
              planedNums: res.data.planedNums || res.data.PlanedNums || 0,
              reviewNums: res.data.reviewNums || res.data.ReviewNums || 0
            };
            studyHoursFromServer = res.data.todayTotalHours || res.data.TodayTotalHours || 0.0;
          }
          
          // 更新页面数据
          that.setData({
            planMessage: planMessage,
            // 今日学习时长直接使用接口返回的 todayTotalHours，而不是本地计时
            studyHours: studyHoursFromServer
          });
        } else {
          // 请求失败
          wx.showToast({
            title: '获取计划信息失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 点击搜索框事件（显示标签页）
   */
  onSearchBoxTap: function(e) {
    this.setData({
      showStatsBar: true
    });
  },

  /**
   * 搜索输入框失去焦点事件（隐藏标签页）
   */
  onSearchBlur: function(e) {
    this.setData({
      showStatsBar: false
    });
  },

  /**
   * 搜索输入框输入事件
   */
  onSearchInput: function(e) {
    const keyword = e.detail.value;
    
    // 更新搜索关键词
    this.setData({
      searchKeyword: keyword
    });
    
    // 如果关键词为空，显示所有分类
    if (!keyword || keyword.trim() === '') {
      this.setData({
        categoryList: this.data.originalCategoryList
      });
      return;
    }
  },

  /**
   * 搜索确认事件（点击键盘搜索按钮或回车）
   */
  onSearchConfirm: function(e) {
    const keyword = e.detail.value;

    if (!keyword || keyword.trim() === '') {
      // 如果关键词为空，根据当前标签页显示相应数据
      if (this.data.activeTab === 'unselected') {
        // 我的分类页面，显示所有分类
        this.setData({
          categoryList: this.data.originalCategoryList
        });
      } else if (this.data.activeTab === 'selected') {
        // 知识库页面，显示所有知识库（不传keyword）
        this.loadKnowledgeBaseList();
      }
      return;
    }

    // 执行搜索，根据当前标签页决定搜索类型
    if (this.data.activeTab === 'unselected') {
      // 我的分类页面，搜索个人分类
      this.searchCategory(keyword);
    } else if (this.data.activeTab === 'selected') {
      // 知识库页面，搜索全部分类
      this.searchAllCategory(keyword);
    }
  },

  /**
   * 点击搜索图标触发搜索（支持不按回车也能搜索）
   */
  onSearchIconTap: function(e) {
    // 优先使用当前 data 中的 searchKeyword（input 的双向绑定）
    const keyword = this.data.searchKeyword;
    if (!keyword || keyword.trim() === '') {
      // 如果关键词为空，根据当前标签页显示相应数据
      if (this.data.activeTab === 'unselected') {
        // 我的分类页面，显示所有分类
        this.setData({
          categoryList: this.data.originalCategoryList
        });
      } else if (this.data.activeTab === 'selected') {
        // 知识库页面，显示所有知识库（不传keyword）
        this.loadKnowledgeBaseList();
      }
      return;
    }

    // 执行搜索，根据当前标签页决定搜索类型
    if (this.data.activeTab === 'unselected') {
      // 我的分类页面，搜索个人分类
      this.searchCategory(keyword.trim());
    } else if (this.data.activeTab === 'selected') {
      // 知识库页面，搜索全部分类
      this.searchAllCategory(keyword.trim());
    }
  },

  /**
   * 清空搜索
   */
  clearSearch: function() {
    // 清空搜索关键词
    this.setData({
      searchKeyword: '',
      categoryList: this.data.originalCategoryList  // 恢复完整列表
    });
  },

  /**
   * 搜索分类接口
   */
  searchCategory: function(keyword) {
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
    
    // 向后端发送搜索请求
    wx.request({
      url: api.BASE_URL + '/memoryCategory/searchCategory',
      method: 'GET',
      data: {
        keyword: keyword  // 搜索关键词参数
      },
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let searchResults = [];
          
          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            searchResults = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            searchResults = res.data;
          }
          
          // 更新页面数据
          that.setData({
            categoryList: searchResults
          });
          
          // 如果没有搜索结果，提示用户
          if (searchResults.length === 0) {
            wx.showToast({
              title: '未找到匹配的分类',
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          // 请求失败
          wx.showToast({
            title: '搜索失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 搜索所有分类接口（知识库搜索）
   */
  searchAllCategory: function(keyword) {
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

    // 向后端发送搜索请求
    wx.request({
      url: api.BASE_URL + '/memoryCategory/searchAllCategory',
      method: 'GET',
      data: {
        keyword: keyword  // 搜索关键词参数
      },
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let searchResults = [];

          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            searchResults = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            searchResults = res.data;
          }

          // 更新页面数据
          that.setData({
            knowledgeBaseList: searchResults
          });

          // 如果没有搜索结果，提示用户
          if (searchResults.length === 0) {
            wx.showToast({
              title: '未找到匹配的知识库',
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          // 请求失败
          wx.showToast({
            title: '搜索失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 每次显示时重新加载分类列表
    this.loadCategoryList();
    // 每次显示时重新加载计划信息（其中会一并更新今日学习时长）
    this.loadPlanMessage();
    // 重新计算可滚动区域高度，防止搜索框或底部 Tab 覆盖内容
    this.computeContentHeight();
    // 关闭可能遗留的全屏遮罩/弹窗状态，避免这些遮罩在返回时覆盖在列表上阻止点击
    this.setData({
      showAddCategory: false,
      showIconSelector: false,
      showSearchOverlay: false,
      showStatsBar: false
    });
  },
	/**
	 * 切换未选/已选标签
	 */
	onTabSwitch(e) {
		const tab = e.currentTarget.dataset.tab;
		if (tab && tab !== this.data.activeTab) {
			// 更新活动标签
			this.setData({
				activeTab: tab
			});

			// 根据标签类型过滤分类列表
			// unselected: 我的分类（用户自己的分类）
			// selected: 云分类（云端推荐的分类，后续可以扩展）
			if (tab === 'unselected') {
				// 显示用户自己的分类
				this.setData({
					categoryList: this.data.originalCategoryList
				});
			} else if (tab === 'selected') {
				// 加载知识库数据，如果有搜索关键词则传递
				const keyword = this.data.searchKeyword;
				this.loadKnowledgeBaseList(keyword);
			}
		}
	},
  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {
    // 页面隐藏
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {
    // 页面卸载
  },

  /**
   * 查看分类详情
   */
  viewCategoryDetail: function(e) {
    let category = e.currentTarget.dataset.category;

    // dataset 传递对象在某些环境下会变为字符串，兼容处理
    if (typeof category === 'string') {
      try {
        category = JSON.parse(category);
      } catch (err) {
        // 如果解析失败，仍尝试从字符串中读取简单 id/name（回退）
        // 格式可能是 "[object Object]"，这时直接提示错误
        console.error('解析 dataset.category 失败:', err, '原始值:', e.currentTarget.dataset.category);
        wx.showToast({
          title: '分类数据异常',
          icon: 'none',
          duration: 2000
        });
        return;
      }
    }

    if (!category || !category.id) {
      wx.showToast({
        title: '分类数据无效',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    if (category.isDemo) {
      this.setData({
        darkModal: {
          visible: true,
          title: '示例分类',
          content: '当前为未登录体验示例，可前往「复习」页体验卡片复习；登录后可创建并同步个人分类。',
          showCancel: true,
          cancelText: '去复习体验',
          confirmText: '去登录',
          cancelAction: 'review'
        }
      });
      return;
    }

    // 跳转到分类详情页面
    wx.navigateTo({
      url: `/pages/planDetail/planDetail?categoryId=${category.id}&categoryName=${encodeURIComponent(category.name)}`
    });
  },

  /**
   * 查看知识库详情
   */
  viewKnowledgeBaseDetail: function(e) {
    const item = e.currentTarget.dataset.item;

    // 跳转到分类详情页面，并传递分类ID和名称
    wx.navigateTo({
      url: `/pages/categoryDetail/categoryDetail?categoryId=${item.id}&categoryName=${encodeURIComponent(item.name || item.title || '未知分类')}`
    });
  },

  /**
   * 显示添加分类弹出框
   */
  onDarkModalCancel: function() {
    const cancelAction = this.data.darkModal && this.data.darkModal.cancelAction;
    this.setData({ 'darkModal.visible': false });
    if (cancelAction === 'review') {
      wx.switchTab({ url: '/pages/review/review' });
    }
  },

  onDarkModalConfirm: function() {
    this.setData({ 'darkModal.visible': false });
    wx.navigateTo({ url: '/pages/login/login' });
  },

  showAddCategoryPopup: function() {
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      this.setData({
        darkModal: {
          visible: true,
          title: '登录提示',
          content: '登录后即可创建个人记忆分类并云端同步学习计划。',
          showCancel: true,
          cancelText: '暂不登录',
          confirmText: '去登录',
          cancelAction: ''
        }
      });
      return;
    }
    this.setData({
      showAddCategory: true
    });
  },

  /**
   * 关闭添加分类弹出框
   */
  closeAddCategoryPopup: function() {
    this.setData({
      showAddCategory: false,
      categoryIcon: '', // 重置为空，不显示"图标"文字
      categoryIconFileName: '', // 重置图标文件名
      categoryName: ''
    });
  },

  /**
   * 阻止弹窗内容区域点击关闭
   */
  preventClose: function() {
    // 不执行任何操作，阻止事件冒泡
  },

  /**
   * 分类名称输入
   */
  onCategoryNameInput: function(e) {
    this.setData({
      categoryName: e.detail.value
    });
  },

  /**
   * 分类说明输入
   */
  onCategoryDescriptionInput: function(e) {
    this.setData({
      categoryDescription: e.detail.value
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
  },

  /**
   * 保存分类（调用后端接口）
   */
  saveCategory: function() {
    const that = this;
    
    // 验证分类名称
    if (!that.data.categoryName || that.data.categoryName.trim() === '') {
      wx.showToast({
        title: '请输入分类名称',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 验证分类图标
    if (!that.data.categoryIcon || that.data.categoryIcon.trim() === '') {
      wx.showToast({
        title: '请选择分类图标',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 验证图标文件名（必须有文件名才能生成完整的CDN URL）
    if (!that.data.categoryIconFileName || that.data.categoryIconFileName.trim() === '') {
      wx.showToast({
        title: '图标数据异常，请重新选择图标',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 验证分类说明（必须填写）
    if (!that.data.categoryDescription || that.data.categoryDescription.trim() === '') {
      wx.showToast({
        title: '请输入分类说明',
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
    
    // 直接传递轻量图标标识（如 icon:code），不再拼接外部 OSS URL
    const iconUrl = that.data.categoryIconFileName;
    
    // 向后端发送添加分类的请求
    wx.request({
      url: api.BASE_URL + '/memoryCategory/addCategory',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        name: that.data.categoryName.trim(),  // 分类名称
        details: that.data.categoryDescription.trim(),  // 分类说明 -> 后端接收字段为 details
        iconUrl: iconUrl  // 分类图标的完整CDN URL（确保缓存清理后仍能正常显示）
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 检查返回结果
          if (res.data && res.data.code === 1) {
            // 添加成功
            wx.showToast({
              title: '添加成功',
              icon: 'success',
              duration: 2000
            });
            
            // 关闭弹出框
            setTimeout(function() {
              that.setData({
                showAddCategory: false,
                categoryIcon: '',
                categoryIconFileName: '',
                categoryName: '',
                categoryDescription: ''
              });
              
              // 重新加载分类列表
              that.loadCategoryList();
              
              // 重新加载计划信息
              that.loadPlanMessage();
            }, 2000);
          } else {
            // 添加失败
            const errorMsg = res.data && res.data.msg ? res.data.msg : '添加分类失败';
            wx.showToast({
              title: errorMsg,
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          // HTTP状态码错误
          wx.showToast({
            title: '网络请求失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 获取今日学习时长（小时，保留一位小数）
   * 与复习页面的计时器逻辑保持一致
   */
  loadStudyHours: function() {
    // 获取今日的存储键（与复习页面getTodayStorageKey逻辑一致）
    const now = new Date();
    const hour = now.getHours();
    // 如果当前时间在凌晨2点之后，认为是今天；否则认为是昨天
    let dateKey = '';
    if (hour >= 2) {
      // 今天的日期
      dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    } else {
      // 昨天的日期
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      dateKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    }
    const storageKey = `review_timer_${dateKey}`;
    
    // 从本地存储读取今日学习时长（秒数）
    const timerData = wx.getStorageSync(storageKey);
    const totalSeconds = timerData ? (timerData.totalSeconds || 0) : 0;
    
    // 转换为小时，保留一位小数
    let studyHours = parseFloat((totalSeconds / 3600).toFixed(1));
    
    // 如果学习时间不足3分钟（180秒），则按0.0小时计算
    if (totalSeconds < 180) {
      studyHours = 0.0;
    }
    
    // 更新页面数据
    this.setData({
      studyHours: studyHours
    });
  }
});
