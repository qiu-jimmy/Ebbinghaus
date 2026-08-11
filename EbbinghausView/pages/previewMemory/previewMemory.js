/**
 * 预览记忆内容页面逻辑（可编辑模式）
 * 用于预览批量上传后解析出的记忆项，支持编辑
 */
const api = require('../../utils/api.js');
const md = require('../../utils/markdown.js');
Page({
  data: {
    navBarHeight: 0,
    statusBarHeight: 0,

    // 所有记忆项数据
    allItems: [],
    // 当前显示的索引
    currentIndex: 0,
    // 总数量
    totalCount: 0,

    // 当前显示的记忆项数据
    title: '',
    contentPrompt: '',
    contentModules: [],
    imageUrls: [], // 所有图片URL，用于预览
    images: [], // 图片列表（用于底部显示）

    // 分类选择相关
    showCategoryPopup: false,
    categoryList: [],
    selectedCategoryIndex: -1,
    selectedCategoryId: null,

    // 文本富文本编辑器
    showTextEditor: false,
    editorModuleIndex: -1
  },

  onLoad(options) {
    this.calculateNavBarHeight();

    // 从本地存储中获取记忆项数据
    if (options.storageKey) {
      try {
        const items = wx.getStorageSync(options.storageKey);
        // 获取数据后立即清除，避免占用存储空间
        wx.removeStorageSync(options.storageKey);
        
        if (Array.isArray(items) && items.length > 0) {
          this.setData({
            allItems: items,
            totalCount: items.length,
            currentIndex: 0
          });
          // 加载第一个记忆项
          this.loadCurrentItem(0);
        } else {
          wx.showToast({
            title: '没有可预览的内容',
            icon: 'none'
          });
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        }
      } catch (e) {
        console.error('读取记忆项数据失败', e);
        wx.showToast({
          title: '数据读取失败',
          icon: 'none'
        });
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      }
    } else {
      wx.showToast({
        title: '缺少预览数据',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  calculateNavBarHeight() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight || 20;
    const navBarHeight = 44;
    this.setData({ statusBarHeight, navBarHeight: statusBarHeight + navBarHeight });
  },

  /**
   * 加载指定索引的记忆项
   * @param {number} index 索引
   */
  loadCurrentItem(index) {
    if (index < 0 || index >= this.data.allItems.length) {
      return;
    }

    const item = this.data.allItems[index];
    
    // 解析内容模块
    const modules = this.parseContentModules(item.content || '');
    
    // 收集所有图片URL用于预览
    const imageUrls = [];
    modules.forEach(module => {
      if (module.type === 'image' && module.imageUrl) {
        imageUrls.push(module.imageUrl);
      }
    });

    this.setData({
      title: item.title || '',
      contentPrompt: item.hint || '',
      contentModules: modules,
      imageUrls: imageUrls,
      currentIndex: index
    });
  },

  /**
   * 解析内容模块（文本/图片）
   * 格式：文本或图片URL，用 /!& 分隔
   */
  parseContentModules(content) {
    if (!content || typeof content !== 'string' || content.trim() === '') {
      return [];
    }
    
    const arr = content.split('/!&');
    const list = [];
    let moduleId = Date.now();
    
    for (let i = 0; i < arr.length; i++) {
      const part = (arr[i] || '').trim();
      if (!part) continue;
      
      if (this.isImageUrl(part)) {
        list.push({ 
          id: moduleId++, 
          type: 'image', 
          imageUrl: part 
        });
      } else {
        // 修正编码并去除首行缩进字符（空格、制表符、全角空格等），避免显示时出现不需要的缩进
        const decodedText = this.decodePossibleUtf8(part);
        const normalizedText = decodedText.replace(/^[\s\u3000\t\v\f]+/, '');
        const safeSource = this.sanitizePreviewHtml(normalizedText);
        const previewHtml = this.buildPreviewHtml(safeSource);
        list.push({ 
          id: moduleId++, 
          type: 'text', 
          content: safeSource,
          html: previewHtml // 富文本预览，保留安全的内联样式
        });
      }
    }
    
    return list;
  },

  /**
   * 处理富文本预览内容，保留安全样式
   * 核心逻辑：保留后端生成的安全标签（span/u），转义用户输入的非法 < >
   */
  buildPreviewHtml(text) {
    if (!text || typeof text !== 'string') return '';
    // 统一使用安全净化处理，保留已知安全标签，转义其他 < >
    return this.sanitizeAndBuildHtml(text);
  },

  /**
   * 安全净化并构建 HTML
   * 保留：<span style='...'>、</span>、<u>、</u>、**粗体**、*斜体* 等
   * 转义：用户输入的 <String>、<column> 等非法标签
   */
  sanitizeAndBuildHtml(text) {
    if (!text || typeof text !== 'string') return '';

    // 1. 先移除危险标签和属性
    let result = text
      .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');

    // 2. 修正后端颜色格式（color:FF0000 → color:#FF0000）
    result = result.replace(/color\s*:\s*([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, 
      (match, hex) => `color:#${hex.toUpperCase()}`);

    // 3. 占位保护已知安全标签，避免被转义
    const placeholders = [];
    let placeholderIndex = 0;

    // 保护 <span style='...'> 开标签（只允许 style 属性）
    result = result.replace(/<span\s+style\s*=\s*(['"])((?:(?:color|font-size)\s*:\s*[^;'"]+;?\s*)+)\1\s*>/gi, 
      (match, quote, styleContent) => {
        const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
        // 净化 style 内容，只保留 color 和 font-size
        const safeStyle = this.sanitizeStyleAttr(styleContent);
        placeholders.push(safeStyle ? `<span style="${safeStyle}">` : '<span>');
        return token;
      });

    // 保护 </span> 闭标签
    result = result.replace(/<\/span>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('</span>');
      return token;
    });

    // 保护 <u> 和 </u> 标签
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

    // 保护 <strong>、</strong>、<em>、</em>（Markdown 转换后可能产生）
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

    // 保护 <br> 和 <br/>
    result = result.replace(/<br\s*\/?>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('<br/>');
      return token;
    });

    // 保护 <p> 和 </p>（微信编辑器组件自动生成的段落标签）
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

    // 4. 转义剩余的 < 和 >（用户输入的非法标签）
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
   * 净化 style 属性值，只保留 color 和 font-size
   */
  sanitizeStyleAttr(styleText) {
    if (!styleText) return '';
    const pairs = styleText.split(';').map(s => s.trim()).filter(Boolean);
    const safeStyles = [];
    for (const pair of pairs) {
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
          safeStyles.push(`color:${val}`);
        }
      } else if (key === 'font-size') {
        const m = val.match(/^(\d+(?:\.\d+)?)(px|pt)?$/i);
        if (m) {
          safeStyles.push(`font-size:${m[1]}${m[2] || 'pt'}`);
        }
      }
    }
    return safeStyles.join(';');
  },

  /**
   * 将可能被错误解码的 UTF-8 字符串恢复为正常中文
   */
  decodePossibleUtf8(text) {
    if (!text || typeof text !== 'string') return '';
    try {
      if (typeof escape === 'function') {
        const decoded = decodeURIComponent(escape(text));
        if (/[\u4e00-\u9fa5]/.test(decoded)) {
          return decoded;
        }
      }
    } catch (e) {
      // 忽略解码失败
    }
    return text;
  },

  /**
   * 仅保留安全的内联样式，移除危险标签和属性（保留用于其他场景）
   */
  sanitizePreviewHtml(text) {
    let result = text;
    result = result
      .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/color\s*:\s*([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (match, hex) => `color:#${hex.toUpperCase()}`)
      .replace(/font-size\s*:\s*(\d+)\s*pt/gi, (match, size) => `font-size:${size}pt`);
    return result;
  },

  /**
   * 判断字符串中是否包含 HTML 标签（保留用于其他场景）
   */
  containsHtmlTag(text) {
    if (!text || typeof text !== 'string') return false;
    return /<\s*\/?\s*[a-z][^>]*>/i.test(text);
  },

  /**
   * 判断是否图片URL
   */
  isImageUrl(str) {
    if (!str || typeof str !== 'string') return false;
    const isHttp = str.startsWith('http://') || str.startsWith('https://');
    return isHttp;
  },

  /**
   * 保存当前记忆项到 allItems 数组
   */
  saveCurrentItemToArray() {
    const index = this.data.currentIndex;
    if (index < 0 || index >= this.data.allItems.length) {
      return;
    }

    // 构建内容字符串
    const contentParts = [];
    for (let i = 0; i < this.data.contentModules.length; i++) {
      const module = this.data.contentModules[i];
      if (module.type === 'text') {
        if (module.content && module.content.trim()) {
          const safeText = this.sanitizePreviewHtml(module.content.trim());
          contentParts.push(safeText);
        }
      } else if (module.type === 'image') {
        if (module.imageUrl) {
          contentParts.push(module.imageUrl);
        }
      }
    }
    const content = contentParts.join('/!&');

    // 更新 allItems 数组中的对应项
    const allItems = this.data.allItems;
    allItems[index] = {
      ...allItems[index],
      title: this.data.title || '',
      hint: this.data.contentPrompt || '',
      content: content
    };
    this.setData({ allItems });
  },

  /**
   * 上一个记忆项（切换前保存当前项）
   */
  prevItem() {
    // 先保存当前项
    this.saveCurrentItemToArray();
    
    const newIndex = this.data.currentIndex - 1;
    if (newIndex >= 0) {
      this.loadCurrentItem(newIndex);
    }
  },

  /**
   * 下一个记忆项（切换前保存当前项）
   */
  nextItem() {
    // 先保存当前项
    this.saveCurrentItemToArray();
    
    const newIndex = this.data.currentIndex + 1;
    if (newIndex < this.data.totalCount) {
      this.loadCurrentItem(newIndex);
    }
  },

  /**
   * 预览图片
   */
  previewImage(e) {
    const currentUrl = e.currentTarget.dataset.url;
    const urls = e.currentTarget.dataset.urls || this.data.imageUrls;
    wx.previewImage({
      current: currentUrl,
      urls: urls
    });
  },

  /**
   * 返回
   */
  goBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/plan/plan' });
      }
    });
  },

  /**
   * 输入处理方法
   */
  onTitleInput(e) {
    this.setData({ title: e.detail.value });
  },

  onContentPromptInput(e) {
    this.setData({ contentPrompt: e.detail.value });
  },

  /**
   * 文本模块富文本编辑（使用内置 editor 组件）
   */
  onEditorReady() {
    wx.createSelectorQuery()
      .in(this)
      .select('#moduleEditor')
      .context(res => {
        if (!res || !res.context) return;
        this.editorCtx = res.context;
        if (this.pendingEditorHtml !== undefined) {
          this.editorCtx.setContents({ html: this.pendingEditorHtml });
          this.pendingEditorHtml = undefined;
        }
      })
      .exec();
  },

  openModuleEditor(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    this.openEditorByIndex(index);
  },

  openEditorByIndex(index) {
    if (index < 0 || index >= this.data.contentModules.length) return;
    const module = this.data.contentModules[index];
    if (!module || module.type !== 'text') return;
    const html = module.html || module.content || '';
    this.setData({ showTextEditor: true, editorModuleIndex: index });
    if (this.editorCtx) {
      this.editorCtx.setContents({ html });
    } else {
      this.pendingEditorHtml = html;
    }
  },

  confirmModuleEditor() {
    if (!this.editorCtx) {
      wx.showToast({ title: '编辑器尚未就绪', icon: 'none' });
      return;
    }
    const index = this.data.editorModuleIndex;
    if (index < 0 || index >= this.data.contentModules.length) {
      this.closeTextEditor();
      return;
    }
    this.editorCtx.getContents({
      success: res => {
        const html = res.html || '';
        const safeHtml = this.buildPreviewHtml(html);
        const modules = this.data.contentModules;
        modules[index].content = safeHtml;
        modules[index].html = safeHtml;
        this.setData({ contentModules: modules }, () => {
          wx.showToast({ title: '已保存', icon: 'success' });
        });
        this.closeTextEditor();
      },
      fail: () => {
        wx.showToast({ title: '获取内容失败', icon: 'none' });
      }
    });
  },

  closeTextEditor() {
    this.setData({ showTextEditor: false, editorModuleIndex: -1 });
    // editor 组件被 wx:if 销毁后，上一次的上下文已无效，需要重置
    this.editorCtx = null;
  },

  preventEditorClose() {}, // 占位防止事件冒泡

  /**
   * 模块操作方法
   */
  addModule() {
    const contentModules = this.data.contentModules;
    contentModules.push({ id: Date.now(), type: 'text', content: '', html: '' });
    const newIndex = contentModules.length - 1;
    this.setData({ contentModules }, () => {
      this.openEditorByIndex(newIndex);
    });
  },

  moveModuleUp(e) {
    const index = e.currentTarget.dataset.index;
    if (index === 0) return;
    const modules = this.data.contentModules;
    const temp = modules[index];
    modules[index] = modules[index - 1];
    modules[index - 1] = temp;
    this.setData({ contentModules: modules });
    // 更新图片URL列表
    this.updateImageUrls();
  },

  moveModuleDown(e) {
    const index = e.currentTarget.dataset.index;
    const modules = this.data.contentModules;
    if (index === modules.length - 1) return;
    const temp = modules[index];
    modules[index] = modules[index + 1];
    modules[index + 1] = temp;
    this.setData({ contentModules: modules });
    // 更新图片URL列表
    this.updateImageUrls();
  },

  deleteModule(e) {
    const index = e.currentTarget.dataset.index;
    const modules = this.data.contentModules;
    modules.splice(index, 1);
    this.setData({ contentModules: modules });
    // 更新图片URL列表
    this.updateImageUrls();
  },

  /**
   * 更新图片URL列表
   */
  updateImageUrls() {
    const imageUrls = [];
    this.data.contentModules.forEach(module => {
      if (module.type === 'image' && module.imageUrl) {
        imageUrls.push(module.imageUrl);
      }
    });
    this.setData({ imageUrls });
  },

  /**
   * 图片操作方法
   */
  addImage() {
    const that = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed', 'original'],
      sourceType: ['album', 'camera'],
      success(res) {
        const imagePath = res.tempFilePaths[0];
        
        const userInfo = wx.getStorageSync('userInfo');
        const token = userInfo ? userInfo.token : null;
        if (!token) {
          wx.showToast({ title: '请先登录', icon: 'none' });
          return;
        }
        
        wx.showLoading({ title: '上传图片中...', mask: true });
        
        wx.getImageInfo({
          src: imagePath,
          success(info) {
            that.uploadImageToAliyun(imagePath, token)
              .then(imageUrl => {
                wx.hideLoading();
                const contentModules = that.data.contentModules;
                let lastModule = null;
                if (contentModules.length === 0) {
                  lastModule = {
                    id: Date.now(),
                    type: 'image',
                    imageUrl: imageUrl,
                    imageWidth: info.width,
                    imageHeight: info.height
                  };
                  contentModules.push(lastModule);
                } else {
                  const lastIndex = contentModules.length - 1;
                  lastModule = contentModules[lastIndex];
                  if (lastModule.type === 'text') {
                    lastModule = {
                      id: Date.now(),
                      type: 'image',
                      imageUrl: imageUrl,
                      imageWidth: info.width,
                      imageHeight: info.height
                    };
                    contentModules.push(lastModule);
                  } else if (lastModule.type === 'image') {
                    lastModule.imageUrl = imageUrl;
                    lastModule.imageWidth = info.width;
                    lastModule.imageHeight = info.height;
                  }
                }
                that.setData({ contentModules });
                that.updateImageUrls();
                wx.showToast({ title: '图片已上传', icon: 'success' });
              })
              .catch(err => {
                wx.hideLoading();
                console.error('图片上传失败', err);
                wx.showToast({ title: '图片上传失败', icon: 'none' });
              });
          },
          fail(err) {
            wx.hideLoading();
            console.error('获取图片信息失败', err);
            wx.showToast({ title: '获取图片信息失败', icon: 'none' });
          }
        });
      }
    });
  },

  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    this.setData({ images });
  },

  /**
   * 判断是否临时图片路径
   */
  isTemporaryImagePath(path) {
    if (!path || typeof path !== 'string') return false;
    const lower = path.toLowerCase();
    return lower.startsWith('wxfile://') || 
           lower.startsWith('file://') || 
           lower.startsWith('http://tmp/') || 
           lower.includes('127.0.0.1') || 
           lower.includes('/__tmp__/');
  },

  /**
   * 上传图片到阿里云
   */
  uploadImageToAliyun(imagePath, token) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: api.BASE_URL + '/user/uploadImage',
        filePath: imagePath,
        name: 'file',
        header: { 'satoken': token },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 1 && data.data) {
              resolve(data.data);
            } else {
              reject(new Error(data.msg || '图片上传失败'));
            }
          } catch (e) {
            reject(new Error('解析响应失败'));
          }
        },
        fail: reject
      });
    });
  },



  /**
   * 页面卸载时保存当前项
   */
  onUnload() {
    // 保存当前编辑的记忆项
    this.saveCurrentItemToArray();
  },

  /**
   * 点击确定上传按钮
   */
  async onUploadTap() {
    // 先保存当前项（确保当前编辑的内容已保存）
    this.saveCurrentItemToArray();
    
    // 检查是否有记忆项
    if (!this.data.allItems || this.data.allItems.length === 0) {
      wx.showToast({
        title: '没有可上传的内容',
        icon: 'none'
      });
      return;
    }

    // 验证所有记忆项的基本信息
    const allItems = this.data.allItems;
    for (let i = 0; i < allItems.length; i++) {
      const item = allItems[i];
      if (!item.title || item.title.trim() === '') {
        wx.showToast({
          title: `第${i + 1}项缺少标题`,
          icon: 'none',
          duration: 2000
        });
        return;
      }
      if (!item.hint || item.hint.trim() === '') {
        wx.showToast({
          title: `第${i + 1}项缺少提示词`,
          icon: 'none',
          duration: 2000
        });
        return;
      }
      if (!item.content || item.content.trim() === '') {
        wx.showToast({
          title: `第${i + 1}项缺少内容`,
          icon: 'none',
          duration: 2000
        });
        return;
      }
    }

    // 显示分类选择弹出框
    this.setData({ showCategoryPopup: true });
    
    // 如果还没有加载分类列表，则加载
    if (this.data.categoryList.length === 0) {
      this.loadCategoryList();
    }
  },

  /**
   * 关闭分类选择弹出框
   */
  closeCategoryPopup() {
    this.setData({ showCategoryPopup: false });
  },

  /**
   * 阻止弹窗冒泡关闭
   */
  preventClose() {},

  /**
   * 分类选项点击
   */
  onCategoryOptionTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    const categoryId = e.currentTarget.dataset.id;
    if (Number.isNaN(index)) {
      return;
    }
    this.setData({ 
      selectedCategoryIndex: index,
      selectedCategoryId: categoryId
    });
  },

  /**
   * 确认选择分类并上传
   */
  async confirmCategory() {
    const { selectedCategoryIndex, categoryList, allItems } = this.data;
    
    if (selectedCategoryIndex < 0 || selectedCategoryIndex >= categoryList.length) {
      wx.showToast({
        title: '请选择分类',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    const selectedCategory = categoryList[selectedCategoryIndex];
    if (!selectedCategory || !selectedCategory.id) {
      wx.showToast({
        title: '分类信息无效',
        icon: 'none',
        duration: 2000
      });
      return;
    }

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

    // 先保存所有项（确保所有图片都已上传）
    wx.showLoading({ title: '准备上传...', mask: true });
    
    try {
      const processedItems = [];
      for (let i = 0; i < allItems.length; i++) {
        const item = allItems[i];
        const contentParts = [];
        
        if (item.content) {
          const parts = item.content.split('/!&');
          for (let j = 0; j < parts.length; j++) {
            const part = parts[j].trim();
            if (part) {
              if (this.isTemporaryImagePath(part)) {
                try {
                  const imageUrl = await this.uploadImageToAliyun(part, token);
                  contentParts.push(imageUrl);
                } catch (uploadErr) {
                  console.error('临时图片上传失败，可能已过期:', uploadErr);
                }
              } else {
                contentParts.push(part);
              }
            }
          }
        }
        
        processedItems.push({
          title: item.title || '',
          categoryId: selectedCategory.id,
          content: contentParts.join('/!&'),
          hint: item.hint || ''
        });
      }

      // 发送批量上传请求
      wx.request({
        url: `${api.BASE_URL}/memoryItems/batchAddMemoryItems`,
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'satoken': token
        },
        data: processedItems,
        success: (res) => {
          const body = typeof res.data === 'string' ? (() => {
            try {
              return JSON.parse(res.data);
            } catch (e) {
              return {};
            }
          })() : (res.data || {});

          if (res.statusCode === 200 && body.code === 1) {
            wx.showToast({
              title: '上传成功',
              icon: 'success',
              duration: 2000
            });
            this.setData({ showCategoryPopup: false });
            // 延迟返回上一页
            setTimeout(() => {
              wx.navigateBack();
            }, 2000);
          } else {
            const msg = body.msg || body.message || '上传失败';
            wx.showToast({
              title: msg,
              icon: 'none',
              duration: 2000
            });
          }
        },
        fail: () => {
          wx.showToast({
            title: '网络请求失败',
            icon: 'none',
            duration: 2000
          });
        },
        complete: () => {
          wx.hideLoading();
        }
      });
    } catch (e) {
      wx.hideLoading();
      console.error('上传失败', e);
      wx.showToast({
        title: '上传失败：' + (e.message || '未知错误'),
        icon: 'none',
        duration: 2000
      });
    }
  },

  /**
   * 加载分类列表
   */
  loadCategoryList() {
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
    
    // 向后端发送请求获取分类列表
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getCategoryList',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token
      },
      success: (res) => {
        if (res.statusCode === 200) {
          let categoryList = [];
          
          // 兼容不同的返回格式
          if (res.data.code === 1 && res.data.data) {
            categoryList = res.data.data;
          } else if (Array.isArray(res.data)) {
            categoryList = res.data;
          }
          
          // 更新页面数据
          that.setData({
            categoryList: categoryList
          });
        } else {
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
  }
});

