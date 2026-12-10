/**
 * 任务详情页面逻辑
 * 严格按照Figma设计稿实现
 * 版本: v2.0 - 已修复 loadTaskDetail 调用问题
 */
const api = require('../../utils/api.js');
const md = require('../../utils/markdown.js');

Page({
  data: {
    // 导航栏高度（状态栏+导航栏）
    navBarHeight: 0,
    statusBarHeight: 0,

    // 任务数据
    title: '', // 标题（需要从列表页面传递）
    reviewCount: 0, // 已复习次数（需要从列表页面传递）
    currentProgress: 0, // 当前进度（需要从列表页面传递）
    totalProgress: 0, // 总进度（需要从列表页面传递）
    createdDate: '', // 收录日期（需要从列表页面传递）
    contentHint: '', // 内容提示词
    
    // 记忆内容卡片列表
    contentCards: [],
    
    // 进度条高度（根据进度计算）
    progressBarHeight: 38,
    
    // 记忆项ID
    memoryItemId: null,
    
    // 所有图片URL列表（用于预览）
    imageUrls: [],
    
    // 临时存储待加载的记忆项ID（用于延迟加载）
    _pendingMemoryItemId: null,

    // 是否显示操作菜单
    showOperateMenu: false,

    // 任务状态：0-暂停复习，1-正常复习
    status: 1,

    // 是否从分类详情页面跳转而来（如果是，则隐藏操作菜单）
    fromCategoryDetail: false
  },

  onLoad(options) {
    console.log('========================================');
    console.log('taskDetail页面onLoad，接收到的参数:', options);
    console.log('========================================');
    
    // 获取系统信息，计算导航栏高度
    this.calculateNavBarHeight();
    
    // 接收传递的参数（兼容多种参数名）
    const memoryItemIdStr = options.memoryItemId || options.taskId || options.id;
    // 保持 memoryItemId 为字符串格式，避免大整数精度丢失
    // 因为 memoryItemId 可能是很大的 Long 类型数值
    const memoryItemId = memoryItemIdStr ? String(memoryItemIdStr) : null;
    const title = options.title ? decodeURIComponent(options.title) : '';
    const reviewCount = parseInt(options.reviewCount) || 0;
    const currentProgress = parseInt(options.currentProgress) || 0;
    const totalProgress = parseInt(options.totalProgress) || 0;
    const createdDate = options.createdDate || '';
    const status = options.status !== undefined ? parseInt(options.status) : 1; // 状态：0-暂停复习，1-正常复习
    const fromCategoryDetail = options.fromCategoryDetail === '1' || options.fromCategoryDetail === 'true';

    console.log('解析后的参数:');
    console.log('- memoryItemId (原始):', memoryItemIdStr);
    console.log('- memoryItemId (字符串):', memoryItemId);
    console.log('- title:', title);
    console.log('- reviewCount:', reviewCount);
    console.log('- currentProgress:', currentProgress);
    console.log('- totalProgress:', totalProgress);
    console.log('- createdDate:', createdDate);
    console.log('- status:', status);
    console.log('- fromCategoryDetail:', fromCategoryDetail);

    this.setData({
      memoryItemId: memoryItemId,
      title: title || '任务详情',
      reviewCount: reviewCount,
      currentProgress: currentProgress,
      totalProgress: totalProgress,
      createdDate: createdDate,
      status: status,
      fromCategoryDetail: fromCategoryDetail
    });
    
    // 根据进度计算进度条高度
    this.calculateProgressBarHeight();
    
    // 保存 memoryItemId 到 data 中，待 onReady 时调用
    if (memoryItemId) {
      this.setData({
        _pendingMemoryItemId: memoryItemId
      });
    } else {
      console.error('没有记忆项ID，无法加载详情');
      wx.showToast({
        title: '当前记忆内容异常',
        icon: 'none',
        duration: 2000
      });
    }
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {
    console.log('========================================');
    console.log('onReady 生命周期执行 - 新版本代码');
    console.log('========================================');
    
    // 页面渲染完成后，加载任务详情
    const memoryItemId = this.data._pendingMemoryItemId;
    console.log('_pendingMemoryItemId:', memoryItemId);
    
    if (memoryItemId) {
      console.log('onReady: 准备调用loadTaskDetail方法，memoryItemId:', memoryItemId);
      console.log('loadTaskDetail方法类型:', typeof this.loadTaskDetail);
      
      if (typeof this.loadTaskDetail === 'function') {
        console.log('onReady: 调用loadTaskDetail方法');
        this.loadTaskDetail(memoryItemId);
      } else {
        console.error('错误: loadTaskDetail 不是函数！', this.loadTaskDetail);
      }
      
      // 清除临时数据
      this.setData({
        _pendingMemoryItemId: null
      });
    } else {
      console.warn('警告: 没有待加载的记忆项ID');
    }
  },

  /**
   * 切换操作菜单显示/隐藏
   */
  toggleOperateMenu() {
    this.setData({
      showOperateMenu: !this.data.showOperateMenu
    });
  },

  /** 关闭操作菜单 */
  hideOperateMenu() {
    if (this.data.showOperateMenu) {
      this.setData({ showOperateMenu: false });
    }
  },

  /** 编辑 */
  onEdit() {
    this.hideOperateMenu();
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined') {
      wx.showToast({ title: '当前记忆内容异常', icon: 'none' });
      return;
    }
    // 跳转到编辑页面并携带现有标题（作为回填兜底）
    wx.navigateTo({
      url: `/pages/editMemory/editMemory?memoryItemId=${memoryItemId}&title=${encodeURIComponent(this.data.title || '')}`
    });
  },

  /** 停止复习/开启复习 */
  onStopReview() {
    this.hideOperateMenu();
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined') {
      wx.showToast({ title: '当前记忆内容异常', icon: 'none' });
      return;
    }

    // 获取登录token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    // 根据当前状态决定要设置的新状态
    // status: 0-暂停复习，1-正常复习
    const currentStatus = this.data.status;
    const newStatus = currentStatus === 1 ? 0 : 1; // 如果当前是1（正常复习），则改为0（暂停复习）；如果当前是0（暂停复习），则改为1（正常复习）
    const statusText = newStatus === 1 ? '已开启复习' : '已停止复习'; // 提示文本

    wx.showLoading({ title: '处理中...', mask: true });

    // 按后端接口要求：GET方式，参数通过URL传递
    const url = api.BASE_URL + `/ebbinghausPlans/changeStatus?memoryItemId=${memoryItemId}&status=${newStatus}`;
    wx.request({
      url: url,
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (resp) => {
        wx.hideLoading();
        if (resp.statusCode === 200 && resp.data && resp.data.code === 1) {
          // 更新页面状态
          this.setData({
            status: newStatus
          });
          wx.showToast({ title: statusText, icon: 'success' });
        } else {
          const msg = (resp.data && resp.data.msg) ? resp.data.msg : '操作失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('修改复习状态请求失败:', err);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  /** 删除 */
  onDelete() {
    this.hideOperateMenu();
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemId = String(this.data.memoryItemId || '');
    if (!memoryItemId || memoryItemId === 'null' || memoryItemId === 'undefined') {
      wx.showToast({ title: '当前记忆内容异常', icon: 'none' });
      return;
    }

    this._pendingDeleteItemId = memoryItemId;
    this.setData({ deleteModalVisible: true });
  },

  onDeleteModalCancel() {
    this._pendingDeleteItemId = null;
    this.setData({ deleteModalVisible: false });
  },

  onDeleteModalConfirm() {
    const memoryItemId = this._pendingDeleteItemId;
    this._pendingDeleteItemId = null;
    this.setData({ deleteModalVisible: false });
    if (!memoryItemId) return;

    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '删除中...', mask: true });

    const url = api.BASE_URL + `/memoryItems/deleteMemoryItem?memoryItemId=${memoryItemId}`;
    wx.request({
      url: url,
      method: 'DELETE',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (resp) => {
        wx.hideLoading();
        if (resp.statusCode === 200 && resp.data && resp.data.code === 1) {
          wx.showToast({ title: '删除成功', icon: 'success', duration: 1200 });
          setTimeout(() => {
            wx.navigateBack();
          }, 1200);
        } else {
          const msg = (resp.data && resp.data.msg) ? resp.data.msg : '删除失败';
          wx.showToast({ title: msg, icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('删除请求失败:', err);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  /**
   * 计算导航栏高度
   */
  calculateNavBarHeight() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight || 20; // 状态栏高度
    const navBarHeight = 44; // 导航栏高度（固定值）
    
    this.setData({
      statusBarHeight: statusBarHeight,
      navBarHeight: statusBarHeight + navBarHeight
    });
  },

  /**
   * 根据进度计算进度条高度
   */
  calculateProgressBarHeight() {
    // 避免除以0的错误
    if (this.data.totalProgress === 0) {
      this.setData({
        progressBarHeight: 0
      });
      return;
    }
    const progress = this.data.currentProgress / this.data.totalProgress;
    // 最大高度38rpx，最小可以根据进度调整
    const height = Math.max(10, 38 * progress);
    this.setData({
      progressBarHeight: height
    });
  },

  /**
   * 返回上一页
   */
  goBack() {
    wx.navigateBack({
      fail: () => {
        // 如果返回失败，跳转到计划页面
        wx.switchTab({
          url: '/pages/plan/plan'
        });
      }
    });
  },

  /**
   * 加载任务详情
   * @param {number} memoryItemId 记忆项ID
   */
  loadTaskDetail(memoryItemId) {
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
    
    console.log('========================================');
    console.log('loadTaskDetail方法开始执行');
    console.log('========================================');
    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemIdStr = String(memoryItemId || '');
    console.log('记忆项ID:', memoryItemIdStr);
    console.log('记忆项ID类型:', typeof memoryItemIdStr);
    
    // 修改为JSON请求体方式传递参数
    console.log('请求URL:', api.BASE_URL + '/memoryItems/getMemoryDetailsItem');
    console.log('请求方法: POST');
    console.log('请求体数据:', { memoryItemId: memoryItemIdStr });

    // 向后端发送请求获取记忆内容详情
    wx.request({
      url: api.BASE_URL + '/memoryItems/getMemoryDetailsItem',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      // 使用JSON请求体传递参数
      data: { memoryItemId: memoryItemIdStr },
      success: (res) => {
        wx.hideLoading();
        console.log('获取记忆内容详情响应:', res);
        
        if (res.statusCode === 200) {
          if (res.data && res.data.code === 1 && res.data.data) {
            const memoryItemVO = res.data.data;
            console.log('获取到的数据:', memoryItemVO);
            
            // 处理提示词
            const hint = memoryItemVO.hint || '';
            
            // 处理记忆内容，按 /!& 分隔
            const content = memoryItemVO.content || '';
            const contentModules = that.parseContentModules(content);
            
            console.log('解析后的内容模块:', contentModules);
            
            // 计算所有图片URL列表
            const imageUrls = [];
            for (let i = 0; i < contentModules.length; i++) {
              if (contentModules[i].type === 'image') {
                imageUrls.push(contentModules[i].imageUrl);
              }
            }
            
            // 更新页面数据
            that.setData({
              contentHint: hint,
              contentCards: contentModules,
              imageUrls: imageUrls
            });
            
          } else {
            console.error('获取详情失败:', res.data);
            wx.showToast({
              title: res.data.msg || '获取详情失败',
              icon: 'none',
              duration: 2000
            });
          }
        } else {
          console.error('请求失败:', res);
          wx.showToast({
            title: '请求失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('请求错误:', err);
        wx.showToast({
          title: '网络错误',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 解析内容模块
   * @param {string} content 内容字符串，用 /!& 分隔
   * @returns {Array} 解析后的模块数组
   */
  parseContentModules(content) {
    // 保底：空内容返回空数组
    if (!content || typeof content !== 'string' || content.trim() === '') {
      return [];
    }

    const parts = content.split('/!&');
    const contentCards = [];

    for (let i = 0; i < parts.length; i++) {
      const partRaw = (parts[i] || '').trim();
      if (!partRaw) continue;

      // 图片模块
      if (this.isImageUrl(partRaw)) {
        contentCards.push({
          type: 'image',
          imageUrl: partRaw
        });
        continue;
      }

      // 文本模块：兼容后端可能的错误编码，先处理 HTML 实体（如 &nbsp;）
      const decoded = this.decodePossibleUtf8(partRaw);
      let normalized = decoded.replace(/^[\s\u3000\t\v\f]+/, '');
      // 将常见的 HTML 实体转为正常空格，避免显示为实体
      normalized = normalized.replace(/&nbsp;/gi, ' ');

      // 如果包含明显的 HTML 标签（如 <p>、<br>），认为这是后端返回的 HTML 片段，
      // 直接对该 HTML 片段进行净化并生成最终 HTML；否则按 Markdown 解析。
      const containsHtmlTag = /<[^>]+>/.test(normalized);
      let safeHtml = '';
      if (containsHtmlTag) {
        // 直接将后端 HTML 片段净化并构建为 rich-text 可用的安全 HTML
        safeHtml = this.buildPreviewHtml(normalized);
      } else {
        const markdownHtml = md.markdownToHtml(normalized);
        safeHtml = this.buildPreviewHtml(markdownHtml);
      }

      contentCards.push({
        type: 'text',
        content: normalized,
        html: safeHtml
      });
    }

    return contentCards;
  },

  /**
   * 尝试对可能被错误编码的 UTF-8 字符串进行解码（与 editMemory 保持一致）
   */
  decodePossibleUtf8(str) {
    if (!str || typeof str !== 'string') return str;
    try {
      const decoded = decodeURIComponent(escape(str));
      if (decoded && decoded !== str) return decoded;
    } catch (e) {}
    return str;
  },

  /**
   * 对富文本/HTML 进行初步净化，去除危险标签与事件处理器
   * 保留少量允许的内联标签（span/u/strong/em/br/p 等），并使用后续方法恢复允许标签
   */
  sanitizePreviewHtml(text) {
    if (!text || typeof text !== 'string') return '';
    return text
      .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');
  },

  /**
   * 将已经净化的 Markdown->HTML 结果进一步处理为 rich-text 可安全渲染的 HTML
   * 逻辑与 `pages/editMemory/editMemory.js` 的 sanitizeAndBuildHtml 保持一致性
   */
  buildPreviewHtml(text) {
    if (!text || typeof text !== 'string') return '';
    return this.sanitizeAndBuildHtml(text);
  },

  /**
   * 净化并构建 HTML，保护允许的标签（span style / u / strong / em / br / p 等）
   * 其它非法标签被转义，保证 rich-text 不会把前端标签原文展示为文本
   */
  sanitizeAndBuildHtml(text) {
    if (!text || typeof text !== 'string') return '';

    // 1. 移除危险标签、属性
    let result = text
      .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');

    // 2. 修正后端颜色格式 color:FF0000 -> color:#FF0000
    result = result.replace(/color\s*:\s*([0-9a-fA-F]{6})(?![0-9a-fA-F])/g,
      (match, hex) => `color:#${hex.toUpperCase()}`);

    // 3. 保护允许标签为占位，后面统一恢复
    const placeholders = [];
    let placeholderIndex = 0;

    // 保护 <span style='...'>
    result = result.replace(/<span\s+style\s*=\s*(['"])((?:(?:color|font-size)\s*:\s*[^;'"]+;?\s*)+)\1\s*>/gi,
      (match, quote, styleContent) => {
        const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
        const safeStyle = this.sanitizeStyleAttr(styleContent);
        placeholders.push(safeStyle ? `<span style="${safeStyle}">` : '<span>');
        return token;
      });

    // 保护 </span>
    result = result.replace(/<\/span>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('</span>');
      return token;
    });

    // 保护 <u> 和 </u>
    result = result.replace(/<u>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('<u>');
      return token;
    });
    result = result.replace(/<\/u>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('</u>');
      return token;
    });

    // 保护 <strong>/<em>/<b>/<i>
    result = result.replace(/<(strong|em|b|i)>/gi, (match, tag) => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push(`<${tag.toLowerCase()}>`);
      return token;
    });
    result = result.replace(/<\/(strong|em|b|i)>/gi, (match, tag) => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push(`</${tag.toLowerCase()}>`);
      return token;
    });

    // 保护 <br>
    result = result.replace(/<br\s*\/?>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('<br/>');
      return token;
    });

    // 保护 <p> 和 </p>
    result = result.replace(/<p>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('<p>');
      return token;
    });
    result = result.replace(/<\/p>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('</p>');
      return token;
    });

    // 4. 转义剩余 < 和 >
    result = result.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // 5. 恢复安全标签
    result = result.replace(/\[\[__SAFE_TAG_(\d+)__]]/g, (match, idx) => {
      return placeholders[parseInt(idx, 10)] || '';
    });

    // 6. 处理 Markdown 格式（粗体、斜体）
    result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    result = result.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

    // 7. 换行处理
    result = result.replace(/\n/g, '<br/>');

    return result;
  },

  /**
   * 仅保留 style 属性中的 color 与 font-size，两项都经过净化
   */
  sanitizeStyleAttr(styleContent) {
    if (!styleContent || typeof styleContent !== 'string') return '';
    const allowedProps = [];
    const colorMatch = styleContent.match(/color\s*:\s*([^;'"]+)/i);
    if (colorMatch) {
      let colorValue = colorMatch[1].trim();
      if (/^[0-9a-fA-F]{6}$/.test(colorValue)) {
        colorValue = '#' + colorValue.toUpperCase();
      }
      allowedProps.push(`color:${colorValue}`);
    }
    const fontSizeMatch = styleContent.match(/font-size\s*:\s*([^;'"]+)/i);
    if (fontSizeMatch) {
      allowedProps.push(`font-size:${fontSizeMatch[1].trim()}`);
    }
    return allowedProps.join(';');
  },

  /**
   * 判断字符串是否是图片URL
   * @param {string} str 待判断的字符串
   * @returns {boolean} 是否是图片URL
   */
  isImageUrl(str) {
    if (!str || typeof str !== 'string') {
      return false;
    }
    
    // 检查是否以 http:// 或 https:// 开头
    const isHttpUrl = str.startsWith('http://') || str.startsWith('https://');
    
    if (!isHttpUrl) {
      return false;
    }
    
    // 检查是否是图片格式（可选，根据实际需求）
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];
    const lowerStr = str.toLowerCase();
    const hasImageExtension = imageExtensions.some(ext => lowerStr.includes(ext));
    
    // 如果是http/https链接，就认为是图片（即使没有明确的图片扩展名）
    return true;
  },

  /**
   * 预览图片
   */
  previewImage(e) {
    const currentUrl = e.currentTarget.dataset.url;
    const urls = e.currentTarget.dataset.urls || [];
    wx.previewImage({
      current: currentUrl,
      urls: urls.length > 0 ? urls : [currentUrl]
    });
  },

  /**
   * 处理右侧三个点菜单点击
   */
  onMenuClick() {
    // 这里可以显示菜单选项，如编辑、删除等
    // 暂时不实现具体功能，仅完成页面布局
  }
});

