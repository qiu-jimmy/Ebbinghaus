const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
const app = getApp();

// 模块加载时不再打印调试日志

Page({
  data: {
    // 导航栏高度（由 navBarUtils 填充）
    navBarHeight: 0,
    // 页面要展示的分类信息（由路由参数或后端填充）
    categoryId: null,
    categoryName: '',
    fullCategoryName: '',
    categoryDetails: '',
    categoryUserName: '',
    collectionNum: 0, // 收藏数量，用于显示徽章数字
    // 来自 planDetail 页面跳转标识，若为 true 则隐藏添加按钮和用户名
    fromPlanDetail: false
  },
  // 控制自定义添加分类模态框显示
  showAddCategoryModal: false,

  onLoad(options) {
    // 设置导航栏数据（navBarUtils 会计算 navBarHeight）
    try {
      navBarUtils.setPageNavBarData(this, { log: false });
    } catch (e) {
      // 忽略 navBar 设置异常，不打印日志
    }


    // 接收路由参数（例如从计划页跳转传来的 categoryId/categoryName）
    if (options && options.categoryName) {
      const fullName = decodeURIComponent(options.categoryName || '');
      this.setData({
        fullCategoryName: fullName,
        categoryName: this.truncateCategoryName(fullName),
        categoryId: options.categoryId || null
      });

      // 标记是否来自 planDetail 页面
      const fromPlan = options.fromPlanDetail === '1' || options.fromPlanDetail === 'true';
      this.setData({ fromPlanDetail: fromPlan });

      // 优先尝试通过 eventChannel 接收上一个页面传递的分类详情数据（避免重复请求）
      const eventChannel = this.getOpenerEventChannel && this.getOpenerEventChannel();
      let handledByChannel = false;
      if (eventChannel && eventChannel.on) {
        eventChannel.on('acceptCategoryDetail', (payloadWrapper) => {
          try {
            const payload = payloadWrapper && payloadWrapper.categoryDetail ? payloadWrapper.categoryDetail : payloadWrapper;
            if (payload) {
              // payload 对应后端 TureCategoryDetailsVO：{ details, name, collectionNum, categoryDetailsVOList }
              const categoryNameFromPayload = payload.name || decodeURIComponent(options.categoryName || '');
              const categoryDetailsText = payload.details || '';
              const collectionNum = payload.collectionNum || 0;
              const detailsList = Array.isArray(payload.categoryDetailsVOList) ? payload.categoryDetailsVOList : [];

              const sections = detailsList.map(item => ({
                title: item.title || '',
                memoryItemId: item.id || item.memoryItemId || ''
              }));

              this.setData({
                fullCategoryName: categoryNameFromPayload,
                categoryName: this.truncateCategoryName(categoryNameFromPayload),
                categoryDetails: categoryDetailsText,
                collectionNum: collectionNum,
                sections: sections
              });

              handledByChannel = true;
            }
          } catch (e) {
            console.warn('处理 eventChannel 分类详情数据失败，回退为网络请求', e);
          }
        });
      }

      // 如果 eventChannel 没有在短时间内提供数据，则回退为网络请求加载详情
      if (options.categoryId) {
        setTimeout(() => {
          if (!handledByChannel) {
            this.loadCategoryDetail(options.categoryId);
          }
        }, 80);
      }
    }
  },

  onReady() {
    // 再次确保 navBarHeight 已正确设置
    // navBarUtils 在 setPageNavBarData 中会写入 navBarHeight
    // onReady 不打印调试日志
  },

  onShow() {
    // onShow 不打印调试日志
  },

  /**
   * 截断分类名称用于导航栏显示，保留全名在 fullCategoryName
   * @param {string} name
   * @param {number} maxLen
   * @returns {string}
   */
  truncateCategoryName(name, maxLen = 15) {
    if (!name) return '';
    const str = String(name);
    if (str.length <= maxLen) return str;
    return str.slice(0, maxLen) + '...';
  },

  // 返回上一页
  goBack() {
    // 记录日志并尝试返回历史页面（navigateBack），如果失败则切换到计划页
    // 小提示（便于确认回调是否触发）
    try {
      wx.navigateBack({
        delta: 1,
        success: () => {
          // 不打印成功日志
        },
        fail: (err) => {
          // 返回失败时切换到计划页（不打印日志）
          wx.switchTab({
            url: '/pages/plan/plan'
          });
        }
      });
    } catch (e) {
      // 兜底：切换到计划页，不打印异常日志
      wx.switchTab({
        url: '/pages/plan/plan'
      });
    }
  },



  // 添加分类
  onAddTap() {
    // 显示自定义确认框（自定义样式更灵活）
    this.setData({ showAddCategoryModal: true });
  },

  // 发送添加分类请求
  addOtherCategory() {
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
      title: '添加中...',
      mask: true
    });

    // 向后端发送添加分类请求
    wx.request({
      url: api.BASE_URL + '/memoryCategory/addOtherCategory',
      method: 'GET', // 根据接口定义使用POST方法
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        categoryId: this.data.categoryId  // 传递当前分类ID
      },
      success: (res) => {
        wx.hideLoading();

        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          // 添加成功
          wx.showToast({
            title: '添加成功',
            icon: 'success',
            duration: 2000
          });

          // 可以选择刷新页面数据或返回上一页
          // 这里选择延迟返回上一页
          setTimeout(() => {
            wx.navigateBack({
              delta: 1
            });
          }, 1500);
        } else {
          // 添加失败
          const errorMsg = res.data && res.data.msg ? res.data.msg : '添加失败，没有内容。';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('添加分类请求失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
 
  // 取消添加分类（隐藏自定义模态框）
  onCancelAddCategory() {
    this.setData({ showAddCategoryModal: false });
  },

  // 确认添加分类（隐藏模态框并发送请求）
  onConfirmAddCategory() {
    this.setData({ showAddCategoryModal: false });
    // 调用已有的请求方法
    this.addOtherCategory();
  },

  // 跳转到编辑分类页面
  goToEditCategory() {
    const { categoryId } = this.data;

    if (!categoryId) {
      wx.showToast({
        title: '分类信息不完整',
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
      title: '加载中...',
      mask: true
    });

    // 发送请求获取编辑分类详情
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getEditCategoryDetail',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        categoryId: categoryId
      },
      success: (res) => {
        wx.hideLoading();

        if (res.statusCode === 200 && res.data && res.data.code === 1 && res.data.data) {
          // 请求成功，获取编辑数据
          const editData = res.data.data;

          // 跳转到编辑分类页面，传递分类ID和编辑数据
          wx.navigateTo({
            url: `/pages/editCategory/editCategory?categoryId=${categoryId}&editData=${encodeURIComponent(JSON.stringify(editData))}`,
            success: () => {
              // 跳转成功
            },
            fail: (err) => {
              console.error('跳转到编辑分类页面失败:', err);
              wx.showToast({
                title: '跳转失败',
                icon: 'none',
                duration: 2000
              });
            }
          });
        } else {
          // 请求失败
          const errorMsg = res.data && res.data.msg ? res.data.msg : '获取编辑数据失败';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('获取编辑分类详情失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  // 点击内容行，获取详情后跳转至任务详情页面
  onSectionRowTap(e) {
    const index = e.currentTarget.dataset.index;
    const section = this.data.sections[index];
    if (!section) {
      wx.showToast({ title: '数据不存在', icon: 'none' });
      return;
    }
    const memoryItemId = String(section.memoryItemId || '');
    const title = section.title || '';
    if (!memoryItemId) {
      wx.showToast({ title: '该记忆内容不存在', icon: 'none' });
      return;
    }

    // 获取用户token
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

    // 发送JSON请求获取记忆详情
    wx.showLoading({ title: '加载中...', mask: true });
    wx.request({
      url: api.BASE_URL + '/memoryItems/getMemoryDetailsItem',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: { memoryItemId: memoryItemId },
      success: (res) => {
        wx.hideLoading();
        console.log('获取记忆详情响应:', res);

        if (res.statusCode === 200 && res.data && res.data.code === 1 && res.data.data) {
          // 请求成功，跳转到任务详情页面
          wx.navigateTo({
            url: `/pages/taskDetail/taskDetail?memoryItemId=${memoryItemId}&title=${encodeURIComponent(title)}&fromCategoryDetail=1`
          });
        } else {
          wx.showToast({
            title: res.data && res.data.msg || '获取详情失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('获取记忆详情失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 加载分类详情数据
   * @param {Long} categoryId 分类ID
   */
  loadCategoryDetail: function(categoryId) {
    const that = this;

    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;

    if (!token) {
      wx.navigateTo({
        url: '/pages/login/login'
      });
      return;
    }

    // 首先获取分类基本信息（从搜索API获取所有分类，然后筛选）
    wx.request({
      url: api.BASE_URL + '/memoryCategory/searchAllCategory',
      method: 'GET',
      data: {
        keyword: '' // 空关键字获取所有分类
      },
      header: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          // 请求成功
          let categories = [];

          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            categories = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            categories = res.data;
          }

          // 根据categoryId找到对应的分类信息
          const categoryInfo = categories.find(cat => cat.id == categoryId);

          if (categoryInfo) {
            // 更新分类基本信息
            that.setData({
              fullCategoryName: categoryInfo.name || '',
              categoryName: this.truncateCategoryName(categoryInfo.name || ''),
              categoryDetails: categoryInfo.details || '',
              categoryUserName: categoryInfo.userName || '',
              collectionNum: categoryInfo.collectionNum || 0
            });
          } else {
            // 未找到对应分类信息，静默处理
          }
        } else {
          // 请求失败
          wx.showToast({
            title: '获取分类信息失败',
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

    // 然后获取分类的内容详情（保持原有逻辑）
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getCategoryDetail',
      method: 'GET',
      data: {
        categoryId: categoryId
      },
      header: {
        'Content-Type': 'application/json',
        'Accept': '*/*', // 接受任何内容类型，避免406错误
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        console.log('getCategoryDetail 响应状态:', res.statusCode);
        console.log('getCategoryDetail 响应数据:', res.data);
        if (res.statusCode === 200) {
          // 请求成功
          let categoryDetails = [];

          // 处理API响应数据结构
          if (res.data.code === 1 && res.data.data) {
            const responseData = res.data.data;

            // 更新分类基本信息
            that.setData({
              fullCategoryName: responseData.name || '',
              categoryName: that.truncateCategoryName(responseData.name || ''),
              categoryDetails: responseData.details || '',
              collectionNum: responseData.collectionNum || 0
            });

            // 获取内容列表
            categoryDetails = responseData.categoryDetailsVOList || [];
          } else if (Array.isArray(res.data)) {
            categoryDetails = res.data;
          }

          console.log('categoryDetails:', categoryDetails);
          console.log('第一个item的id类型:', typeof categoryDetails[0]?.id, '值:', categoryDetails[0]?.id);

          // 将分类详情数据转换为sections格式，现在id已经是字符串格式
          const sections = categoryDetails.map(item => ({
            title: item.title || '无标题',
            memoryItemId: item.memoryItemId || item.id || '' // id已经是字符串，无需转换
          }));

          // 更新页面数据
          that.setData({
            sections: sections
          });
        } else {
          // 请求失败
          console.error('getCategoryDetail 请求失败:', res.statusCode, res.data);
          wx.showToast({
            title: `获取内容详情失败 (${res.statusCode})`,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('getCategoryDetail 网络错误:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  }
});


