// 编辑曲线页面逻辑
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 导航栏高度
    navBarHeight: 0,
    // 页面标题
    pageTitle: '新增曲线',
    // 是否编辑模式
    isEditMode: false,
    // 曲线ID（用于编辑模式）
    curveId: null,
    // 曲线名称
    curveName: '标准艾宾浩斯曲线',
    // 复习节点列表
    reviewNodes: [
      { index: 0, interval: 1 },  // 第2次复习，距上次1天
      { index: 1, interval: 2 },  // 第3次复习，距上次2天
      { index: 2, interval: 3 }   // 第4次复习，距上次3天
    ],
    // 总复习次数（固定第1次 + 动态节点数量）
    totalReviewCount: 4,
    // 记忆周期（天）
    memoryCycle: 6,
    // 修改节点弹窗相关
    showModifyModal: false,
    editingNodeIndex: -1,
    editingNodeInterval: '',
    // 删除节点弹窗相关
    showDeleteModal: false,
    deletingNodeIndex: -1,
    // 删除曲线弹窗相关
    showDeleteCurveModal: false,
    // 保存曲线弹窗相关
    showSaveCurveModal: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function(options) {
    console.log('编辑曲线页面加载');
    // 页面加载时获取系统信息，设置导航栏高度
    this.getSystemInfo();
    // 从上一页传递的参数中获取曲线数据（允许有）
    if (options.curveId) {
      console.log('编辑的曲线ID:', options.curveId);
      
      // 设置编辑模式的数据
      this.setData({
        pageTitle: '编辑曲线',
        isEditMode: true,
        curveId: options.curveId
      });
      
      // 从后端获取曲线详情
      this.loadCurveDetail(options.curveId);
    } else {
      console.log('新建曲线模式');
      // 初始化默认的复习节点
      this.updateSummary();
    }
  },

  /**
   * 从后端获取曲线详情
   */
  loadCurveDetail: function(curveId) {
    const that = this;
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      console.log('用户未登录，无法获取曲线详情');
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
    
    // 向后端请求曲线详情
    wx.request({
      url: api.BASE_URL + '/curves/getCurvesDetail',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: {
        id: curveId  // 传递曲线ID
      },
      success: (res) => {
        console.log('获取曲线详情响应:', res);
        wx.hideLoading();
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 获取成功的曲线详情数据
          const curveDetail = res.data.data;
          console.log('曲线详情数据:', curveDetail);
          
          // 设置曲线名称
          that.setData({
            curveName: curveDetail.name || '未命名曲线'
          });
          
          // 解析间隔时间字符串
          if (curveDetail.intervalTime) {
            that.parseIntervalTime(curveDetail.intervalTime);
          }
          
          console.log('曲线详情加载成功');
        } else {
          // 请求失败
          const errorMsg = res.data.message || res.data.msg || '获取曲线详情失败';
          console.error('获取曲线详情失败:', errorMsg);
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('请求曲线详情失败:', err);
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
   * 解析间隔时间字符串，计算复习次数和记忆周期
   */
  parseIntervalTime: function(intervalTimeStr) {
    if (!intervalTimeStr) {
      return;
    }
    
    try {
      // 假设后端返回的格式为 "1,2,4,7,15,30,90,180" 这样的数字序列（累计天数）
      const intervals = intervalTimeStr.split(',');
      const intervalArray = intervals.map(i => parseInt(i.trim())).filter(i => !isNaN(i));
      
      console.log('解析后的间隔数组:', intervalArray);
      
      if (intervalArray.length > 1) {
        // 将累计天数转换为间隔天数
        const nodeArray = [];
        for (let i = 1; i < intervalArray.length; i++) {
          const interval = intervalArray[i] - intervalArray[i - 1];
          nodeArray.push({ index: i - 1, interval: interval });
        }
        
        // 计算总天数（最后一个累计天数）
        const memoryCycle = intervalArray[intervalArray.length - 1];
        
        this.setData({
          reviewNodes: nodeArray,
          totalReviewCount: nodeArray.length + 1,
          memoryCycle: memoryCycle
        });
        
        console.log('解析结果 - 节点列表:', nodeArray, '记忆周期:', memoryCycle);
      } else if (intervalArray.length === 1) {
        // 如果只有一个数字，则将其作为间隔天数
        console.log('单个间隔天数:', intervalArray[0]);
        this.setData({
          reviewNodes: [{ index: 0, interval: intervalArray[0] }],
          totalReviewCount: 2,
          memoryCycle: intervalArray[0]
        });
      }
    } catch (error) {
      console.error('解析间隔时间失败:', error);
    }
  },

  /**
   * 更新汇总信息
   */
  updateSummary: function() {
    const { reviewNodes } = this.data;
    // 计算总复习次数（固定第1次 + 动态节点数）
    const totalReviewCount = reviewNodes.length + 1;
    
    // 计算记忆周期：累加所有间隔天数
    let memoryCycle = 0;
    reviewNodes.forEach(node => {
      memoryCycle += node.interval;
    });
    
    this.setData({
      totalReviewCount: totalReviewCount,
      memoryCycle: memoryCycle
    });
    
    console.log('汇总信息更新 - 总次数:', totalReviewCount, '记忆周期:', memoryCycle);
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
    console.log('编辑曲线页面渲染完成');
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function() {
    console.log('编辑曲线页面显示');
  },

  /**
   * 返回上一页
   */
  goBack: function() {
    console.log('点击返回按钮');
    wx.navigateBack();
  },

  /**
   * 删除曲线 - 显示删除确认弹窗
   */
  onDeleteClick: function() {
    console.log('点击删除按钮');
    // 显示删除确认弹窗
    this.setData({
      showDeleteCurveModal: true
    });
  },

  /**
   * 保存曲线 - 向后端发送请求
   */
  onSaveClick: function() {
    console.log('点击保存按钮');
    
    // 验证曲线名称是否为空
    if (!this.data.curveName || this.data.curveName.trim() === '') {
      wx.showToast({
        title: '请输入曲线名称',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 检查登录状态，获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      console.log('用户未登录，无法保存曲线');
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 构造间隔时间字符串（累计天数）
    // 第1次复习是第1天，后续复习需要累加间隔天数
    let currentDay = 1;  // 第1次复习是第1天
    const intervalArray = [currentDay];  // 第一个是1
    
    // 遍历所有复习节点，累加间隔天数
    this.data.reviewNodes.forEach(node => {
      currentDay += node.interval;  // 累加间隔天数
      intervalArray.push(currentDay);  // 添加累计天数
    });
    
    const intervalTime = intervalArray.join(',');
    console.log('间隔时间字符串（累计天数）:', intervalTime);
    
    // 显示加载提示
    wx.showLoading({
      title: '保存中...',
      mask: true
    });
    
    // 根据编辑模式选择不同的API
    const isEditMode = this.data.isEditMode;
    const apiUrl = isEditMode ? api.BASE_URL + '/curves/updateCurves' : api.BASE_URL + '/curves/addCurves';
    
    // 构造请求数据
    const requestData = {
      name: this.data.curveName,  // 曲线名称
      intervalTime: intervalTime   // 间隔时间（格式：1,2,4,7）
    };
    
    // 如果是编辑模式，需要传递曲线ID
    if (isEditMode) {
      requestData.id = this.data.curveId;
      console.log('编辑模式，传递曲线ID:', this.data.curveId);
    }
    
    // 发送保存曲线请求
    wx.request({
      url: apiUrl,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      data: requestData,
      success: (res) => {
        console.log('保存曲线响应:', res);
        wx.hideLoading();
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 保存成功
          console.log('曲线保存成功');
          const savedCurve = res.data.data;
          console.log('保存的曲线数据:', savedCurve);
          
          // 显示成功弹窗
          this.setData({
            showSaveCurveModal: true
          });
        } else {
          // 保存失败
          const errorMsg = res.data.message || res.data.msg || '保存失败';
          console.error('保存曲线失败:', errorMsg);
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('请求保存曲线失败:', err);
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
   * 曲线名称输入事件
   */
  onNameInput: function(e) {
    const value = e.detail.value;
    this.setData({
      curveName: value
    });
  },

  /**
   * 添加节点
   */
  onAddNode: function() {
    console.log('点击添加节点');
    const { reviewNodes } = this.data;
    // 添加新节点，默认间隔为1天
    const newNode = { index: reviewNodes.length, interval: 1 };
    reviewNodes.push(newNode);
    
    this.setData({
      reviewNodes: reviewNodes
    });
    
    // 更新汇总信息
    this.updateSummary();
    
    wx.showToast({
      title: '已添加新节点',
      icon: 'success',
      duration: 1500
    });
  },

  /**
   * 修改节点
   */
  onModifyNode: function(e) {
    const index = e.currentTarget.dataset.index;
    const { reviewNodes } = this.data;
    const node = reviewNodes[index];
    
    console.log('修改节点:', index, node);
    
    // 显示修改弹窗，将间隔天数转换为字符串以便输入框显示
    this.setData({
      showModifyModal: true,
      editingNodeIndex: index,
      editingNodeInterval: node.interval.toString()
    });
  },

  /**
   * 删除节点 - 显示删除确认弹窗
   */
  onDeleteNode: function(e) {
    const index = e.currentTarget.dataset.index;
    console.log('删除节点:', index);
    
    // 显示删除确认弹窗
    this.setData({
      showDeleteModal: true,
      deletingNodeIndex: index
    });
  },

  /**
   * 确认删除节点
   */
  onConfirmDelete: function() {
    const { reviewNodes, deletingNodeIndex } = this.data;
    
    // 删除节点
    reviewNodes.splice(deletingNodeIndex, 1);
    // 更新节点索引
    reviewNodes.forEach((node, idx) => {
      node.index = idx;
    });
    
    this.setData({
      showDeleteModal: false,
      reviewNodes: reviewNodes,
      deletingNodeIndex: -1
    });
    
    // 更新汇总信息
    this.updateSummary();
    
    wx.showToast({
      title: '已删除节点',
      icon: 'success',
      duration: 1500
    });
  },

  /**
   * 取消删除节点
   */
  onCancelDelete: function() {
    this.setData({
      showDeleteModal: false,
      deletingNodeIndex: -1
    });
  },

  /**
   * 弹窗输入事件
   */
  onModalInput: function(e) {
    let value = e.detail.value;
    
    // 只允许数字输入
    value = value.replace(/[^0-9]/g, '');
    
    // 直接保存为字符串，方便输入和编辑
    this.setData({
      editingNodeInterval: value
    });
  },

  /**
   * 确认修改节点
   */
  onConfirmModify: function() {
    const { reviewNodes, editingNodeIndex, editingNodeInterval } = this.data;
    
    // 转换为数字
    const intervalValue = parseInt(editingNodeInterval);
    
    // 检查输入是否有效
    if (!editingNodeInterval || editingNodeInterval === '' || isNaN(intervalValue) || intervalValue < 1) {
      wx.showToast({
        title: '间隔天数必须≥1',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    
    // 更新节点间隔
    reviewNodes[editingNodeIndex].interval = intervalValue;
    
    this.setData({
      showModifyModal: false,
      reviewNodes: reviewNodes,
      editingNodeIndex: -1,
      editingNodeInterval: ''
    });
    
    // 更新汇总信息
    this.updateSummary();
    
    wx.showToast({
      title: '修改成功',
      icon: 'success',
      duration: 1500
    });
  },

  /**
   * 关闭弹窗（同时关闭修改和删除弹窗）
   */
  onCloseModal: function() {
    this.setData({
      showModifyModal: false,
      showDeleteModal: false,
      editingNodeIndex: -1,
      deletingNodeIndex: -1,
      editingNodeInterval: ''
    });
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation: function() {
    // 阻止事件冒泡，防止点击弹窗内容时关闭弹窗
  },

  /**
   * 关闭删除曲线弹窗
   */
  onCloseDeleteCurveModal: function() {
    this.setData({
      showDeleteCurveModal: false
    });
  },

  /**
   * 确认删除曲线
   */
  onConfirmDeleteCurve: function() {
    console.log('用户确认删除曲线');
    
    // 检查是否是编辑模式
    if (!this.data.isEditMode) {
      console.log('不是编辑模式，无法删除');
      wx.showToast({
        title: '新增模式无法删除',
        icon: 'none',
        duration: 2000
      });
      // 关闭弹窗
      this.setData({
        showDeleteCurveModal: false
      });
      return;
    }
    
    // 检查曲线ID是否存在
    if (!this.data.curveId) {
      console.error('曲线ID不存在，无法删除');
      wx.showToast({
        title: '删除失败：缺少曲线ID',
        icon: 'none',
        duration: 2000
      });
      // 关闭弹窗
      this.setData({
        showDeleteCurveModal: false
      });
      return;
    }
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      console.log('用户未登录，无法删除曲线');
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      // 关闭弹窗
      this.setData({
        showDeleteCurveModal: false
      });
      return;
    }
    
    // 显示加载提示
    wx.showLoading({
      title: '删除中...',
      mask: true
    });
    
    // 关闭弹窗
    this.setData({
      showDeleteCurveModal: false
    });
    
    // 向后端发送删除请求
    wx.request({
      url: api.BASE_URL + '/curves/deleteCurves?id=' + this.data.curveId,  // 将ID作为URL参数传递
      method: 'DELETE',
      data: {},  // DELETE请求body为空
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        console.log('删除曲线响应:', res);
        console.log('statusCode:', res.statusCode);
        console.log('data:', res.data);
        wx.hideLoading();
        
        // 只要HTTP状态码是200就认为删除成功
        if (res.statusCode === 200) {
          console.log('删除成功，准备返回上一页');
          // 删除成功，提示用户
          wx.showToast({
            title: '删除成功',
            icon: 'success',
            duration: 1500
          });
          
          // 立即返回上一页（列表页面的 onShow 会自动刷新数据）
          setTimeout(() => {
            wx.navigateBack({
              success: () => {
                console.log('成功返回上一页');
              },
              fail: (err) => {
                console.error('返回失败:', err);
              }
            });
          }, 1500);
        } else {
          console.error('删除失败，状态码:', res.statusCode);
          // 删除失败，显示错误提示
          wx.showToast({
            title: res.data.msg || '删除失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('删除曲线请求失败:', err);
        wx.hideLoading();
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 关闭保存曲线弹窗
   */
  onCloseSaveCurveModal: function() {
    this.setData({
      showSaveCurveModal: false
    });
  },

  /**
   * 确认保存曲线 - 关闭弹窗并返回上一页，刷新列表数据
   */
  onConfirmSaveCurve: function() {
    console.log('用户确认保存');
    
    // 关闭弹窗
    this.setData({
      showSaveCurveModal: false
    });
    
    // 直接返回上一页（列表页面的 onShow 会自动刷新数据）
    setTimeout(() => {
      wx.navigateBack();
    }, 100);
  }
});

