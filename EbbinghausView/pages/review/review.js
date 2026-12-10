// 复习页面逻辑文件
// 页面数据和方法定义
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
// 工具函数: 拆解content为图片和文字数组
const md = require('../../utils/markdown.js');

/**
 * 缓存策略工具
 */
const cacheStrategy = {
  // 获取当前复习周期的结束时间（次日凌晨2点）
  getCurrentCycleEndTime() {
    const now = new Date();
    const cycleEnd = new Date();
    
    // 如果现在已经过了凌晨2点，结束时间是明天凌晨2点
    if (now.getHours() >= 2) {
      cycleEnd.setDate(now.getDate() + 1);
    }
    
    cycleEnd.setHours(2, 0, 0, 0); // 设置为凌晨2点
    return cycleEnd.getTime();
  },
  
  // 检查缓存是否有效
  isCacheValid(cachedQueue) {
    if (!cachedQueue || !cachedQueue.timestamp) return false;
    
    // 检查是否复习完成
    if (cachedQueue.completedCount >= cachedQueue.originalReviewCount) {
      return false; // 复习完成，缓存失效
    }
    
    // 检查是否过了凌晨2点
    const cycleEndTime = this.getCurrentCycleEndTime();
    if (Date.now() >= cycleEndTime) {
      return false; // 过了周期，缓存失效
    }
    
    // 检查缓存是否是当前周期的
    const lastCycleEnd = cycleEndTime - 24 * 60 * 60 * 1000; // 前一天凌晨2点
    if (cachedQueue.timestamp < lastCycleEnd) {
      return false; // 缓存是上个周期的
    }
    
    return true;
  }
};

/**
 * 安全净化并构建 HTML
 * 保留后端生成的安全标签（span/u），转义用户输入的非法 < >
 */
function sanitizeAndBuildHtml(text) {
  if (!text || typeof text !== 'string') return '';

  // 1. 先移除危险标签和属性
  let result = text
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(link|meta)[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');

  // 2. 修正后端颜色格式（color:FF0000 → color:#FF0000）
  result = result.replace(/color\s*:\s*([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, 
    function(match, hex) { return 'color:#' + hex.toUpperCase(); });

  // 3. 占位保护已知安全标签，避免被转义
  const placeholders = [];
  let placeholderIndex = 0;

  // 保护 <span style='...'> 开标签（只允许 style 属性）
  result = result.replace(/<span\s+style\s*=\s*(['"])((?:(?:color|font-size)\s*:\s*[^;'"]+;?\s*)+)\1\s*>/gi, 
    function(match, quote, styleContent) {
      const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
      // 净化 style 内容，只保留 color 和 font-size
      const safeStyle = sanitizeStyleAttr(styleContent);
      placeholders.push(safeStyle ? '<span style="' + safeStyle + '">' : '<span>');
      return token;
    });

  // 保护 </span> 闭标签
  result = result.replace(/<\/span>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('</span>');
    return token;
  });

  // 保护 <u> 和 </u> 标签
  result = result.replace(/<u>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('<u>');
    return token;
  });
  result = result.replace(/<\/u>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('</u>');
    return token;
  });

  // 保护 <strong>、</strong>、<em>、</em>（Markdown 转换后可能产生）
  result = result.replace(/<(strong|em|b|i)>/gi, function(match, tag) {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('<' + tag.toLowerCase() + '>');
    return token;
  });
  result = result.replace(/<\/(strong|em|b|i)>/gi, function(match, tag) {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('</' + tag.toLowerCase() + '>');
    return token;
  });

  // 保护 <br> 和 <br/>
  result = result.replace(/<br\s*\/?>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('<br/>');
    return token;
  });

  // 保护 <p> 和 </p>（微信编辑器组件自动生成的段落标签）
  result = result.replace(/<p>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('<p>');
    return token;
  });
  result = result.replace(/<\/p>/gi, function() {
    const token = '[[__SAFE_TAG_' + (placeholderIndex++) + '__]]';
    placeholders.push('</p>');
    return token;
  });

  // 4. 转义剩余的 < 和 >（用户输入的非法标签）
  result = result.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // 5. 恢复安全标签
  result = result.replace(/\[\[__SAFE_TAG_(\d+)__]]/g, function(match, idx) {
    return placeholders[parseInt(idx, 10)] || '';
  });

  // 6. 处理 Markdown 格式（粗体、斜体）
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

  // 7. 换行处理
  result = result.replace(/\n/g, '<br/>');

  return result;
}

/**
 * 净化 style 属性值，只保留 color 和 font-size
 */
function sanitizeStyleAttr(styleText) {
  if (!styleText) return '';
  const pairs = styleText.split(';').map(function(s) { return s.trim(); }).filter(Boolean);
  const safeStyles = [];
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const colonIdx = pair.indexOf(':');
    if (colonIdx < 0) continue;
    const key = pair.substring(0, colonIdx).trim().toLowerCase();
    let val = pair.substring(colonIdx + 1).trim();
    if (key === 'color') {
      // 修正颜色格式
      if (/^[0-9a-fA-F]{6}$/.test(val)) {
        val = '#' + val.toUpperCase();
      }
      if (/^#[0-9a-fA-F]{3,8}$/.test(val) || /^rgb/i.test(val)) {
        safeStyles.push('color:' + val);
      }
    } else if (key === 'font-size') {
      const m = val.match(/^(\d+(?:\.\d+)?)(px|pt)?$/i);
      if (m) {
        safeStyles.push('font-size:' + m[1] + (m[2] || 'pt'));
      }
    }
  }
  return safeStyles.join(';');
}

function parseContent(content) {
  if (!content) return [];
  const parts = content.split('/!&').filter(function(p) { return p && p.trim(); });
  return parts.map(function(p) {
    if (/^(https?:\/\/|wxfile:|http:|https:|\/tmp\/)/.test(p)) {
      return {type: 'img', value: p};
    } else {
      // 使用安全净化处理，保留已知安全标签，转义其他 < >
      return {type: 'text', value: p, html: sanitizeAndBuildHtml(p)};
    }
  });
}

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 状态栏高度
    statusBarHeight: 0,
    // 导航栏高度
    navBarHeight: 0,
    // 总导航高度（状态栏+导航栏）
    totalNavHeight: 0,
    // 胶囊按钮信息
    menuButtonInfo: null,
    // 遮布显示状态：初始true，未点开
    maskTipShow: true, // 提示词的遮布
    maskContentShowArr: [], // 每个模块独立遮罩状态
    // 新增后端数据映射
    reviewHint: '', // 提示词
    reviewContent: '', // 记忆内容
    reviewTitle: '', // 标题
    reviewCurrentStage: null,
    reviewTotalStages: null,
    reviewNums: null,
    reviewContentArr: [], // 新增数组
    reviewImageUrls: [], // 新增图片URL数组
    reviewList: [], // 全部复习内容卡片
    curIndex: 0, // 当前显示卡片下标
    memoryItemId: null, // 当前记忆项ID
    // 自定义提示弹窗
    toastShow: false,
    toastMessage: '',
    // 自定义确认弹窗
    modalShow: false,
    // 记录每个卡片点击过的按钮：key为memoryItemId，value为'remember'或'unremember'
    cardButtonClicked: {},
    // 计时器相关
    timerId: null, // 计时器ID
    totalSeconds: 0, // 总秒数（今日累计）
    timerText: '00:00:00', // 计时器显示文本
    timerStartTime: null, // 本次开始计时的时间戳
    timerVisible: true, // 计时器显示/隐藏状态，默认显示
    timerPosX: 250, // 可拖动计时器X坐标(px)
    timerPosY: 220, // 可拖动计时器Y坐标(px)，默认在功能栏下方
    isDraggingTimer: false,
    // 标题字体大小（动态计算）
    titleFontSize: 40, // 默认字体大小（rpx）
    // 签到覆盖层相关
    showCheckinOverlay: false, // 是否显示签到覆盖层
    // AI 助手弹出框相关
    showAIPopup: false, // 是否显示 AI 助手弹出框
    // 空页面相关
    showEmptyPage: false, // 是否显示空页面（当没有记忆内容时）
    // 签到页面相关数据
    checkinCurrentYear: '',
    checkinCurrentMonth: '',
    checkinCurrentDay: '',
    checkinWeekdayText: '',
    checkinIsCheckedIn: false,
    checkinCalendarYear: 0,
    checkinCalendarMonth: 0,
    checkinCalendarDays: [],
    checkinCheckedInDays: [],
    checkinConsecutiveDays: 0,
    // 签到中标志，防止重复点击
    isCheckingIn: false,
    // 操作菜单
    showOperateMenu: false,
    // 复习模式
    reviewMode: 'loop', // 默认为loop模式
    // 进度跟踪
    originalReviewCount: 0, // 最初的复习总数
    completedCount: 0, // 已完成的数量
    // 游客体验模式
    isGuestMode: false,
    darkModalVisible: false,
    deleteContentModalVisible: false,
    // 全屏专注模式（隐藏底部 TabBar）
    isFullScreen: false,
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 页面加载时获取系统信息，设置导航栏高度
    this.getSystemInfo();
    // 初始化可拖动计时器默认位置
    this.initTimerPosition();
    // 检查并初始化计时器数据
    this.checkAndResetTimer();
    // 设置复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    this.setData({
      reviewMode: reviewMode
    });
  },

  initTimerPosition: function() {
    try {
      const sys = wx.getSystemInfoSync();
      const winW = sys.windowWidth || 375;
      const winH = sys.windowHeight || 667;
      this._winWidth = winW;
      this._winHeight = winH;

      const navH = this.data.navBarHeight || 88;
      // 默认靠右下一点，完全避开顶部状态栏、游客提示栏和进度功能栏
      const defaultX = Math.max(12, winW - 118);
      const defaultY = Math.min(winH - 180, navH + 145);

      const saved = wx.getStorageSync('reviewTimerPos');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        const clampedX = Math.max(8, Math.min(winW - 96, saved.x));
        const clampedY = Math.max(navH + 8, Math.min(winH - 140, saved.y));
        this.setData({ timerPosX: clampedX, timerPosY: clampedY });
      } else {
        this.setData({ timerPosX: defaultX, timerPosY: defaultY });
      }
    } catch (e) {
      // 保持默认位置
    }
  },

  onTimerTouchStart: function(e) {
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    this._timerTouchStartX = touch.clientX;
    this._timerTouchStartY = touch.clientY;
    this._timerOriginX = this.data.timerPosX;
    this._timerOriginY = this.data.timerPosY;
    this._timerMoved = false;
  },

  onTimerTouchMove: function(e) {
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - (this._timerTouchStartX || 0);
    const dy = touch.clientY - (this._timerTouchStartY || 0);
    if (!this._timerMoved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      this._timerMoved = true;
      this.setData({ isDraggingTimer: true });
    }
    if (!this._timerMoved) return;

    const winW = this._winWidth || 375;
    const winH = this._winHeight || 667;
    const navH = this.data.navBarHeight || 88;
    const nextX = Math.max(8, Math.min(winW - 96, this._timerOriginX + dx));
    const nextY = Math.max(navH + 8, Math.min(winH - 140, this._timerOriginY + dy));
    this.setData({
      timerPosX: Math.round(nextX),
      timerPosY: Math.round(nextY)
    });
  },

  onTimerTouchEnd: function() {
    if (this._timerMoved) {
      this.setData({ isDraggingTimer: false });
      try {
        wx.setStorageSync('reviewTimerPos', {
          x: this.data.timerPosX,
          y: this.data.timerPosY
        });
      } catch (e) {}
    } else {
      // 未拖动，视为点击：切换计时器显示/隐藏
      if (typeof this.toggleTimer === 'function') {
        this.toggleTimer();
      }
    }
    this._timerMoved = false;
  },
  
  getSystemInfo: function() {
    // 使用工具函数设置页面导航栏数据（关闭日志以提升性能）
    navBarUtils.setPageNavBarData(this, { log: false });
  },
  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {
    // 页面渲染完成逻辑将在这里添加
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {
    // 检查登录状态：未登录时进入游客示例体验模式，不强制跳转登录页
    const storedUser = wx.getStorageSync('userInfo');
    const app = getApp();
    const token = (storedUser && storedUser.token) || (app && app.globalData && app.globalData.token);
    if (!token) {
      this.enterGuestDemoMode();
      this.startTimer();
      return;
    }

    if (this.data.isGuestMode) {
      this.setData({ isGuestMode: false });
    }

    // 处理跨日边界
    if (this.handleDayBoundary()) {
      // 已处理边界，重新获取数据
      this.getReviewPlan();
      this.startTimer();
      return;
    }
    
    // 检查是否有编辑后的内容需要更新
    const editingMemoryItemId = wx.getStorageSync('editingMemoryItemId');
    if (editingMemoryItemId) {
      // 清除编辑标志
      wx.removeStorageSync('editingMemoryItemId');
      // 更新队列中对应的内容
      this.updateItemInQueue(editingMemoryItemId);
    }
    
    // 检查缓存
    const cachedQueue = wx.getStorageSync('reviewQueue');
    
    if (cachedQueue && cacheStrategy.isCacheValid(cachedQueue)) {
      console.log('使用缓存数据');
      // 缓存有效，使用缓存
      this.loadFromCache(cachedQueue);
      
      // 后台同步（不影响当前显示）
      this.backgroundSync(cachedQueue);
    } else {
      console.log('缓存无效，重新获取数据');
      // 缓存无效，重新获取
      wx.removeStorageSync('reviewQueue'); // 清理过期缓存
      this.getReviewPlan();
    }
    
    this.startTimer(); // 开始计时
  },

  /**
   * 切换全屏模式（隐藏/显示底部 TabBar 三个标签）
   */
  toggleFullScreenMode: function() {
    const next = !this.data.isFullScreen;
    this.setData({ isFullScreen: next });
    if (next) {
      wx.hideTabBar({
        animation: true,
        fail: () => {}
      });
    } else {
      wx.showTabBar({
        animation: true,
        fail: () => {}
      });
    }
  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {
    this.stopTimer(); // 停止计时
    this.hideOperateMenu();
    if (this.data.isFullScreen) {
      this.setData({ isFullScreen: false });
      wx.showTabBar({ animation: false, fail: () => {} });
    }
  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {
    // 页面卸载时停止计时并保存
    this.stopTimer();
    if (this.data.isFullScreen) {
      wx.showTabBar({ animation: false, fail: () => {} });
    }
  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {
    // 下拉刷新逻辑将在这里添加
  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {
    // 上拉加载更多逻辑将在这里添加
  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {
    // 分享逻辑将在这里添加
  },
  // 点击遮布显示提示词
  onShowTip: function () {
    this.setData({ maskTipShow: false })
  },
  // 每段内容点击显示: index为分段索引
  onShowContent: function(e) {
    const idx = e.currentTarget.dataset.idx;
    const arr = (this.data.maskContentShowArr || []).slice();
    arr[idx] = false;
    this.setData({ maskContentShowArr: arr });
  },
  // 长按后恢复提示词遮布
  onResetTipMask: function () {
    this.setData({ maskTipShow: true })
  },
  // 每段内容长按恢复遮罩: index为分段索引
  onResetContentMask: function(e) {
    const idx = e.currentTarget.dataset.idx;
    const arr = (this.data.maskContentShowArr || []).slice();
    arr[idx] = true;
    this.setData({ maskContentShowArr: arr });
  },
  // 游客模式：构建本地示例卡片，支持完整复习体验
  getGuestDemoCards: function() {
    return [
      {
        memoryItemId: 'demo-1',
        title: '艾宾浩斯遗忘曲线',
        hint: '遗忘规律与科学复习时间节点',
        content: '德国心理学家艾宾浩斯发现，遗忘在学习之后立即开始，且呈先快后慢的趋势。\n\n在第 1、2、4、7、15 天等关键节点进行间隔重复复习，能够以更少的时间显著提升长期记忆留存率。',
        currentStage: 1,
        totalStages: 7,
        reviewNums: 1
      },
      {
        memoryItemId: 'demo-2',
        title: '主动回忆法（Active Recall）',
        hint: '先独立回想，再点击遮罩核对答案',
        content: '相比被动重复阅读，先借助提示词主动从大脑中提取答案，再点击遮罩核对内容，能更有效地强化记忆神经连接。\n\n点击下方「记得」将进入下一卡片，「模糊/不记得」会安排稍后再次复习。',
        currentStage: 2,
        totalStages: 7,
        reviewNums: 2
      },
      {
        memoryItemId: 'demo-3',
        title: '自定义分类与复习曲线',
        hint: '按学科建立专属复习计划',
        content: '在「计划」页可按英语单词、专业课、考证笔记等建立分类并添加记忆卡片；在「我的 → 复习频率管理」中还可自由定制属于自己的艾宾浩斯复习间隔曲线。',
        currentStage: 3,
        totalStages: 7,
        reviewNums: 3
      }
    ];
  },

  enterGuestDemoMode: function() {
    const demoList = this.getGuestDemoCards();
    this.renderGuestCard(demoList, 0, 0, demoList.length);
  },

  renderGuestCard: function(list, idx, completedCount, originalCount) {
    const safeList = Array.isArray(list) && list.length > 0 ? list : this.getGuestDemoCards();
    const safeIdx = idx >= 0 && idx < safeList.length ? idx : 0;
    const review = safeList[safeIdx];
    const arr = parseContent(review.content || '');
    const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
    const titleFontSize = this.calculateTitleFontSize(review.title);
    this.setData({
      isGuestMode: true,
      reviewList: safeList,
      curIndex: safeIdx,
      reviewHint: review.hint,
      reviewContent: review.content,
      reviewTitle: review.title,
      reviewCurrentStage: review.currentStage,
      reviewTotalStages: review.totalStages,
      reviewNums: review.reviewNums,
      memoryItemId: review.memoryItemId,
      reviewContentArr: arr,
      reviewImageUrls: imgUrls,
      originalReviewCount: originalCount || safeList.length,
      completedCount: completedCount || 0,
      maskTipShow: true,
      maskContentShowArr: Array(arr.length).fill(true),
      showEmptyPage: false,
      showCheckinOverlay: false,
      titleFontSize: titleFontSize,
      showOperateMenu: false
    });
  },

  goToLogin: function() {
    wx.navigateTo({
      url: '/pages/login/login'
    });
  },

  promptLoginForManage: function() {
    this.setData({ darkModalVisible: true });
  },

  onDarkModalCancel: function() {
    this.setData({ darkModalVisible: false });
  },

  onDarkModalConfirm: function() {
    this.setData({ darkModalVisible: false });
    this.goToLogin();
  },

  // 页面加载复习计划，存reviewList
  getReviewPlan: function() {
    const app = getApp();
    const that = this;
    const storedUser = wx.getStorageSync('userInfo');
    const token = (storedUser && storedUser.token) || (app && app.globalData && app.globalData.token);
    if (!token) {
      this.enterGuestDemoMode();
      return;
    }
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/reviewPlan',
      method: 'GET',
      header: {
        'satoken': app.globalData.token
      },
      // 使用 text 类型获取原始响应，然后手动解析 JSON，避免大整数精度丢失
      responseType: 'text',
      success(res) {
        let responseData;
        let rawJsonText = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
        
        try {
          // 如果后端返回的 memoryItemId 是数字类型，需要转换为字符串以保持精度
          // 使用正则表达式从原始 JSON 字符串中提取 memoryItemId 的精确值
          const memoryItemIdPattern = /"memoryItemId"\s*:\s*"?(\d+)"?/g;
          const replacements = [];
          let match;
          
          // 重置正则表达式的 lastIndex，确保从头开始匹配
          memoryItemIdPattern.lastIndex = 0;
          
          // 提取所有 memoryItemId 的精确值（如果是数字类型，转换为字符串）
          while ((match = memoryItemIdPattern.exec(rawJsonText)) !== null) {
            const exactValue = match[1]; // 获取数字字符串部分
            const fullMatch = match[0]; // 完整的匹配文本
            
            // 如果匹配到的是数字格式（不带引号），需要转换为字符串格式
            if (!fullMatch.includes('"', fullMatch.indexOf(':') + 1)) {
              replacements.push({
                original: fullMatch,
                replacement: `"memoryItemId":"${exactValue}"`
              });
            }
          }
          
          // 将数字类型的 memoryItemId 替换为字符串类型，保持精度（从后向前替换，避免位置偏移）
          if (replacements.length > 0) {
            for (let i = replacements.length - 1; i >= 0; i--) {
              const { original, replacement } = replacements[i];
              rawJsonText = rawJsonText.replace(original, replacement);
            }
          }
          
          // 解析修改后的 JSON
          responseData = JSON.parse(rawJsonText);
        } catch (e) {
          console.error('JSON 解析失败:', e);
          // 如果解析失败，回退到原始方式
          try {
            responseData = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
          } catch (e2) {
            console.error('原始解析也失败:', e2);
            responseData = res.data;
          }
        }
        
        if (responseData && responseData.code === 1 && responseData.data && responseData.data.length > 0) {
          // 有复习内容，显示复习页面，隐藏签到覆盖层
          const list = responseData.data;
          // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
          const processedList = list.map(function(item) {
            if (item.memoryItemId !== null && item.memoryItemId !== undefined) {
              // 强制转换为字符串，确保类型一致
              item.memoryItemId = String(item.memoryItemId);
            }
            return item;
          });
          const idx = 0;
          const review = processedList[idx];
          const arr = parseContent(review.content || '');
          const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
          // 确保 memoryItemId 是字符串格式
          const currentMemoryItemId = review.memoryItemId ? String(review.memoryItemId) : null;
          // 根据标题长度计算字体大小
          const titleFontSize = that.calculateTitleFontSize(review.title);

          // 检查是否有缓存的进度数据，如果有则保留，否则初始化为0
          const cachedQueue = wx.getStorageSync('reviewQueue');
          let completedCount = 0;
          if (cachedQueue && cachedQueue.completedCount !== undefined) {
            // 如果缓存中的originalReviewCount与当前列表长度相同，说明是同一批数据，保留进度
            if (cachedQueue.originalReviewCount === processedList.length) {
              completedCount = cachedQueue.completedCount;
            }
          }

          that.setData({
            reviewList: processedList,
            curIndex: idx,
            reviewHint: review.hint,
            reviewContent: review.content,
            reviewTitle: review.title,
            reviewCurrentStage: review.currentStage,
            reviewTotalStages: review.totalStages,
            reviewNums: review.reviewNums,
            memoryItemId: currentMemoryItemId, // 确保是字符串格式
            reviewContentArr: arr,
            reviewImageUrls: imgUrls,
            // 初始化进度跟踪，保留缓存中的完成数量
            originalReviewCount: processedList.length,
            completedCount: completedCount,
            maskTipShow: true,
            maskContentShowArr: Array(arr.length).fill(true),
            showEmptyPage: false, // 有数据时隐藏空页面
            showCheckinOverlay: false, // 有复习内容时隐藏签到覆盖层
            titleFontSize: titleFontSize, // 动态字体大小
            showOperateMenu: false,
          });
          
          // 保存初始状态到缓存
          that.updateCache();
        } else {
          // 如果返回空数组，检查用户是否有记忆内容
          // 如果有记忆内容，则跳转到签到页面
          that.checkUserHasMemoryAndRedirect();
          
          that.setData({
            reviewList: [],
            curIndex: 0,
            reviewHint: '暂无提示',
            reviewContent: '暂无内容',
            reviewTitle: '暂无标题',
            memoryItemId: null,
            reviewContentArr: [],
            reviewImageUrls: [],
            maskTipShow: true,
            maskContentShowArr: [],
            showOperateMenu: false,
          });
        }
      },
      fail(e) {
        that.setData({
          reviewList: [],
          curIndex: 0,
          reviewHint: '请求失败',
          reviewContent: '网络错误',
          reviewTitle: '错误',
          memoryItemId: null,
          reviewContentArr: [],
          reviewImageUrls: [],
          maskTipShow: true,
          maskContentShowArr: [],
          showOperateMenu: false,
        });
      }
    });
  },
  // 记得按钮点击事件
  onRemember: function() {
    if (this.data.isGuestMode) {
      const list = (this.data.reviewList || []).slice();
      const curIndex = this.data.curIndex || 0;
      const nextCompleted = (this.data.completedCount || 0) + 1;
      const originalCount = this.data.originalReviewCount || list.length;
      list.splice(curIndex, 1);
      if (list.length === 0) {
        wx.showToast({
          title: '示例已完成，已重新开始',
          icon: 'none',
          duration: 1800
        });
        setTimeout(() => {
          this.enterGuestDemoMode();
        }, 600);
      } else {
        wx.showToast({
          title: '已记住',
          icon: 'success',
          duration: 800
        });
        this.renderGuestCard(list, 0, nextCompleted, originalCount);
      }
      return;
    }

    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined' || memoryItemId === '') {
      wx.showToast({title: '当前记忆内容异常', icon: 'none'});
      return;
    }
    
    // 获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    if (reviewMode === 'single') {
      this.handleSingleModeRemember(memoryItemId);
    } else if (reviewMode === 'loop') {
      this.handleLoopModeRemember(memoryItemId);
    }
  },
  // 模糊/不记得按钮点击事件
  onUnRemember: function() {
    if (this.data.isGuestMode) {
      const list = (this.data.reviewList || []).slice();
      const curIndex = this.data.curIndex || 0;
      if (list.length > 1) {
        const current = list.splice(curIndex, 1)[0];
        list.push(current);
      }
      wx.showToast({
        title: '已安排稍后重背',
        icon: 'none',
        duration: 1000
      });
      this.renderGuestCard(list, 0, this.data.completedCount || 0, this.data.originalReviewCount || list.length);
      return;
    }

    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined' || memoryItemId === '') {
      wx.showToast({title: '当前记忆内容异常', icon: 'none'});
      return;
    }
    
    // 获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    if (reviewMode === 'single') {
      this.handleSingleModeUnRemember(memoryItemId);
    } else if (reviewMode === 'loop') {
      this.handleLoopModeUnRemember(memoryItemId);
    }
  },

  // Single模式记得按钮处理（保持现有逻辑）
  handleSingleModeRemember: function(memoryItemId) {
    const app = getApp();
    
    // 检查该卡片是否已经点击过"记得"按钮
    const cardButtonClicked = this.data.cardButtonClicked || {};
    if (cardButtonClicked[memoryItemId] === 'remember') {
      // 已经点击过"记得"按钮，直接切换到下一个，不发送请求
      setTimeout(() => {
        this.nextReview();
      }, 1500);
      return;
    }
    
    // 从本地存储获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    const that = this;
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/remember',
      method: 'POST',
      header: {
        'satoken': app.globalData.token,
        'Content-Type': 'application/json'
      },
      data: {
        memoryItemId: memoryItemId,
        reviewMode: reviewMode
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          // 记录该卡片已点击"记得"按钮
          const clickedRecord = that.data.cardButtonClicked || {};
          clickedRecord[memoryItemId] = 'remember';
          that.setData({
            cardButtonClicked: clickedRecord
          });
          // 显示自定义可爱提示
          that.showCustomToast('棒棒嘟✨大脑成功存档！');
          // 切换到下一个复习内容
          setTimeout(() => {
            that.nextReview();
          }, 1500); // 延迟一下，让用户看到成功提示
        } else {
          const msg = (res.data && res.data.msg) ? res.data.msg : '操作失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail(e) {
        console.error('记得请求失败:', e);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  // Single模式不记得按钮处理（保持现有逻辑）
  handleSingleModeUnRemember: function(memoryItemId) {
    const app = getApp();
    
    // 检查该卡片是否已经点击过"不记得"按钮
    const cardButtonClicked = this.data.cardButtonClicked || {};
    if (cardButtonClicked[memoryItemId] === 'unremember') {
      // 已经点击过"不记得"按钮，直接切换到下一个，不发送请求
      wx.showToast({title: '已操作过，切换到下一个', icon: 'none', duration: 1500});
      setTimeout(() => {
        this.nextReview();
      }, 1500);
      return;
    }
    
    // 从本地存储获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    const that = this;
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/UnRemember',
      method: 'POST',
      header: {
        'satoken': app.globalData.token,
        'Content-Type': 'application/json'
      },
      data: {
        memoryItemId: memoryItemId,
        reviewMode: reviewMode
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          // 记录该卡片已点击"不记得"按钮
          const clickedRecord = that.data.cardButtonClicked || {};
          clickedRecord[memoryItemId] = 'unremember';
          that.setData({
            cardButtonClicked: clickedRecord
          });
          // 显示自定义可爱提示
          that.showCustomToast('嘻嘻~明天也可以见到你!💞');
          // 切换到下一个复习内容
          setTimeout(() => {
            that.nextReview();
          }, 1500); // 延迟一下，让用户看到成功提示
        } else {
          const msg = (res.data && res.data.msg) ? res.data.msg : '操作失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail(e) {
        console.error('不记得请求失败:', e);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  // Loop模式记得按钮处理（新逻辑）
  handleLoopModeRemember: function(memoryItemId) {
    const app = getApp();
    
    // 从本地存储获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    const that = this;
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/remember',
      method: 'POST',
      header: {
        'satoken': app.globalData.token,
        'Content-Type': 'application/json'
      },
      data: {
        memoryItemId: memoryItemId,
        reviewMode: reviewMode
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          const isOver = res.data.data; // Boolean值：true=完毕, false=继续
          
          if (isOver) {
            // 复习完毕，从队列中移除
            that.removeCurrentFromQueue();
          } else {
            // 未完毕，向后移动6个位置
            that.moveCurrentInQueue(6);
          }
          
          // 立即显示下一个内容（无提示信息）
          that.showCurrentReviewContent();
        } else {
          const msg = (res.data && res.data.msg) ? res.data.msg : '操作失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail(e) {
        console.error('记得请求失败:', e);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  // Loop模式不记得按钮处理（新逻辑）
  handleLoopModeUnRemember: function(memoryItemId) {
    const app = getApp();
    
    // 从本地存储获取复习模式
    const reviewMode = wx.getStorageSync('reviewMode') || 'loop';
    
    const that = this;
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/UnRemember',
      method: 'POST',
      header: {
        'satoken': app.globalData.token,
        'Content-Type': 'application/json'
      },
      data: {
        memoryItemId: memoryItemId,
        reviewMode: reviewMode
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          const isOver = res.data.data; // Boolean值：true=完毕, false=继续
          
          if (isOver) {
            // 复习完毕，从队列中移除
            that.removeCurrentFromQueue();
          } else {
            // 未完毕，向后移动3个位置
            that.moveCurrentInQueue(3);
          }
          
          // 立即显示下一个内容（无提示信息）
          that.showCurrentReviewContent();
        } else {
          const msg = (res.data && res.data.msg) ? res.data.msg : '操作失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail(e) {
        console.error('不记得请求失败:', e);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  // 从队列中移除当前内容
  removeCurrentFromQueue: function() {
    const newReviewList = [...this.data.reviewList];
    newReviewList.splice(this.data.curIndex, 1);
    
    // 如果删除的是最后一个，需要调整索引
    let newCurIndex = this.data.curIndex;
    if (newCurIndex >= newReviewList.length && newReviewList.length > 0) {
      newCurIndex = newReviewList.length - 1;
    }
    
    // 增加已完成数量
    const newCompletedCount = this.data.completedCount + 1;
    
    this.setData({
      reviewList: newReviewList,
      curIndex: newCurIndex,
      completedCount: newCompletedCount
    });
    
    // 检查是否还有内容
    if (newReviewList.length === 0) {
      // 没有内容了，初始化并显示签到页面（会自动请求 allSign 和 todayIsSign）
      this.initCheckinOverlay();
    } else {
      // 还有内容，显示当前位置的内容
      this.showCurrentReviewContent();
    }
    
    // 更新缓存
    this.updateCache();
  },

  // 在队列中移动当前内容
  moveCurrentInQueue: function(moveSteps) {
    const currentItem = this.data.reviewList[this.data.curIndex];
    const newReviewList = [...this.data.reviewList];
    
    // 从当前位置移除
    newReviewList.splice(this.data.curIndex, 1);
    
    // 计算新位置（当前位置 + 移动步数，不足则放最后）
    const targetPosition = this.data.curIndex + moveSteps;
    const newPosition = Math.min(targetPosition, newReviewList.length);
    
    // 插入到新位置
    newReviewList.splice(newPosition, 0, currentItem);
    
    this.setData({
      reviewList: newReviewList
      // curIndex保持不变，显示原位置的下一个内容
    });
    
    // 显示当前位置的内容
    this.showCurrentReviewContent();
    
    // 更新缓存
    this.updateCache();
  },

  // ==================== 缓存管理方法 ====================
  
  // 更新队列中单个内容的数据（编辑后使用）
  updateItemInQueue: function(memoryItemId) {
    const that = this;
    const app = getApp();
    
    // 从后端获取该内容的最新数据
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/reviewPlan',
      method: 'GET',
      header: {
        'satoken': app.globalData.token
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          const latestData = res.data.data || [];
          
          // 在最新数据中查找对应的内容
          const updatedItem = latestData.find(item => 
            String(item.memoryItemId) === String(memoryItemId)
          );
          
          // 在队列中找到对应的项
          const currentList = [...that.data.reviewList];
          const itemIndex = currentList.findIndex(item => 
            String(item.memoryItemId) === String(memoryItemId)
          );
          
          if (itemIndex === -1) {
            // 队列中找不到该项，可能已被删除，不需要更新
            return;
          }
          
          if (updatedItem) {
            // 更新队列中的项
            currentList[itemIndex] = {
              ...currentList[itemIndex],
              ...updatedItem,
              // 确保 memoryItemId 是字符串格式
              memoryItemId: String(updatedItem.memoryItemId)
            };
            
            that.setData({
              reviewList: currentList
            });
            
            // 如果当前显示的就是这个内容，也要更新显示
            if (String(that.data.memoryItemId) === String(memoryItemId)) {
              const arr = parseContent(updatedItem.content || '');
              const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
              const titleFontSize = that.calculateTitleFontSize(updatedItem.title);
              
              that.setData({
                reviewHint: updatedItem.hint,
                reviewContent: updatedItem.content,
                reviewTitle: updatedItem.title,
                reviewCurrentStage: updatedItem.currentStage,
                reviewTotalStages: updatedItem.totalStages,
                reviewNums: updatedItem.reviewNums,
                reviewContentArr: arr,
                reviewImageUrls: imgUrls,
                titleFontSize: titleFontSize,
                // 重置遮布状态
                maskTipShow: true,
                maskContentShowArr: Array(arr.length).fill(true)
              });
            }
            
            // 更新缓存
            that.updateCache();
          } else {
            // 如果不在最新数据中，说明可能已被删除或状态改变，从队列中移除
            const updatedList = currentList.filter(item => 
              String(item.memoryItemId) !== String(memoryItemId)
            );
            const newOriginalCount = Math.max(that.data.originalReviewCount - 1, 0);
            that.setData({
              originalReviewCount: newOriginalCount
            });
            that.applyReviewListAfterRemoval(updatedList, that.data.curIndex);
          }
        }
      },
      fail(e) {
        console.log('更新内容失败:', e);
      }
    });
  },
  
  // 保存队列状态到缓存
  updateCache: function() {
    const cacheData = {
      reviewList: this.data.reviewList,
      curIndex: this.data.curIndex,
      completedCount: this.data.completedCount,
      originalReviewCount: this.data.originalReviewCount,
      reviewMode: this.data.reviewMode,
      timestamp: Date.now()
    };
    wx.setStorageSync('reviewQueue', cacheData);
  },

  // 从缓存加载队列状态
  loadFromCache: function(cachedQueue) {
    if (!cachedQueue.reviewList || cachedQueue.reviewList.length === 0) {
      // 缓存里已经没有复习内容了，认为缓存失效，重新从后端拉一次计划
      wx.removeStorageSync('reviewQueue');
      this.getReviewPlan();
      return;
    }

    // 显示当前内容
    this.setData({
      reviewList: cachedQueue.reviewList,
      curIndex: cachedQueue.curIndex,
      completedCount: cachedQueue.completedCount,
      originalReviewCount: cachedQueue.originalReviewCount,
      reviewMode: cachedQueue.reviewMode,
      // 只要缓存里有内容，就一定不显示空页面
      showEmptyPage: false
    });

    // 显示当前位置的复习内容
    this.showCurrentReviewContent();
  },

  // 查找新增的内容
  findNewItems: function(cachedList, latestList) {
    return latestList.filter(latest => 
      !cachedList.some(cached => cached.memoryItemId === latest.memoryItemId)
    );
  },

  // 移除已删除的内容
  removeDeletedItems: function(cachedList, latestList) {
    return cachedList.filter(cached =>
      latestList.some(latest => latest.memoryItemId === cached.memoryItemId)
    );
  },

  // 合并队列数据（保持用户的调整顺序）
  mergeQueueData: function(cachedQueue, latestData) {
    // 1. 移除已删除的内容
    const validCachedItems = this.removeDeletedItems(cachedQueue.reviewList, latestData);
    
    // 2. 找出新增内容
    const newItems = this.findNewItems(cachedQueue.reviewList, latestData);
    
    // 3. 调整当前索引（如果当前项被删除了）
    let adjustedCurIndex = cachedQueue.curIndex;
    if (adjustedCurIndex >= validCachedItems.length && validCachedItems.length > 0) {
      adjustedCurIndex = validCachedItems.length - 1;
    }
    
    // 4. 保持原有顺序 + 追加新内容
    return {
      reviewList: [...validCachedItems, ...newItems],
      completedCount: cachedQueue.completedCount,
      originalReviewCount: cachedQueue.originalReviewCount + newItems.length,
      curIndex: Math.max(0, adjustedCurIndex),
      reviewMode: cachedQueue.reviewMode,
      timestamp: Date.now()
    };
  },

  // 后台同步数据（不影响当前显示）
  backgroundSync: function(cachedQueue) {
    const that = this;
    wx.request({
      url: api.BASE_URL + '/ebbinghausPlans/reviewPlan',
      method: 'GET',
      header: {
        'satoken': getApp().globalData.token
      },
      success(res) {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          const latestData = res.data.data || [];
          const mergedData = that.mergeQueueData(cachedQueue, latestData);
          
          // 检查是否有重要变化
          const newItemsCount = latestData.length - cachedQueue.reviewList.length;
          if (newItemsCount != 0) {
            if(newItemsCount > 0){
              wx.showToast({
                title: `发现${newItemsCount}个新内容`,
                icon: 'none',
                duration: 2000
              });
            }else{
              newItemsCount = -newItemsCount;
              wx.showToast({
                title: `停止复习${newItemsCount}个内容`,
                icon: 'none',
                duration: 2000
              });
            }

            // 更新数据和缓存
            that.setData({
              reviewList: mergedData.reviewList,
              originalReviewCount: mergedData.originalReviewCount
            });
            that.updateCache();
          }
        }
      },
      fail(e) {
        console.log('后台同步失败:', e);
      }
    });
  },

  // 处理跨日边界
  handleDayBoundary: function() {
    const now = new Date();
    
    // 如果是凌晨2点后，检查是否需要清理缓存
    if (now.getHours() >= 2) {
      const lastCheck = wx.getStorageSync('lastBoundaryCheck');
      const today = now.toDateString();
      
      if (lastCheck !== today) {
        // 新的一天开始，清理缓存
        wx.removeStorageSync('reviewQueue');
        wx.setStorageSync('lastBoundaryCheck', today);
        return true; // 表示已处理边界
      }
    }
    
    return false; // 未到边界时间
  },

  // 显示当前索引位置的复习内容（用于Loop模式队列重排后）
  showCurrentReviewContent: function() {
    const list = this.data.reviewList;
    const idx = this.data.curIndex;
    
    // 检查索引是否有效
    if (idx >= list.length || list.length === 0) {
      // 队列为空或索引超出范围，初始化并显示签到页面（会自动请求 allSign 和 todayIsSign）
      this.initCheckinOverlay();
      return;
    }
    
    const review = list[idx];
    const arr = parseContent(review.content || '');
    const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = review.memoryItemId ? String(review.memoryItemId) : null;
    // 根据标题长度计算字体大小
    const titleFontSize = this.calculateTitleFontSize(review.title);
    
    // 重置遮布状态
    const maskContentShowArr = new Array(arr.length).fill(true);
    
    this.setData({
      reviewHint: review.hint,
      reviewContent: review.content,
      reviewTitle: review.title,
      reviewCurrentStage: review.currentStage,
      reviewTotalStages: review.totalStages,
      reviewNums: review.reviewNums,
      memoryItemId: memoryItemId,
      reviewContentArr: arr,
      reviewImageUrls: imgUrls,
      maskTipShow: true, // 重置提示词遮布
      maskContentShowArr: maskContentShowArr, // 重置内容遮布
      titleFontSize: titleFontSize
    });
  },

  // 删除按钮点击事件
  onDeleteReview: function() {
    if (this.data.isGuestMode) {
      this.setData({ showOperateMenu: false });
      this.promptLoginForManage();
      return;
    }
    // 显示自定义确认弹窗
    this.setData({
      modalShow: true,
      showOperateMenu: false
    });
  },
  // 确认弹窗 - 点击遮罩层
  onModalMaskTap: function() {
    // 点击遮罩层不关闭，需要点击按钮
  },
  // 阻止事件冒泡
  stopPropagation: function() {
    // 阻止点击内容区域时关闭弹窗
  },
  // 确认弹窗 - 取消按钮
  onModalCancel: function() {
    this.setData({
      modalShow: false
    });
  },
  // 确认弹窗 - 确定按钮
  onModalConfirm: function() {
    this.setData({
      modalShow: false
    });
    // 执行删除操作
    this._setReviewUnreviewed();
  },
  // 实际发送请求+从列表中移除+下一个
  _setReviewUnreviewed: function() {
    const app = getApp();
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined' || memoryItemId === '') {
      wx.showToast({title: '当前记忆内容异常', icon: 'none'});
      return;
    }
    
    const that = this;
    const currentIndex = that.data.curIndex;
    const currentList = that.data.reviewList || [];
    
    wx.request({
      url: api.BASE_URL + `/ebbinghausPlans/changeStatus?memoryItemId=${memoryItemId}&status=0`,
      method: 'GET',
      header: {
        'satoken': app.globalData.token
      },
      success(res) {
        const updatedList = currentList.filter(function(item) {
          const itemId = String(item.memoryItemId || '');
          return itemId !== memoryItemId;
        });
        const clickedRecord = that.data.cardButtonClicked || {};
        delete clickedRecord[memoryItemId];
        that.setData({
          cardButtonClicked: clickedRecord
        });
        that.applyReviewListAfterRemoval(updatedList, currentIndex);
      },
      fail(e) {
        wx.showToast({title: '操作失败', icon: 'none'});
      }
    });
  },
  // 返回上一个卡片（左上角返回按钮）
  goBack: function() {
    let idx = this.data.curIndex - 1;
    const list = this.data.reviewList;
    if (idx < 0) {
      wx.showToast({title: '已经是第一个卡片了', icon: 'none'});
      return;
    }
    const review = list[idx];
    const arr = parseContent(review.content || '');
    const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = review.memoryItemId ? String(review.memoryItemId) : null;
    // 根据标题长度计算字体大小
    const titleFontSize = this.calculateTitleFontSize(review.title);
    this.setData({
      curIndex: idx,
      reviewHint: review.hint,
      reviewContent: review.content,
      reviewTitle: review.title,
      reviewCurrentStage: review.currentStage,
      reviewTotalStages: review.totalStages,
      reviewNums: review.reviewNums,
      memoryItemId: memoryItemId, // 使用转换后的字符串格式
      reviewContentArr: arr,
      reviewImageUrls: imgUrls,
      maskTipShow: true,
      maskContentShowArr: Array(arr.length).fill(true),
      titleFontSize: titleFontSize, // 动态字体大小
    });
  },
  // 切换显示下一个记忆内容
  nextReview: function() {
    let idx = this.data.curIndex + 1;
    const list = this.data.reviewList;
    if (idx >= list.length) {
      // 复习完所有内容，重新检查复习计划，看是否有新的复习内容
      // 如果有新的复习内容，继续显示；如果没有，则显示签到页面
      const that = this;
      // 先重新请求复习计划
      this.getReviewPlan();
      // 如果请求后仍然没有复习内容，则显示签到页面
      // （签到页面的显示逻辑在 getReviewPlan 的 else 分支中处理）
      return;
    }
    const review = list[idx];
    const arr = parseContent(review.content || '');
    const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = review.memoryItemId ? String(review.memoryItemId) : null;
    // 根据标题长度计算字体大小
    const titleFontSize = this.calculateTitleFontSize(review.title);
    this.setData({
      curIndex: idx,
      reviewHint: review.hint,
      reviewContent: review.content,
      reviewTitle: review.title,
      reviewCurrentStage: review.currentStage,
      reviewTotalStages: review.totalStages,
      reviewNums: review.reviewNums,
      memoryItemId: memoryItemId, // 使用转换后的字符串格式
      reviewContentArr: arr,
      reviewImageUrls: imgUrls,
      maskTipShow: true,
      maskContentShowArr: Array(arr.length).fill(true),
      titleFontSize: titleFontSize, // 动态字体大小
    });
    
    // 更新缓存（Single模式手动切换时）
    this.updateCache();
  },
  // 预览图片（全屏放大）
  onPreviewImage: function(e) {
    const currentSrc = e.currentTarget.dataset.src;
    const urls = this.data.reviewImageUrls && this.data.reviewImageUrls.length > 0 ? this.data.reviewImageUrls : [currentSrc];
    wx.previewImage({
      current: currentSrc,
      urls: urls
    });
  },
  // 显示自定义可爱提示弹窗
  showCustomToast: function(message) {
    const that = this;
    that.setData({
      toastShow: true,
      toastMessage: message
    });
    // 1.5秒后自动隐藏
    setTimeout(() => {
      that.setData({
        toastShow: false
      });
    }, 1500);
  },
  // 获取今日日期键（用于本地存储，考虑凌晨2点重置）
  getTodayStorageKey: function() {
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
    return `review_timer_${dateKey}`;
  },
  // 检查并重置计时器（如果跨天）
  checkAndResetTimer: function() {
    const storageKey = this.getTodayStorageKey();
    const stored = wx.getStorageSync(storageKey);
    
    if (stored) {
      // 如果本地存储存在今日数据，使用存储的数据
      this.setData({
        totalSeconds: stored.totalSeconds || 0
      });
      this.updateTimerText();
    } else {
      // 如果不存在，重置为0
      this.setData({
        totalSeconds: 0,
        timerText: '00:00:00'
      });
    }
  },
  // 开始计时
  startTimer: function() {
    // 先检查是否需要重置（跨天）
    this.checkAndResetTimer();
    
    // 如果已经有计时器在运行，不重复启动
    if (this.data.timerId) {
      return;
    }
    
    const that = this;
    const sessionStartTime = Date.now();
    const baseSeconds = that.data.totalSeconds || 0; // 本次会话开始前的累计秒数
    
    this.setData({
      timerStartTime: sessionStartTime
    });
    
    // 每秒更新一次计时器显示
    const timerId = setInterval(function() {
      const currentTime = Date.now();
      const elapsed = Math.floor((currentTime - sessionStartTime) / 1000); // 本次会话已过秒数
      const totalSeconds = baseSeconds + elapsed; // 累计总秒数 = 开始前的累计 + 本次会话经过的时间
      
      that.setData({
        totalSeconds: totalSeconds
      });
      that.updateTimerText();
    }, 1000);
    
    this.setData({
      timerId: timerId
    });
  },
  // 停止计时
  stopTimer: function() {
    if (this.data.timerId) {
      clearInterval(this.data.timerId);
      
      // 停止时，totalSeconds 已经在 interval 中实时更新了
      // 这里只需要保存到本地存储即可
      this.saveTimerToStorage();
      
      this.setData({
        timerId: null,
        timerStartTime: null
      });
    }
  },
  // 更新计时器显示文本
  updateTimerText: function() {
    const totalSeconds = this.data.totalSeconds;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    const text = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    this.setData({
      timerText: text
    });
  },
  // 保存计时器数据到本地存储
  saveTimerToStorage: function() {
    const storageKey = this.getTodayStorageKey();
    wx.setStorageSync(storageKey, {
      totalSeconds: this.data.totalSeconds,
      lastUpdate: Date.now()
    });
  },
  // 切换计时器显示/隐藏
  toggleTimer: function() {
    this.setData({
      timerVisible: !this.data.timerVisible
    });
  },
  // 操作菜单：显示/隐藏
  toggleOperateMenu: function() {
    this.setData({
      showOperateMenu: !this.data.showOperateMenu
    });
  },
  hideOperateMenu: function() {
    if (this.data.showOperateMenu) {
      this.setData({
        showOperateMenu: false
      });
    }
  },
  // 操作菜单 - 编辑内容
  onOperateEdit: function() {
    this.hideOperateMenu();
    if (this.data.isGuestMode) {
      this.promptLoginForManage();
      return;
    }
    const memoryItemId = String(this.data.memoryItemId || '');
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined') {
      wx.showToast({ title: '当前记忆内容异常', icon: 'none' });
      return;
    }
    const title = this.data.reviewTitle || '';
    
    // 记录正在编辑的内容ID，用于返回时更新队列
    wx.setStorageSync('editingMemoryItemId', memoryItemId);
    
    wx.navigateTo({
      url: `/pages/editMemory/editMemory?memoryItemId=${memoryItemId}&title=${encodeURIComponent(title)}`
    });
  },
  // 操作菜单 - 停止复习
  onOperateStopReview: function() {
    this.hideOperateMenu();
    this.onDeleteReview();
  },
  // 操作菜单 - 删除内容
  onOperateDeleteContent: function() {
    this.hideOperateMenu();
    if (this.data.isGuestMode) {
      this.promptLoginForManage();
      return;
    }
    const app = getApp();
    const token = app && app.globalData ? app.globalData.token : null;
    const memoryItemId = String(this.data.memoryItemId || '');
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined' || memoryItemId === '') {
      wx.showToast({ title: '当前记忆内容异常', icon: 'none' });
      return;
    }
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    this._pendingDeleteContent = { memoryItemId, token };
    this.setData({ deleteContentModalVisible: true });
  },
  onDeleteContentModalCancel: function() {
    this._pendingDeleteContent = null;
    this.setData({ deleteContentModalVisible: false });
  },
  onDeleteContentModalConfirm: function() {
    const pending = this._pendingDeleteContent;
    this._pendingDeleteContent = null;
    this.setData({ deleteContentModalVisible: false });
    if (!pending || !pending.memoryItemId || !pending.token) {
      return;
    }
    const { memoryItemId, token } = pending;
    const that = this;
    wx.showLoading({ title: '删除中...', mask: true });
    wx.request({
      url: api.BASE_URL + `/memoryItems/deleteMemoryItem?memoryItemId=${memoryItemId}`,
      method: 'DELETE',
      header: {
        'satoken': token,
        'Content-Type': 'application/json'
      },
      success(resp) {
        wx.hideLoading();
        if (resp.statusCode === 200 && resp.data && resp.data.code === 1) {
          wx.showToast({ title: '删除成功', icon: 'success', duration: 1200 });
          const currentList = that.data.reviewList || [];
          const updatedList = currentList.filter(function(item) {
            const itemId = String(item.memoryItemId || '');
            return itemId !== memoryItemId;
          });
          const clickedRecord = that.data.cardButtonClicked || {};
          delete clickedRecord[memoryItemId];
          that.setData({ cardButtonClicked: clickedRecord });
          that.applyReviewListAfterRemoval(updatedList, that.data.curIndex);
        } else {
          const msg = (resp.data && resp.data.msg) ? resp.data.msg : '删除失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail(err) {
        wx.hideLoading();
        console.error('删除记忆内容失败:', err);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },
  // 移除当前卡片后的公共处理
  applyReviewListAfterRemoval: function(updatedList, previousIndex) {
    if (!Array.isArray(updatedList) || updatedList.length === 0) {
      this.setData({
        reviewList: [],
        curIndex: 0,
        reviewHint: '',
        reviewContent: '',
        reviewTitle: '',
        reviewCurrentStage: null,
        reviewTotalStages: null,
        reviewNums: null,
        memoryItemId: null,
        reviewContentArr: [],
        reviewImageUrls: [],
        maskTipShow: true,
        maskContentShowArr: [],
        showOperateMenu: false,
        originalReviewCount: 0,
        completedCount: 0
      });
      wx.removeStorageSync('reviewQueue');
      // 列表被删空后，不直接判断为空页面，交给后端+用户数据统一判断
      // 重新拉取复习计划，如果没有计划但用户有记忆内容，则会走签到页；
      // 如果用户连记忆内容都没有，则只在那时才显示空页面
      this.getReviewPlan();
      return;
    }

    const normalizedIndex = Math.min(Math.max(previousIndex, 0), updatedList.length - 1);
    const review = updatedList[normalizedIndex];
    const arr = parseContent(review.content || '');
    const imgUrls = arr.filter(function(it){ return it.type === 'img'; }).map(function(it){ return it.value; });
    const newMemoryItemId = review.memoryItemId ? String(review.memoryItemId) : null;
    const titleFontSize = this.calculateTitleFontSize(review.title);

    // 更新进度统计：原始数量-1，完成数量不超过列表长度
    const prevOriginalCount = this.data.originalReviewCount || updatedList.length + 1;
    const newOriginalCount = Math.max(prevOriginalCount - 1, updatedList.length);
    const prevCompletedCount = this.data.completedCount || 0;
    const newCompletedCount = Math.min(prevCompletedCount, updatedList.length);

    this.setData({
      reviewList: updatedList,
      curIndex: normalizedIndex,
      reviewHint: review.hint,
      reviewContent: review.content,
      reviewTitle: review.title,
      reviewCurrentStage: review.currentStage,
      reviewTotalStages: review.totalStages,
      reviewNums: review.reviewNums,
      memoryItemId: newMemoryItemId,
      reviewContentArr: arr,
      reviewImageUrls: imgUrls,
      maskTipShow: true,
      maskContentShowArr: Array(arr.length).fill(true),
      titleFontSize: titleFontSize,
      showOperateMenu: false,
      originalReviewCount: newOriginalCount,
      completedCount: newCompletedCount,
      showEmptyPage: false
    });

    // 更新缓存，确保队列状态同步
    this.updateCache();
  },
  // 重置计时器（归零）
  resetTimer: function() {
    // 停止正在运行的计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId);
    }
    
    // 重置所有计时器相关数据
    this.setData({
      timerId: null,
      totalSeconds: 0,
      timerText: '00:00:00',
      timerStartTime: null
    });
    
    // 清除本地存储中的计时器数据
    const storageKey = this.getTodayStorageKey();
    wx.removeStorageSync(storageKey);
  },
  /**
   * 检查用户是否有记忆内容：
   * - memoryPlanned > 0：用户已经添加过记忆内容，不再显示空页面，而是走签到流程
   * - memoryPlanned == 0：用户从未添加过记忆内容，才显示空页面
   * 只在这里决定是否显示空页面，避免网络错误等场景误判为“没有任务”
   */
  checkUserHasMemoryAndRedirect: function() {
    const app = getApp();
    const that = this;
    
    // 获取用户信息，检查是否有记忆内容
    wx.request({
      url: api.BASE_URL + '/user/mine',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': app.globalData.token
      },
      data: {},
      success: (res) => {
        console.log('检查用户记忆内容响应:', res);
        
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          const userData = res.data.data;
          // 检查用户是否有记忆内容（通过 memoryPlanned 字段判断）
          const hasMemory = userData && userData.memoryPlanned && userData.memoryPlanned > 0;
          
          if (hasMemory) {
            // 用户有记忆内容：以后就不应该看到空页面，而是进入签到流程
            console.log('用户有记忆内容，进入签到流程，不显示空页面');
            this.setData({
              showEmptyPage: false
            });
            that.initCheckinOverlay();
          } else {
            // 用户没有记忆内容，显示空页面
            console.log('用户没有记忆内容，显示空页面');
            that.setData({
              showEmptyPage: true
            });
          }
        } else {
          // 请求失败时，不改变当前 showEmptyPage 状态，避免误判成“没有任务”
          console.log('获取用户信息失败，不修改空页面状态');
        }
      },
      fail: (err) => {
        console.error('检查用户记忆内容请求失败:', err);
        // 网络错误同样不去修改 showEmptyPage，避免错误状态
      }
    });
  },
  /**
   * 初始化签到覆盖层（显示签到页面）
   */
  initCheckinOverlay: function() {
    // 初始化日期显示
    this.initCheckinDateDisplay();
    // 从后端获取所有签到日期
    this.loadAllCheckinSignDates();
    // 检查今日签到状态
    this.checkTodayCheckInStatus();
    // 显示签到覆盖层
    this.setData({
      showCheckinOverlay: true
    });
  },
  /**
   * 初始化签到日期显示
   */
  initCheckinDateDisplay: function() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    
    // 星期几的文本
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const weekday = weekdays[now.getDay()];

    this.setData({
      checkinCurrentYear: year,
      checkinCurrentMonth: month,
      checkinCurrentDay: day,
      checkinWeekdayText: weekday
    });
  },
  /**
   * 检查今日签到状态（从后端获取是否已签到）
   */
  checkTodayCheckInStatus: function() {
    const app = getApp();
    const token = app.globalData.token;

    // 未登录用户统一按“未签到”处理
    if (!token) {
      this.setData({
        checkinIsCheckedIn: false
      });
      return;
    }

    wx.request({
      url: api.BASE_URL + '/checkInRecords/todayIsSign',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 1) {
          // 后端返回 true 表示今天已签到，false 表示未签到
          const isCheckedIn = !!res.data.data;
          this.setData({
            checkinIsCheckedIn: isCheckedIn
          });
        } else {
          // 请求失败时，保守按未签到处理，避免误判为“已签到”
          this.setData({
            checkinIsCheckedIn: false
          });
        }
      },
      fail: (err) => {
        console.error('获取今日签到状态失败:', err);
        // 网络错误同样按未签到处理
        this.setData({
          checkinIsCheckedIn: false
        });
      }
    });
  },
  /**
   * 获取今日日期键（格式：YYYY-MM-DD）
   */
  getCheckinTodayKey: function() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },
  /**
   * 获取签到日期键（考虑凌晨2点重置逻辑）
   * 如果当前时间 >= 凌晨2点，使用今天的日期；否则使用昨天的日期
   */
  getCheckinDateKey: function() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // 如果当前时间 >= 凌晨2点，使用今天的日期；否则使用昨天的日期
    const resetTime = new Date(today);
    resetTime.setHours(2, 0, 0, 0);
    const checkinDate = now >= resetTime ? today : new Date(today.getTime() - 24 * 60 * 60 * 1000);
    
    const year = checkinDate.getFullYear();
    const month = String(checkinDate.getMonth() + 1).padStart(2, '0');
    const day = String(checkinDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },
  /**
   * 获取复习页面的学习时长（小时，保留一位小数）
   * 如果学习时间不足6分钟，则按6分钟（0.1小时）计算
   */
  getCheckinStudyHours: function() {
    // 获取今日的存储键（与复习页面getTodayStorageKey逻辑一致）
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // 如果当前时间 >= 凌晨2点，使用今天的日期；否则使用昨天的日期
    const resetTime = new Date(today);
    resetTime.setHours(2, 0, 0, 0);
    const storageDate = now >= resetTime ? today : new Date(today.getTime() - 24 * 60 * 60 * 1000);
    
    // 构建存储键，格式与复习页面一致：review_timer_YYYY-MM-DD
    const year = storageDate.getFullYear();
    const month = String(storageDate.getMonth() + 1).padStart(2, '0');
    const day = String(storageDate.getDate()).padStart(2, '0');
    const storageKey = `review_timer_${year}-${month}-${day}`;
    
    // 从本地存储读取今日学习时长（秒数）
    const timerData = wx.getStorageSync(storageKey);
    const totalSeconds = timerData ? (timerData.totalSeconds || 0) : 0;
    
    // 转换为小时，保留一位小数
    let studyHours = parseFloat((totalSeconds / 3600).toFixed(1));
    
    // 如果学习时间不足3分钟（180秒），则按0.0小时计算
    if (totalSeconds < 180) {
      studyHours = 0.0;
    }
    
    return studyHours;
  },
  /**
   * 签到按钮点击事件
   */
  onCheckinCheckIn: function() {
    // 防止重复点击：如果正在签到中，直接返回
    if (this.data.isCheckingIn) {
      return;
    }
    
    // 如果已经签到，先检查是否有新的复习内容
    // 如果有新的复习内容，应该显示复习页面而不是签到页面
    if (this.data.checkinIsCheckedIn) {
      const that = this;
      // 先检查是否有新的复习内容
      wx.request({
        url: api.BASE_URL + '/ebbinghausPlans/reviewPlan',
        method: 'GET',
        header: {
          'satoken': getApp().globalData.token
        },
        success: function(res) {
          if (res.statusCode === 200 && res.data && res.data.code === 1 && res.data.data && res.data.data.length > 0) {
            // 有新的复习内容，显示复习页面
            that.getReviewPlan();
          } else {
            // 没有新的复习内容，提示用户今日已签到
            wx.showToast({
              title: '今日已签到',
              icon: 'none',
              duration: 2000
            });
          }
        },
        fail: function(err) {
          console.error('检查复习计划失败:', err);
          // 请求失败，提示用户今日已签到
          wx.showToast({
            title: '今日已签到',
            icon: 'none',
            duration: 2000
          });
        }
      });
      return;
    }
    
    // 执行签到
    this.doCheckin();
  },
  
  /**
   * 执行签到操作（内部方法）
   */
  doCheckin: function() {
    // 防止重复点击：如果正在签到中，直接返回
    if (this.data.isCheckingIn) {
      return;
    }

    // 获取登录token
    const app = getApp();
    const token = app.globalData.token;
    
    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 设置签到中标志，防止重复点击
    this.setData({
      isCheckingIn: true
    });

    // 获取学习时长（小时）
    const studyHours = this.getCheckinStudyHours();
    
    // 根据后端返回的今日签到状态判断是否为再次签到
    // todayIsSign=true 表示今天已经签到过，此时 isFirstSign=false（不是第一次签到）
    // todayIsSign=false 表示今天还没签到过，此时 isFirstSign=true（是第一次签到）
    const isFirstSign = !this.data.checkinIsCheckedIn;

    // 显示加载提示
    wx.showLoading({
      title: '签到中...',
      mask: true
    });

    // 向后端发送签到请求
    const that = this;
    wx.request({
      url: api.BASE_URL + '/checkInRecords/sign',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: {
        studyHours: studyHours,
        isFirstSign: isFirstSign
      },
      success: function(res) {
        wx.hideLoading();
        
        // 清除签到中标志
        that.setData({
          isCheckingIn: false
        });
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 签到成功后更新页面状态
          that.setData({
            checkinIsCheckedIn: true
          });
          
          // 刷新日历显示
          that.initCheckinCalendar();
          
          // 重新计算连续签到天数
          that.calculateCheckinConsecutiveDays();
          
          // 重置计时器（签到成功后归零）
          that.resetTimer();
          
          // 显示签到成功提示
          wx.showToast({
            title: '签到成功！✨',
            icon: 'success',
            duration: 2000
          });
          
          // 签到成功后，重新检查复习计划，看是否有新的复习内容
          setTimeout(() => {
            that.getReviewPlan();
          }, 1000); // 延迟1秒，确保签到状态已更新
        } else {
          // 签到失败
          const errorMsg = res.data.msg || res.data.message || '签到失败';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: function(err) {
        wx.hideLoading();
        console.error('签到请求失败:', err);
        
        // 清除签到中标志
        that.setData({
          isCheckingIn: false
        });
        
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
  /**
   * 初始化签到日历
   */
  initCheckinCalendar: function() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    
    // 获取已签到的日期列表
    const checkedInDays = wx.getStorageSync('checkinDays') || [];
    
    // 生成日历天数数组
    const days = this.generateCheckinCalendarDays(year, month, checkedInDays);
    
    this.setData({
      checkinCalendarYear: year,
      checkinCalendarMonth: month,
      checkinCalendarDays: days,
      checkinCheckedInDays: checkedInDays
    });
  },
  /**
   * 生成签到日历天数数组
   */
  generateCheckinCalendarDays: function(year, month, checkedInDays) {
    // 获取该月第一天是星期几（0=周日, 1=周一, ...）
    const firstDay = new Date(year, month - 1, 1).getDay();
    // 获取该月有多少天
    const daysInMonth = new Date(year, month, 0).getDate();
    
    const days = [];
    
    // 填充前面的空白（上个月的日期）
    for (let i = 0; i < firstDay; i++) {
      days.push({
        day: '',
        isToday: false,
        isCheckedIn: false,
        isEmpty: true
      });
    }
    
    // 填充该月的日期
    const today = new Date();
    const todayStr = this.getCheckinDateKey(today.getFullYear(), today.getMonth() + 1, today.getDate());
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = this.getCheckinDateKey(year, month, day);
      const isToday = dateKey === todayStr;
      const isCheckedIn = checkedInDays.includes(dateKey);
      
      days.push({
        day: day,
        isToday: isToday,
        isCheckedIn: isCheckedIn,
        isEmpty: false,
        dateKey: dateKey
      });
    }
    
    return days;
  },
  /**
   * 获取签到日期键（格式：YYYY-MM-DD）
   */
  getCheckinDateKey: function(year, month, day) {
    const monthStr = String(month).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    return `${year}-${monthStr}-${dayStr}`;
  },
  /**
   * 计算连续签到天数
   */
  calculateCheckinConsecutiveDays: function() {
    const checkedInDays = wx.getStorageSync('checkinDays') || [];
    if (checkedInDays.length === 0) {
      this.setData({
        checkinConsecutiveDays: 0
      });
      return;
    }
    
    // 按日期排序（从新到旧）
    const sortedDays = checkedInDays.sort().reverse();
    
    // 检查连续签到
    let consecutive = 0;
    const today = new Date();
    let checkDate = new Date(today);
    
    for (let i = 0; i < sortedDays.length; i++) {
      const dateKey = sortedDays[i];
      const dateStr = this.getCheckinDateKey(checkDate.getFullYear(), checkDate.getMonth() + 1, checkDate.getDate());
      
      if (dateKey === dateStr) {
        consecutive++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    
    this.setData({
      checkinConsecutiveDays: consecutive
    });
  },
  /**
   * 从后端加载所有签到日期
   */
  loadAllCheckinSignDates: function() {
    // 获取登录token
    const app = getApp();
    const token = app.globalData.token;
    
    if (!token) {
      // 如果未登录，使用本地存储的签到日期
      this.checkTodayCheckInStatus();
      this.initCheckinCalendar();
      this.calculateCheckinConsecutiveDays();
      return;
    }

    const that = this;
    // 向后端发送请求获取所有签到日期
    wx.request({
      url: api.BASE_URL + '/checkInRecords/allSign',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: function(res) {
        if (res.statusCode === 200 && res.data.code === 1) {
          // 请求成功，获取后端返回的签到日期列表
          const backendDates = res.data.data || [];
          
          // 将LocalDate格式转换为YYYY-MM-DD字符串数组
          const backendDateStrings = backendDates.map(function(dateStr) {
            if (typeof dateStr === 'string') {
              return dateStr;
            } else if (dateStr && dateStr.toString) {
              return dateStr.toString();
            }
            return '';
          }).filter(function(str) {
            return str && str.length > 0;
          });
          
          // 合并本地存储的签到日期和后端返回的日期
          const localDates = wx.getStorageSync('checkinDays') || [];
          const allDates = Array.from(new Set([...localDates, ...backendDateStrings]));
          
          // 更新本地存储
          wx.setStorageSync('checkinDays', allDates);
          
          // 更新页面数据
          that.setData({
            checkinCheckedInDays: allDates
          });
          
          // 检查今日签到状态
          that.checkTodayCheckInStatus();
          
          // 初始化日历
          that.initCheckinCalendar();
          
          // 计算连续签到天数
          that.calculateCheckinConsecutiveDays();
        } else {
          // 请求失败，使用本地存储
          console.error('获取签到日期失败:', res.data);
          that.checkTodayCheckInStatus();
          that.initCheckinCalendar();
          that.calculateCheckinConsecutiveDays();
        }
      },
      fail: function(err) {
        console.error('获取签到日期请求失败:', err);
        // 请求失败，使用本地存储
        that.checkTodayCheckInStatus();
        that.initCheckinCalendar();
        that.calculateCheckinConsecutiveDays();
      }
    });
  },
  /**
   * 再签一次按钮点击事件
   */
  onCheckInAgain: function() {
    // 防止重复点击：如果正在签到中，直接返回
    if (this.data.isCheckingIn) {
      return;
    }
    
    // 获取登录token
    const app = getApp();
    const token = app.globalData.token;
    
    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 设置签到中标志，防止重复点击
    this.setData({
      isCheckingIn: true
    });

    // 获取学习时长（小时）
    const studyHours = this.getCheckinStudyHours();
    
    // 再签一次时，根据今日签到状态判断
    // todayIsSign=true 表示今天已经签到过，此时 isFirstSign=false（不是第一次签到）
    // todayIsSign=false 表示今天还没签到过，此时 isFirstSign=true（是第一次签到）
    const isFirstSign = !this.data.checkinIsCheckedIn;

    // 显示加载提示
    wx.showLoading({
      title: '签到中...',
      mask: true
    });

    // 向后端发送签到请求
    const that = this;
    wx.request({
      url: api.BASE_URL + '/checkInRecords/sign',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      data: {
        studyHours: studyHours,
        isFirstSign: isFirstSign
      },
      success: function(res) {
        wx.hideLoading();
        
        // 清除签到中标志
        that.setData({
          isCheckingIn: false
        });
        
        if (res.statusCode === 200 && res.data.code === 1) {
          // 签到成功
          // 重置计时器（再签一次成功后归零）
          that.resetTimer();
          
          // 显示签到成功提示
          wx.showToast({
            title: '签到成功！✨',
            icon: 'success',
            duration: 2000
          });
          
          // 重新检查复习计划，看是否有新的复习内容
          setTimeout(() => {
            that.getReviewPlan();
          }, 1000); // 延迟1秒，确保签到状态已更新
        } else {
          // 签到失败
          const errorMsg = res.data.msg || res.data.message || '签到失败';
          wx.showToast({
            title: errorMsg,
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: function(err) {
        wx.hideLoading();
        console.error('再签一次请求失败:', err);
        
        // 清除签到中标志
        that.setData({
          isCheckingIn: false
        });
        
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },
  /**
   * 切换到上一个月（签到日历）
   */
  checkinPrevMonth: function() {
    let year = this.data.checkinCalendarYear;
    let month = this.data.checkinCalendarMonth;
    
    month--;
    if (month < 1) {
      month = 12;
      year--;
    }
    
    this.setData({
      checkinCalendarYear: year,
      checkinCalendarMonth: month
    });
    
    // 重新生成日历
    const checkedInDays = this.data.checkinCheckedInDays;
    const days = this.generateCheckinCalendarDays(year, month, checkedInDays);
    this.setData({
      checkinCalendarDays: days
    });
  },
  /**
   * 切换到下一个月（签到日历）
   */
  checkinNextMonth: function() {
    let year = this.data.checkinCalendarYear;
    let month = this.data.checkinCalendarMonth;
    
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
    
    this.setData({
      checkinCalendarYear: year,
      checkinCalendarMonth: month
    });
    
    // 重新生成日历
    const checkedInDays = this.data.checkinCheckedInDays;
    const days = this.generateCheckinCalendarDays(year, month, checkedInDays);
    this.setData({
      checkinCalendarDays: days
    });
  },
  /**
   * 关闭签到覆盖层
   */
  closeCheckinOverlay: function() {
    this.setData({
      showCheckinOverlay: false
    });
  },
  /**
   * 根据标题长度计算字体大小
   * 标题越长，字体越小，确保不遮挡返回键和计时器
   */
  calculateTitleFontSize: function(title) {
    if (!title) {
      return 40; // 默认字体大小
    }
    
    const titleLength = title.length;
    let fontSize = 40; // 基础字体大小（rpx）
    
    // 根据标题长度动态调整字体大小
    if (titleLength <= 6) {
      fontSize = 40; // 6个字以内，使用默认大小
    } else if (titleLength <= 8) {
      fontSize = 36; // 7-8个字，稍微缩小
    } else if (titleLength <= 10) {
      fontSize = 32; // 9-10个字，进一步缩小
    } else if (titleLength <= 12) {
      fontSize = 28; // 11-12个字，继续缩小
    } else {
      fontSize = 24; // 13个字以上，最小字体
    }
    
    return fontSize;
  },
  /**
   * 跳转到计划页面（点击空页面时触发）
   */

  // AI 助手弹出框相关方法
  showAIPopup: function() {
    this.setData({
      showAIPopup: true
    });
  },

  hideAIPopup: function() {
    this.setData({
      showAIPopup: false
    });
  },

  // AI 功能：帮我生成助记
  onGenerateMnemonic: function() {
    console.log('生成助记功能');

    const app = getApp();
    const token = app.globalData.token;
    const userInfo = app.globalData.userInfo;

    if (!token || !userInfo || !userInfo.id) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    // 获取当前复习内容
    const currentIndex = this.data.curIndex;
    const reviewList = this.data.reviewList || [];
    const currentItem = reviewList[currentIndex];

    if (!currentItem) {
      wx.showToast({
        title: '没有找到复习内容',
        icon: 'none'
      });
      return;
    }

    // 使用缓存中的 reviewQueue 当前项的 memoryItemId 作为 chatId
    let chatId = '';
    try {
      const cachedQueue = wx.getStorageSync('reviewQueue') || null;
      if (cachedQueue && Array.isArray(cachedQueue.reviewList) && typeof cachedQueue.curIndex === 'number') {
        const queuedItem = cachedQueue.reviewList[cachedQueue.curIndex];
        if (queuedItem && queuedItem.memoryItemId) {
          chatId = String(queuedItem.memoryItemId);
        }
      }
    } catch (e) {
      console.warn('读取 reviewQueue 失败', e);
    }

    // 兜底使用页面当前 memoryItemId 或当前项的 memoryItemId
    if (!chatId) {
      chatId = String(this.data.memoryItemId || currentItem.memoryItemId || '');
    }

    if (!chatId) {
      wx.showToast({
        title: '缺少 chatId，无法发起对话',
        icon: 'none'
      });
      return;
    }

    // 直接跳转到AI对话页面，在那里进行流式加载
    wx.navigateTo({
      url: '/pages/aiDialog/aiDialog?type=generateMnemonic&content=' + encodeURIComponent(currentItem.content || '') + '&title=' + encodeURIComponent(currentItem.title || '') + '&hint=' + encodeURIComponent(currentItem.hint || '') + '&chatId=' + chatId + '&token=' + token + '&from=review'
    });
    this.hideAIPopup();
  },

  // 打开聊天历史（只展示历史，不触发生成）
  openChatHistory: function() {
    const app = getApp();
    const token = app && app.globalData ? app.globalData.token : null;
    const currentIndex = this.data.curIndex;
    const reviewList = this.data.reviewList || [];
    const currentItem = reviewList[currentIndex];

    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    // 取 chatId：优先从缓存 reviewQueue 获取当前项的 memoryItemId
    let chatId = '';
    try {
      const cachedQueue = wx.getStorageSync('reviewQueue') || null;
      if (cachedQueue && Array.isArray(cachedQueue.reviewList) && typeof cachedQueue.curIndex === 'number') {
        const queuedItem = cachedQueue.reviewList[cachedQueue.curIndex];
        if (queuedItem && queuedItem.memoryItemId) {
          chatId = String(queuedItem.memoryItemId);
        }
      }
    } catch (e) {
      console.warn('读取 reviewQueue 失败', e);
    }

    if (!chatId) {
      chatId = String(this.data.memoryItemId || currentItem && currentItem.memoryItemId || '');
    }

    if (!chatId) {
      wx.showToast({ title: '缺少 chatId，无法查看历史', icon: 'none' });
      return;
    }

    // 跳转到 aiDialog，交由 aiDialog 页面拉取并展示历史（type=history 表示只展示历史）
    wx.navigateTo({
      url: '/pages/aiDialog/aiDialog?type=history&chatId=' + encodeURIComponent(chatId) + '&token=' + encodeURIComponent(token) + '&from=review'
    });
    this.hideAIPopup();
  },

  // AI 功能：看不懂思密达
  onConfusedQuestion: function() {
    console.log('看不懂思密达功能');

    // 获取登录token
    const app = getApp();
    const token = app.globalData.token;

    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    // 获取chatId：从reviewQueue中获取当前memoryItemId
    let chatId = '';
    try {
      const cachedQueue = wx.getStorageSync('reviewQueue') || null;
      if (cachedQueue && Array.isArray(cachedQueue.reviewList) && typeof cachedQueue.curIndex === 'number') {
        const queuedItem = cachedQueue.reviewList[cachedQueue.curIndex];
        if (queuedItem && queuedItem.memoryItemId) {
          chatId = String(queuedItem.memoryItemId);
        }
      }
    } catch (e) {
      console.warn('读取 reviewQueue 失败', e);
    }

    // 兜底使用页面当前 memoryItemId
    if (!chatId) {
      chatId = String(this.data.memoryItemId || '');
    }

    if (!chatId) {
      wx.showToast({
        title: '缺少 chatId，无法发起对话',
        icon: 'none'
      });
      return;
    }

    // 先调用历史消息接口获取对话记录
    const that = this;
    wx.request({
      url: api.BASE_URL + '/chat/history/message/list',
      method: 'GET',
      header: {
        'satoken': token,
        'Content-Type': 'application/json'
      },
      data: {
        chatId: chatId,
        type: 0
      },
      success(res) {
        if (res.statusCode === 200 && Array.isArray(res.data)) {
          // 将历史消息转换为前端格式并传递给AI对话页面
          const historyMessages = res.data.map(item => {
            return {
              type: item.role === 'user' ? 'user' : 'ai',
              content: item.content || '',
              isStreaming: false
            };
          });

          // 将历史消息序列化为JSON字符串传递
          const historyMessagesStr = encodeURIComponent(JSON.stringify(historyMessages));

            // 跳转到AI对话页面，传递参数和历史消息
            wx.navigateTo({
              url: '/pages/aiDialog/aiDialog?type=confusedQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token + '&historyMessages=' + historyMessagesStr + '&from=review'
            });
        } else {
          // 没有历史消息或请求失败，直接跳转
            wx.navigateTo({
              url: '/pages/aiDialog/aiDialog?type=confusedQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token + '&from=review'
            });
        }
      },
      fail() {
        // 请求失败，直接跳转
            wx.navigateTo({
              url: '/pages/aiDialog/aiDialog?type=confusedQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token + '&from=review'
            });
      }
    });

    this.hideAIPopup();
  },

  // AI 功能：针对该内容提问
  onContentQuestion: function() {
    console.log('针对该内容提问功能');

    // 获取登录token
    const app = getApp();
    const token = app.globalData.token;

    if (!token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      return;
    }

    // 获取chatId：从reviewQueue中获取当前memoryItemId
    let chatId = '';
    try {
      const cachedQueue = wx.getStorageSync('reviewQueue') || null;
      if (cachedQueue && Array.isArray(cachedQueue.reviewList) && typeof cachedQueue.curIndex === 'number') {
        const queuedItem = cachedQueue.reviewList[cachedQueue.curIndex];
        if (queuedItem && queuedItem.memoryItemId) {
          chatId = String(queuedItem.memoryItemId);
        }
      }
    } catch (e) {
      console.warn('读取 reviewQueue 失败', e);
    }

    // 兜底使用页面当前 memoryItemId
    if (!chatId) {
      chatId = String(this.data.memoryItemId || '');
    }

    if (!chatId) {
      wx.showToast({
        title: '缺少 chatId，无法发起对话',
        icon: 'none'
      });
      return;
    }

    // 先调用历史消息接口获取对话记录
    const that = this;
    wx.request({
      url: api.BASE_URL + '/chat/history/message/list',
      method: 'GET',
      header: {
        'satoken': token,
        'Content-Type': 'application/json'
      },
      data: {
        chatId: chatId,
        type: 0
      },
      success(res) {
        if (res.statusCode === 200 && Array.isArray(res.data)) {
          // 将历史消息转换为前端格式并传递给AI对话页面
          const historyMessages = res.data.map(item => {
            return {
              type: item.role === 'user' ? 'user' : 'ai',
              content: item.content || '',
              isStreaming: false
            };
          });

          // 将历史消息序列化为JSON字符串传递
          const historyMessagesStr = encodeURIComponent(JSON.stringify(historyMessages));

          // 跳转到AI对话页面，传递参数和历史消息
          wx.navigateTo({
            url: '/pages/aiDialog/aiDialog?type=contentQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token + '&historyMessages=' + historyMessagesStr
          });
        } else {
          // 没有历史消息或请求失败，直接跳转
          wx.navigateTo({
            url: '/pages/aiDialog/aiDialog?type=contentQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token
          });
        }
      },
      fail() {
        // 请求失败，直接跳转
        wx.navigateTo({
          url: '/pages/aiDialog/aiDialog?type=contentQuestion&content=' + encodeURIComponent(that.data.reviewContent || '') + '&title=' + encodeURIComponent(that.data.reviewTitle || '') + '&chatId=' + chatId + '&token=' + token
        });
      }
    });

    this.hideAIPopup();
  },

  navigateToPlan: function() {
    // 使用 switchTab 跳转到 tabBar 中的计划页面
    wx.switchTab({
      url: '/pages/plan/plan'
    });
  }
})
