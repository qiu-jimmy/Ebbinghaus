/**
 * 编辑记忆内容页面逻辑（完全仿照 addMemory）
 */
const api = require('../../utils/api.js');
const { markdownToHtml } = require('../../utils/markdown.js');
Page({
  data: {
    navBarHeight: 0,
    statusBarHeight: 0,

    // 表单数据
    title: '',
    contentPrompt: '',
    startDate: '',
    selectedCurve: '',
    contentModules: [],
    images: [],

    // 下拉选择器相关
    showDatePicker: false,
    showCurvePicker: false,
    selectedCurveIndex: 0,
    curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
    curveListFull: [],

    // 分类、记忆项ID（从上一个页面传递）
    categoryId: null,
    memoryItemId: null,

    // 标记是否来源于内容管理页面
    fromContentManage: false,

    // 富文本编辑器相关
    showTextEditor: false,
    editorModuleIndex: -1
  },

  // 编辑器上下文
  editorCtx: null,
  pendingEditorHtml: undefined,

  onLoad(options) {
    console.log('editMemory onLoad options:', options);
    const fromContentManage = options.fromContentManage === '1' || options.fromContentManage === 'true';
    if (fromContentManage) {
      this.setData({ fromContentManage: true });
    }
    if (options.categoryId) {
      this.setData({ categoryId: decodeURIComponent(options.categoryId) });
    }
    if (options.memoryItemId) {
      const decodedMemoryItemId = decodeURIComponent(options.memoryItemId);
      console.log('解码后的memoryItemId:', decodedMemoryItemId);
      this.setData({ memoryItemId: decodedMemoryItemId });
    }
    // 兜底：若路由携带标题，先行回填，等待接口覆盖
    if (options.title) {
      this.setData({ title: decodeURIComponent(options.title) });
    }

    this.calculateNavBarHeight();

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    this.setData({ startDate: `${year}-${month}-${day}` });

    if (!fromContentManage) {
      this.loadCurves();
    }
    // 进入页面后加载详情，填充到编辑表单
    if (this.data.memoryItemId) {
      this.loadMemoryDetail(this.data.memoryItemId);
    }
  },

  calculateNavBarHeight() {
    const systemInfo = wx.getSystemInfoSync();
    const statusBarHeight = systemInfo.statusBarHeight || 20;
    const navBarHeight = 44;
    this.setData({ statusBarHeight, navBarHeight: statusBarHeight + navBarHeight });
  },

  /**
   * 加载记忆项详情，填充编辑表单
   */
  loadMemoryDetail(memoryItemId) {
    console.log('loadMemoryDetail called with:', memoryItemId);
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    // 确保 memoryItemId 是字符串格式，避免大整数精度丢失
    const memoryItemIdStr = String(memoryItemId || '');
    console.log('发送请求的memoryItemId:', memoryItemIdStr);
    console.log('请求体数据:', { memoryItemId: memoryItemIdStr });
    wx.showLoading({ title: '加载中...', mask: true });
    wx.request({
      url: api.BASE_URL + '/memoryItems/getMemoryDetailsItem',
      method: 'POST',
      header: { 'Content-Type': 'application/json', 'satoken': token },
      data: { memoryItemId: memoryItemIdStr }, // 使用JSON请求体传递参数
      success: (res) => {
        wx.hideLoading();
        if (res.statusCode === 200 && res.data && res.data.code === 1 && res.data.data) {
          const vo = res.data.data;
          // 解析内容模块
          const modules = this.parseContentModules(vo.content || '');
          // 处理日期（后端一般返回 yyyy-MM-dd）
          const createdDate = (vo.createdAt || vo.createdDate || '').toString();
          // 尝试设置曲线名称，如果有
          const curveName = vo.curveName || vo.curve || '';
          let selectedCurve = this.data.selectedCurve;
          let selectedCurveIndex = this.data.selectedCurveIndex;
          if (curveName) {
            const idx = this.data.curveList.indexOf(curveName);
            if (idx >= 0) { selectedCurve = curveName; selectedCurveIndex = idx; }
          }

          this.setData({
            title: (vo.title != null && vo.title !== '') ? vo.title : this.data.title,
            contentPrompt: vo.hint || '',
            startDate: createdDate || this.data.startDate,
            categoryId: vo.categoryId || this.data.categoryId,
            contentModules: modules,
            selectedCurve,
            selectedCurveIndex
          });
        } else {
          wx.showToast({ title: (res.data && res.data.msg) || '加载失败', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('加载详情失败', err);
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  },

  /**
   * 解析内容模块（文本/图片）
   */
  parseContentModules(content) {
    if (!content || typeof content !== 'string' || content.trim() === '') return [];
    const arr = content.split('/!&');
    const list = [];
    let moduleId = Date.now();
    for (let i = 0; i < arr.length; i++) {
      const part = (arr[i] || '').trim();
      if (!part) continue;
      if (this.isImageUrl(part)) {
        list.push({ id: moduleId++, type: 'image', imageUrl: part });
      } else {
        // 修正编码并去除首行缩进字符
        const decodedText = this.decodePossibleUtf8(part);
        const normalizedText = decodedText.replace(/^[\s\u3000\t\v\f]+/, '');
        const safeSource = this.sanitizePreviewHtml(normalizedText);
        const previewHtml = this.buildPreviewHtml(safeSource);
        list.push({ 
          id: moduleId++, 
          type: 'text', 
          content: safeSource,
          html: previewHtml
        });
      }
    }
    return list;
  },

  /**
   * 尝试对可能被错误编码的UTF-8字符串进行解码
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
   * 净化预览HTML，保留安全标签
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
   * 处理富文本预览内容，保留安全样式
   */
  buildPreviewHtml(text) {
    if (!text || typeof text !== 'string') return '';
    return this.sanitizeAndBuildHtml(text);
  },

  /**
   * 安全净化并构建HTML
   * 保留：<span style='...'>、</span>、<u>、</u>、<p>、</p>、**粗体**、*斜体* 等
   * 转义：用户输入的非法标签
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
   * 净化 style 属性，只保留 color 和 font-size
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
   * 判断是否图片URL
   */
  isImageUrl(str) {
    if (!str || typeof str !== 'string') return false;
    const isHttp = str.startsWith('http://') || str.startsWith('https://');
    if (!isHttp) return false;
    return true;
  },

  goBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/plan/plan' });
      }
    });
  },

  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onContentPromptInput(e) { this.setData({ contentPrompt: e.detail.value }); },

  loadCurves() {
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      this.setData({
        curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
        selectedCurve: '艾宾浩斯曲线',
        selectedCurveIndex: 0
      });
      return;
    }

    wx.request({
      url: api.BASE_URL + '/curves/getCurves',
      method: 'GET',
      header: { 'Content-Type': 'application/json', 'satoken': token },
      success: (res) => {
        if (res.statusCode === 200) {
          let curvesList = [];
          let curvesArray = [];
          if (res.data.code === 1 && res.data.data) {
            curvesArray = res.data.data;
            curvesList = curvesArray.map(c => c.name);
          } else if (Array.isArray(res.data)) {
            curvesArray = res.data;
            curvesList = curvesArray.map(c => c.name);
          }
          if (curvesList.length > 0) {
            this.setData({
              curveList: curvesList,
              curveListFull: curvesArray,
              selectedCurve: curvesList[0],
              selectedCurveIndex: 0
            });
          }
        }
      }
    });
  },

  onCurveChange(e) { this.setData({ selectedCurve: this.data.curveList[e.detail.value], selectedCurveIndex: e.detail.value }); },

  addModule() {
    const contentModules = this.data.contentModules;
    const newIndex = contentModules.length;
    contentModules.push({ id: Date.now(), type: 'text', content: '', html: '' });
    this.setData({ contentModules }, () => {
      // 自动打开编辑器
      this.openEditorByIndex(newIndex);
    });
  },
  moveModuleUp(e) { const i = e.currentTarget.dataset.index; if (i === 0) return; const m = this.data.contentModules; const t = m[i]; m[i]=m[i-1]; m[i-1]=t; this.setData({ contentModules: m }); },
  moveModuleDown(e) { const i = e.currentTarget.dataset.index; const m = this.data.contentModules; if (i === m.length-1) return; const t = m[i]; m[i]=m[i+1]; m[i+1]=t; this.setData({ contentModules: m }); },
  deleteModule(e) { const i = e.currentTarget.dataset.index; const m = this.data.contentModules; m.splice(i,1); this.setData({ contentModules: m }); },

  // 富文本编辑器就绪
  onEditorReady() {
    wx.createSelectorQuery()
      .in(this)
      .select('#moduleEditor')
      .context(res => {
        if (!res || !res.context) return;
        this.editorCtx = res.context;
        // 延迟设置内容，确保编辑器完全就绪
        setTimeout(() => {
          if (this.pendingEditorHtml !== undefined && this.editorCtx) {
            this.editorCtx.setContents({ html: this.pendingEditorHtml });
            this.pendingEditorHtml = undefined;
          }
        }, 50);
      })
      .exec();
  },

  // 点击文本模块打开编辑器
  openModuleEditor(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    this.openEditorByIndex(index);
  },

  // 通过索引打开编辑器
  openEditorByIndex(index) {
    const modules = this.data.contentModules;
    if (index < 0 || index >= modules.length) return;
    const module = modules[index];
    if (module.type !== 'text') return;
    
    const htmlContent = module.html || module.content || '';
    this.setData({ showTextEditor: true, editorModuleIndex: index }, () => {
      // 总是使用 pendingEditorHtml 来确保内容能正确设置
      this.pendingEditorHtml = htmlContent;
      if (this.editorCtx) {
        // 即使编辑器上下文存在，也延迟一下再设置内容，确保编辑器完全准备好
        setTimeout(() => {
          if (this.editorCtx && this.pendingEditorHtml !== undefined) {
            this.editorCtx.setContents({ html: this.pendingEditorHtml });
            this.pendingEditorHtml = undefined;
          }
        }, 100);
      }
    });
  },

  // 关闭编辑器
  closeTextEditor() {
    this.setData({ showTextEditor: false, editorModuleIndex: -1 });
  },

  // 确认编辑器内容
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

  addImage() {
    const that = this;
    wx.chooseImage({ count: 1, sizeType: ['compressed','original'], sourceType: ['album','camera'], success(res){
      const imagePath = res.tempFilePaths[0];
      wx.getImageInfo({ src: imagePath, success(info){
        const contentModules = that.data.contentModules;
        let lastModule = null;
        if (contentModules.length === 0) {
          lastModule = { id: Date.now(), type: 'image', imageUrl: imagePath, imageWidth: info.width, imageHeight: info.height };
          contentModules.push(lastModule);
        } else {
          const lastIndex = contentModules.length - 1; lastModule = contentModules[lastIndex];
          if (lastModule.type === 'text') {
            lastModule = { id: Date.now(), type: 'image', imageUrl: imagePath, imageWidth: info.width, imageHeight: info.height };
            contentModules.push(lastModule);
          } else if (lastModule.type === 'image') {
            lastModule.imageUrl = imagePath; lastModule.imageWidth = info.width; lastModule.imageHeight = info.height;
          }
        }
        that.setData({ contentModules });
      }});
    }});
  },

  previewImage(e) { const currentUrl=e.currentTarget.dataset.url; const urls=e.currentTarget.dataset.urls; wx.previewImage({ current: currentUrl, urls: urls }); },
  deleteImage(e) { const i=e.currentTarget.dataset.index; const imgs=this.data.images; imgs.splice(i,1); this.setData({ images: imgs }); },

  uploadImageToAliyun(imagePath, token) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({ url: api.BASE_URL + '/user/uploadImage', filePath: imagePath, name: 'file', header: { 'satoken': token }, success: (res) => {
        try { const data = JSON.parse(res.data); if (data.code === 1 && data.data) { resolve(data.data); } else { reject(new Error(data.msg || '图片上传失败')); } } catch(e){ reject(new Error('解析响应失败')); }
      }, fail: reject });
    });
  },

  isTemporaryImagePath(path){ if(!path||typeof path!== 'string') return false; const lower=path.toLowerCase(); return lower.startsWith('wxfile://')||lower.startsWith('file://')||lower.startsWith('http://tmp/')||lower.includes('127.0.0.1')||lower.includes('/__tmp__/'); },

  getCurveIdByName(curveName){ const list=this.data.curveListFull; const c=list.find(i=>i.name===curveName); return c?c.id:null; },

  async saveMemory(){
    const that=this;
    if (!that.data.title || that.data.title.trim()===''){ wx.showToast({ title:'请填写标题', icon:'none' }); return; }
    if (!that.data.contentPrompt || that.data.contentPrompt.trim()===''){ wx.showToast({ title:'请填写内容提示词', icon:'none' }); return; }
    // 编辑不强制更改曲线与分类，按后端DTO仅需 title/hint/content/memoryItemId
    if (!that.data.contentModules || that.data.contentModules.length===0){ wx.showToast({ title:'请至少添加一个内容模块', icon:'none' }); return; }
    if (!that.data.memoryItemId){ wx.showToast({ title:'当前记忆内容异常', icon:'none' }); return; }

    const userInfo = wx.getStorageSync('userInfo'); const token = userInfo ? userInfo.token : null; if (!token){ wx.showToast({ title:'请先登录', icon:'none' }); return; }

    wx.showLoading({ title:'保存中...', mask:true });
    try{
      const contentParts=[];
      for(let i=0;i<that.data.contentModules.length;i++){
        const module=that.data.contentModules[i];
        if(module.type==='text'){
          if(module.content && module.content.trim()){ contentParts.push(module.content.trim()); }
        } else if(module.type==='image'){
          if(module.imageUrl){
            if(that.isTemporaryImagePath(module.imageUrl)){
              const imageUrl = await that.uploadImageToAliyun(module.imageUrl, token); contentParts.push(imageUrl);
            } else if(module.imageUrl.startsWith('http://') || module.imageUrl.startsWith('https://')){ contentParts.push(module.imageUrl); }
            else { const imageUrl = await that.uploadImageToAliyun(module.imageUrl, token); contentParts.push(imageUrl); }
          }
        }
      }
      const content = contentParts.join('/!&');
      const requestData = { title: that.data.title.trim(), hint: that.data.contentPrompt.trim(), content: content, memoryItemId: that.data.memoryItemId };
      wx.request({ url: api.BASE_URL + '/memoryItems/editMemoryDetailsItem', method:'POST', header:{ 'Content-Type':'application/json', 'satoken': token }, data: requestData, success:(res)=>{
        wx.hideLoading();
        if(res.statusCode===200 && res.data && res.data.code===1){
          wx.showToast({ title:'修改成功', icon:'success' });
          setTimeout(()=>{
            // 尝试刷新前一页数据
            const pages = getCurrentPages();
            if (pages.length > 1) {
              const prevPage = pages[pages.length - 2];
              if(prevPage.loadTaskDetail && typeof prevPage.loadTaskDetail === 'function') {
                prevPage.loadTaskDetail(that.data.memoryItemId);
              }
            }
            wx.navigateBack();
          }, 1200);
        } else {
          wx.showToast({ title: (res.data&&res.data.msg)||'修改失败', icon:'none' });
        }
      }, fail:(err)=>{ wx.hideLoading(); wx.showToast({ title:'网络错误', icon:'none' }); } });
    } catch(e){ wx.hideLoading(); wx.showToast({ title:'保存失败', icon:'none' }); }
  }
});


