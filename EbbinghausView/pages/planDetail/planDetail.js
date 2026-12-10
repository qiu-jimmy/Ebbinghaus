// 分类详情页面逻辑文件
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

function encodeBase64(str) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  let i = 0;
  while (i < str.length) {
    const c1 = str.charCodeAt(i++);
    const c2 = str.charCodeAt(i++);
    const c3 = str.charCodeAt(i++);
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4);
    const e3 = isNaN(c2) ? 64 : ((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6);
    const e4 = isNaN(c3) ? 64 : (c3 & 63);
    output += chars.charAt(e1) + chars.charAt(e2) +
      (e3 === 64 ? '=' : chars.charAt(e3)) +
      (e4 === 64 ? '=' : chars.charAt(e4));
  }
  return output;
}

/**
 * 生成方案 4 环形进度 SVG Data URI（零图片体积，任意分辨率清晰）
 */
function buildProgressRingSvg(completedNum, totalNum, status) {
  const r = 9;
  const c = 2 * Math.PI * r;
  if (status === 0) {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 24 24'><circle cx='12' cy='12' r='${r}' fill='none' stroke='#3A2A29' stroke-width='2.2'/><line x1='9.8' y1='9' x2='9.8' y2='15' stroke='#C96A5B' stroke-width='2' stroke-linecap='round'/><line x1='14.2' y1='9' x2='14.2' y2='15' stroke='#C96A5B' stroke-width='2' stroke-linecap='round'/></svg>`;
    return 'data:image/svg+xml;base64,' + encodeBase64(svg);
  }
  const total = totalNum > 0 ? totalNum : 1;
  const pct = Math.max(0, Math.min(1, (completedNum || 0) / total));
  const offset = (c * (1 - pct)).toFixed(2);
  const stroke = pct >= 0.85 ? '#24B494' : (pct >= 0.5 ? '#489E8B' : '#7E848E');
  const arc = pct > 0
    ? `<circle cx='12' cy='12' r='${r}' fill='none' stroke='${stroke}' stroke-width='2.3' stroke-linecap='round' stroke-dasharray='${c.toFixed(2)}' stroke-dashoffset='${offset}' transform='rotate(-90 12 12)'/>`
    : '';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 24 24'><circle cx='12' cy='12' r='${r}' fill='none' stroke='#2D3037' stroke-width='2.3'/>${arc}</svg>`;
  return 'data:image/svg+xml;base64,' + encodeBase64(svg);
}

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 导航栏高度
    navBarHeight: 0,
    // 分类ID（从上一个页面传递）
    categoryId: '',
    // 分类名称
    categoryName: '数学',
    // 当前日期
    currentDate: '2025-10-21',
    // 搜索关键词
    searchKeyword: '',
    // 任务列表数据（初始为空数组，等待后端数据加载）
    taskList: [],
    // 原始任务列表数据（用于搜索时恢复）
    originalTaskList: [],
    // 添加内容弹窗
    showAddContentPopup: false
    ,// 操作菜单相关：是否显示操作菜单（右上角），以及当前作用的分类ID
    showOperateMenu: false,
    operateMenuCategoryId: null
  },

  /**
   * 截断分类名称，如果过长则添加省略号
   * @param {string} name - 原始分类名称
   * @param {number} maxLength - 最大长度（默认10个字符）
   * @returns {string} - 截断后的分类名称
   */
  truncateCategoryName: function(name, maxLength = 4) {
    if (!name || typeof name !== 'string') {
      return name || '';
    }
    // 如果名称长度超过最大长度，截断并添加省略号
    if (name.length > maxLength) {
      return name.substring(0, maxLength) + '...';
    }
    return name;
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    console.log('分类详情页面onLoad', options);
    
    // 获取系统信息，设置导航栏高度
    navBarUtils.setPageNavBarData(this, { log: false });
    
    // 获取传递的参数
    if (options.categoryId) {
      this.setData({
        categoryId: options.categoryId
      });
    }
    
    if (options.categoryName) {
      // 对分类名称进行截断处理，防止过长遮挡返回按钮
      const originalName = decodeURIComponent(options.categoryName);
      const truncatedName = this.truncateCategoryName(originalName);
      this.setData({
        categoryName: truncatedName
      });
    }
    
    // 设置当前日期
    this.setCurrentDate();
    
    // 加载任务列表数据
    this.loadTaskList();
  },

  /**
   * 设置当前日期
   */
  setCurrentDate: function() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    this.setData({
      currentDate: dateStr
    });
  },

  /**
   * 返回上一页
   */
  goBack: function() {
    // 在返回上一页前尝试刷新上一个页面（例如 plan 页面）
    try {
      const pagesStack = getCurrentPages();
      if (pagesStack && pagesStack.length >= 2) {
        const prevPage = pagesStack[pagesStack.length - 2];
        if (prevPage) {
          // 如果上一页有 loadCategoryList 方法（plan 页面），则调用刷新
          if (typeof prevPage.loadCategoryList === 'function') {
            try {
              prevPage.loadCategoryList();
            } catch (e) {
              // 忽略刷新错误
            }
          }
          if (typeof prevPage.loadPlanMessage === 'function') {
            try {
              prevPage.loadPlanMessage();
            } catch (e) {
              // 忽略
            }
          }
        }
      }
    } catch (e) {
      // 忽略任何异常，不阻塞返回
    }

    wx.navigateBack({
      delta: 1
    });
  },

  /**
   * 删除分类按钮点击事件
   */
  onDeleteCategory: function() {
    const that = this;
    const categoryId = this.data.categoryId;
    
    if (!categoryId) {
      wx.showToast({
        title: '分类信息异常',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 获取登录token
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
    
    // 显示深色确认弹窗
    this._pendingDeleteCategory = { categoryId, token };
    this.setData({ deleteModalVisible: true });
  },

  onDeleteModalCancel: function() {
    this._pendingDeleteCategory = null;
    this.setData({ deleteModalVisible: false });
  },

  onDeleteModalConfirm: function() {
    const pending = this._pendingDeleteCategory;
    this._pendingDeleteCategory = null;
    this.setData({ deleteModalVisible: false });
    if (pending && pending.categoryId && pending.token) {
      this.doDeleteCategoryRequest(pending.categoryId, pending.token);
    }
  },

  /**
   * 执行删除分类请求
   */
  doDeleteCategoryRequest: function(categoryId, token) {
    const that = this;
    
    // 显示加载提示
    wx.showLoading({
      title: '删除中...',
      mask: true
    });
    
    // 向后端发送删除请求
    wx.request({
      url: api.BASE_URL + '/memoryCategory/deleteCategory',
      method: 'GET',
      data: {
        deleteCategoryID: categoryId
      },
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: function(res) {
        wx.hideLoading();
        
        if (res.statusCode === 200) {
          // 检查返回结果
          let resultData = null;
          
          // 兼容不同的返回格式
          if (res.data && res.data.code === 1 && res.data.data !== undefined) {
            resultData = res.data.data;
          } else if (res.data && Array.isArray(res.data)) {
            resultData = res.data;
          }
          
          // 如果返回值为空则删除成功，不为空则删除失败
          if (!resultData || (Array.isArray(resultData) && resultData.length === 0) || resultData === null) {
            // 删除成功
            wx.showToast({
              title: '删除成功',
              icon: 'success',
              duration: 2000
            });
            
            // 延迟返回上一页
            setTimeout(function() {
              // 使用页面的 goBack 方法以触发上级页面刷新
              try { that.goBack(); } catch (e) { wx.navigateBack({ delta: 1 }); }
            }, 1500);
          } else {
            // 删除失败（返回值不为空）
            wx.showToast({
              title: '删除失败，该分类下还有内容',
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          // HTTP状态码错误
          wx.showToast({
            title: '删除失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: function(err) {
        wx.hideLoading();
        console.error('删除分类请求失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },



  /**
   * 执行删除分类
   */
  doDeleteCategory: function() {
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

    wx.request({
      url: api.BASE_URL + `/memoryCategory/delete/${this.data.categoryId}`,
      method: 'DELETE',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: function(res) {
        if (res.statusCode === 200) {
          wx.showToast({
            title: '删除成功',
            icon: 'success',
            duration: 2000
          });
          
          // 返回上一页
          setTimeout(function() {
            try { that.goBack(); } catch (e) { wx.navigateBack({ delta: 1 }); }
          }, 1000);
        } else {
          wx.showToast({
            title: '删除失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: function(err) {
        console.error('删除分类失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 加载任务列表数据
   */
  loadTaskList: function() {
    const that = this;
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      console.log('用户未登录，无法获取任务列表');
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      // 如果未登录，返回上一页
      setTimeout(() => {
        try { this.goBack(); } catch (e) { wx.navigateBack(); }
      }, 2000);
      return;
    }

    console.log('开始加载记忆内容列表');
    console.log('分类ID:', that.data.categoryId);
    console.log('请求URL: ' + api.BASE_URL + '/memoryItems/getMemoryItems');
    
    // 向后端发送请求获取记忆内容列表
    wx.request({
      url: api.BASE_URL + '/memoryItems/getMemoryItems',
      method: 'GET',
      data: {
        categoryId: that.data.categoryId  // 传递分类ID作为参数
      },
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        console.log('获取记忆内容响应:', res);
        
        if (res.statusCode === 200) {
          // 请求成功
          let memoryList = [];
          
          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            memoryList = res.data.data;
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            memoryList = res.data;
          }
          
          console.log('记忆内容列表数据:', memoryList);
          
          // 将后端返回的数据转换为页面显示的数据格式
          // 重要：memoryItemId 必须保持为字符串格式，避免大整数精度丢失
          const taskList = memoryList.map(item => {
            const completedNum = item.currentStage || 0;
            const totalNum = item.totalStages || 0;
            const status = item.status !== undefined ? item.status : 1;
            return {
              id: String(item.memoryItemId),  // 转为字符串，避免精度丢失
              title: item.title,
              createDate: item.createdAt,  // 创建日期
              completedNum: completedNum,  // 当前阶段
              totalNum: totalNum,  // 总阶段
              status: status,  // 状态：0-暂停复习，1-正常复习
              progressRingSrc: buildProgressRingSvg(completedNum, totalNum, status)
            };
          });
          
          console.log('转换后的任务列表（前3条）:', taskList.slice(0, 3));
          
          // 更新页面数据
          that.setData({
            taskList: taskList,
            originalTaskList: taskList  // 保存原始完整列表，用于搜索
          });
          
          console.log('记忆内容列表加载成功，共', taskList.length, '条记录');
        } else {
          // 请求失败
          console.error('获取记忆内容失败:', res);
          wx.showToast({
            title: '获取记忆内容失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('请求记忆内容失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 搜索输入
   */
  onSearchInput: function(e) {
    const keyword = e.detail.value;
    this.setData({
      searchKeyword: keyword
    });
    
    // 如果关键词为空，显示全部任务
    if (!keyword || keyword.trim() === '') {
      this.setData({
        taskList: this.data.originalTaskList
      });
      return;
    }
    
    // 执行搜索（本地搜索已加载的数据）
    this.searchTasks(keyword);
  },

  /**
   * 搜索任务
   */
  searchTasks: function(keyword) {
    // 从原始任务列表中过滤
    const allTasks = this.data.originalTaskList;
    const filteredTasks = allTasks.filter(task => {
      return task.title && task.title.indexOf(keyword) !== -1;
    });
    
    this.setData({
      taskList: filteredTasks
    });
  },

  /**
   * 查看任务详情
   */
  viewTaskDetail: function(e) {
    const task = e.currentTarget.dataset.task;
    console.log('========================================');
    console.log('查看任务详情 - task对象:', task);
    console.log('task.id:', task.id);
    console.log('task.id类型:', typeof task.id);
    console.log('task.title:', task.title);
    console.log('========================================');

    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(task.id || '');

    if (!memoryItemId || memoryItemId === '') {
      console.error('错误: task.id 为空！');
      wx.showToast({
        title: '记忆内容异常',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    console.log('传递的memoryItemId:', memoryItemId);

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
          const status = task.status !== undefined ? task.status : 1;
          wx.navigateTo({
            url: `/pages/taskDetail/taskDetail?memoryItemId=${memoryItemId}&title=${encodeURIComponent(task.title || '')}&reviewCount=${task.completedNum || 0}&currentProgress=${task.completedNum || 0}&totalProgress=${task.totalNum || 0}&createdDate=${task.createDate || ''}&status=${status}`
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
   * 添加任务
   */
  addTask: function() {
    console.log('显示添加内容弹窗');
    this.setData({
      showAddContentPopup: true
    });
  },

  /**
   * 关闭添加弹窗
   */
  closeAddContentPopup: function() {
    this.setData({
      showAddContentPopup: false
    });
  },

  /**
   * 阻止弹窗冒泡
   */
  preventClose: function() {},

  /**
   * 切换操作菜单（右上角操作图标）
   * 如果传入 data-category-id，则优先使用该 id，否则使用当前页面的 categoryId
   */
  toggleOperateMenu: function(e) {
    const categoryIdFromEvent = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.categoryId : null;
    const currentCategoryId = categoryIdFromEvent || this.data.categoryId || null;
    this.setData({
      showOperateMenu: !this.data.showOperateMenu,
      operateMenuCategoryId: currentCategoryId
    });
  },

  /**
   * 关闭操作菜单（遮罩层点击）
   */
  closeOperateMenu: function() {
    this.setData({
      showOperateMenu: false,
      operateMenuCategoryId: null
    });
  },

  /**
   * 显示分类信息（从 operateMenuCategoryId 或 categoryId 中读取）
   */
  showCategoryInfo: function() {
    const id = this.data.operateMenuCategoryId || this.data.categoryId;
    const name = this.data.categoryName || '';
    // 关闭菜单
    this.setData({ showOperateMenu: false, operateMenuCategoryId: null });

    if (!id) {
      wx.showToast({
        title: '分类信息异常',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 从本地存储获取 token（与其他请求保持一致）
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

    // 向后端请求分类详情数据，然后通过 eventChannel 传给 categoryDetail 页面以完成展示
    wx.showLoading({ title: '加载中...', mask: true });
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getCategoryDetail',
      method: 'GET',
      data: { categoryId: id },
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (res) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          // 兼容后端包装与直接返回两种格式
          let payload = null;
          if (res.data && res.data.code === 1 && res.data.data) {
            payload = res.data.data;
          } else if (res.data) {
            payload = res.data;
          }

          // 跳转并通过 eventChannel 传递 payload（TureCategoryDetailsVO）
          wx.navigateTo({
            url: `/pages/categoryDetail/categoryDetail?categoryId=${encodeURIComponent(id)}&categoryName=${encodeURIComponent(name)}&fromPlanDetail=1`,
            success: function(navRes) {
              try {
                navRes.eventChannel.emit('acceptCategoryDetail', { categoryDetail: payload });
              } catch (e) {
                // 若 eventChannel 不可用，仍然继续跳转（目标页面会自行请求数据）
                console.warn('无法通过 eventChannel 传递数据，回退为直接跳转', e);
              }
            }
          });
        } else {
          wx.showToast({
            title: '获取分类详情失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('获取分类详情请求失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 删除分类（从操作菜单触发）
   * 此方法仅调用已有的删除逻辑（onDeleteCategory），并在调用前关闭菜单
   */
  confirmDeleteCategory: function() {
    // 先关闭菜单
    this.setData({ showOperateMenu: false, operateMenuCategoryId: null });
    // 调用已有删除流程（会再弹出确认框）
    this.onDeleteCategory();
  },

  /**
   * 单个添加
   */
  onSingleAdd: function() {
    this.closeAddContentPopup();
    wx.navigateTo({
      url: `/pages/addMemory/addMemory?categoryId=${this.data.categoryId}`
    });
  },

  /**
   * 批量添加
   */
  onBatchAdd: function() {
    this.closeAddContentPopup();
    wx.navigateTo({
      url: '/pages/batchUpload/batchUpload'
    });
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    console.log('分类详情页面onShow');
    // 每次显示时重新加载任务列表
    this.loadTaskList();
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {
    console.log('分类详情页面隐藏');
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {
    console.log('分类详情页面卸载');
  }
});

