const api = require('../../utils/api.js');
const previewDraft = require('../../utils/previewDraft.js');

Page({
  ...require('../../utils/batchDialog'),
  data: {
    batchDialog: null,
    navBarHeight: 0,
    failedFiles: [],
    showFailedDetail: false,
    currentIndex: 0,
    totalCount: 0,
    sourceFileName: '',
    fromMcp: false,
    title: '',
    contentPrompt: '',
    contentModules: [],
    imageUrls: [],
    showTextEditor: false,
    editorModuleIndex: -1,
    pending: false,
    showCategoryPicker: false,
    showExitSheet: false,
    exitActions: [{ text: '暂存离开' }, { text: '放弃本次预览', darkColor: '#dba198' }],
    categoryNames: [],
    submitting: false
  },

  onLoad() {
    this.localModSeq = 0;
    this.calculateNavBarHeight();
    this.draft = previewDraft.load();
    if (!this.draft?.items.length) {
      this.navigateBackToUpload();
      return;
    }
    this.setData({ fromMcp: Boolean(this.draft.mcpPreviewId) });
    if (!this.draft.items.some(item => item.imageStage === 'READY')) {
      if (this.draft.mcpUploadId) return this.loadMcpFileBatch();
      try {
        previewDraft.stageNextBatch(this.draft);
        previewDraft.save(this.draft);
      } catch (error) {
        this.showDialog({ title: '无法继续解析', content: error.message, showCancel: false });
      }
    }
    this.loadCurrentItem(this.draft.currentIndex || 0);
  },

  onUnload() {
    if (this.draft) this.onEditorMutation();
  },

  calculateNavBarHeight() {
    try {
      const systemInfo = wx.getSystemInfoSync();
      const statusBarHeight = (systemInfo && systemInfo.statusBarHeight) || 20;
      const navBarHeight = 44;
      this.setData({ statusBarHeight, navBarHeight: statusBarHeight + navBarHeight });
    } catch (e) {
      this.setData({ statusBarHeight: 20, navBarHeight: 64 });
    }
  },

  navigateBackToUpload() {
    wx.navigateBack({
      fail: () => {
        wx.redirectTo({
          url: '/pages/batchUpload/batchUpload',
          fail: () => {
            wx.switchTab({ url: '/pages/plan/plan' });
          }
        });
      }
    });
  },

  /**
   * 展开/收起部分解析失败文件明细
   */
  toggleFailedDetail() {
    this.setData({
      showFailedDetail: !this.data.showFailedDetail
    });
  },


  loadCurrentItem(index) {
    const item = this.draft.items[index];
    if (!item) return;
    const contentModules = item.modules.map(mod => mod.type === 'text'
      ? { ...mod, html: this.buildPreviewHtml(mod.content || '', mod.editedInPreview) } : { ...mod });
    this.setData({
      currentIndex: index,
      validationAnchor: '',
      focusMissingTitle: false,
      missingTitle: false,
      missingContent: false,
      totalCount: this.draft.items.length,
      title: item.title || '',
      contentPrompt: item.hint || '',
      sourceFileName: item.sourceFileName || '',
      failedFiles: this.draft.failedFiles,
      pending: previewDraft.hasPending(this.draft),
      contentModules,
      imageUrls: this.collectValidImageUrls(contentModules)
    });
  },

  collectValidImageUrls(modules) {
    return [...new Set(modules.filter(mod => mod.type === 'image' && mod.status === 'ready')
      .map(mod => mod.localPath).filter(Boolean))];
  },

  onEditorMutation() {
    const item = this.draft?.items[this.data.currentIndex];
    if (!item) return;
    item.title = this.data.title;
    item.hint = this.data.contentPrompt;
    item.modules = this.data.contentModules.map(({ html, text, ...mod }) => mod);
    if (this.data.missingTitle && item.title.trim()) this.setData({ missingTitle: false });
    if (this.data.missingContent && this.hasSavableContent(item)) this.setData({ missingContent: false });
    this.draft.currentIndex = this.data.currentIndex;
    try {
      previewDraft.save(this.draft);
    } catch (error) {
      wx.showToast({ title: '无法保存草稿：' + error.message, icon: 'none' });
    }
  },

  buildPreviewHtml(text, preserveStyles = false) {
    if (!text || typeof text !== 'string') return '';
    const content = preserveStyles ? text : text.replace(
      /<\/?(?:span|text|strong|em|b|i|u|p)(?=\s|>)[^>]*>/gi,
      tag => /^<\/?p(?:\s|>)/i.test(tag) ? (tag.startsWith('</') ? '</p>' : '<p>') : ''
    );
    return this.sanitizeAndBuildHtml(content);
  },

  sanitizeAndBuildHtml(text) {
    if (!text || typeof text !== 'string') return '';

    let result = text
      .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(link|meta)[^>]*>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(['"]).*?\1/gi, '')
      .replace(/javascript:/gi, '');

    result = result.replace(/color\s*:\s*([0-9a-fA-F]{6})(?![0-9a-fA-F])/g,
      (match, hex) => `color:#${hex.toUpperCase()}`);

    const placeholders = [];
    let placeholderIndex = 0;

    result = result.replace(/<span\s+style\s*=\s*(['"])((?:(?:color|font-size)\s*:\s*[^;'"]+;?\s*)+)\1\s*>/gi,
      (match, quote, styleContent) => {
        const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
        const safeStyle = this.sanitizeStyleAttr(styleContent);
        placeholders.push(safeStyle ? `<span style="${safeStyle}">` : '<span>');
        return token;
      });

    result = result.replace(/<\/span>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('</span>');
      return token;
    });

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

    result = result.replace(/<br\s*\/?>/gi, () => {
      const token = `[[__SAFE_TAG_${placeholderIndex++}__]]`;
      placeholders.push('<br/>');
      return token;
    });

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

    result = result.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    result = result.replace(/\[\[__SAFE_TAG_(\d+)__]]/g, (match, idx) => {
      return placeholders[parseInt(idx, 10)] || '';
    });

    result = result.replace(/\n/g, '<br/>');

    return result;
  },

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

  prevItem() {
    this.navigateItem(this.data.currentIndex - 1);
  },

  nextItem() {
    this.navigateItem(this.data.currentIndex + 1);
  },

  navigateItem(index) {
    const item = this.draft?.items[index];
    if (!item || this.choosingCategory || this.advancing) return;
    this.onEditorMutation();
    if (item.imageStage === 'PENDING_EXTRACT') {
      this.confirmBatch();
      return;
    }
    this.loadCurrentItem(index);
    this.onEditorMutation();
  },

  onTitleInput(e) {
    const val = (e && e.detail && typeof e.detail.value === 'string') ? e.detail.value.slice(0, 100) : '';
    this.setData({ title: val });
    this.onEditorMutation();
  },

  onContentPromptInput(e) {
    const val = (e && e.detail && typeof e.detail.value === 'string') ? e.detail.value.slice(0, 200) : '';
    this.setData({ contentPrompt: val });
    this.onEditorMutation();
  },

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
    const html = module.html || module.content || module.text || '';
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
        const safeHtml = this.buildPreviewHtml(html, true);
        const modules = [...this.data.contentModules];
        modules[index] = {
          ...modules[index],
          text: safeHtml,
          content: safeHtml,
          editedInPreview: true,
          html: safeHtml
        };
        this.setData({ contentModules: modules }, () => {
          this.onEditorMutation();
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
    this.editorCtx = null;
  },

  preventEditorClose() {},

  addModule() {
    this.localModSeq += 1;
    const moduleId = `mod_text_${Date.now()}_${this.localModSeq}`;
    const contentModules = [
      ...this.data.contentModules,
      { moduleId, type: 'text', source: 'user_edit', text: '', content: '', html: '' }
    ];
    const newIndex = contentModules.length - 1;
    this.setData({ contentModules }, () => {
      this.onEditorMutation();
      this.openEditorByIndex(newIndex);
    });
  },

  moveModuleUp(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index) || index <= 0) return;
    const modules = [...this.data.contentModules];
    const temp = modules[index];
    modules[index] = modules[index - 1];
    modules[index - 1] = temp;
    this.setData({
      contentModules: modules,
      imageUrls: this.collectValidImageUrls(modules)
    });
    this.onEditorMutation();
  },

  moveModuleDown(e) {
    const index = Number(e.currentTarget.dataset.index);
    const modules = [...this.data.contentModules];
    if (Number.isNaN(index) || index < 0 || index >= modules.length - 1) return;
    const temp = modules[index];
    modules[index] = modules[index + 1];
    modules[index + 1] = temp;
    this.setData({
      contentModules: modules,
      imageUrls: this.collectValidImageUrls(modules)
    });
    this.onEditorMutation();
  },


  deleteModule(e) {
    const index = Number(e.currentTarget.dataset.index);
    const modules = [...this.data.contentModules];
    if (!Number.isInteger(index) || !modules[index]) return;
    const [removed] = modules.splice(index, 1);
    this.setData({ contentModules: modules, imageUrls: this.collectValidImageUrls(modules) });
    this.onEditorMutation();
    try {
      previewDraft.releaseUnusedImage(this.draft, removed.localPath);
    } catch (error) {
      wx.showToast({ title: '暂时无法释放图片空间', icon: 'none' });
    }
  },

  chooseLocalImages(maxCount, onPicked) {
    const handleSuccess = (paths) => {
      if (!paths || paths.length === 0) return;
      onPicked(paths);
    };

    const handleFail = (err) => {
      const errMsg = (err && err.errMsg) ? String(err.errMsg) : '';
      if (errMsg.includes('cancel')) {
        return;
      }
      if (errMsg.includes('auth') || errMsg.includes('deny') || errMsg.includes('privacy') || errMsg.includes('permission')) {
        this.showDialog({
          title: '需要相册/相机权限',
          content: '本地预览图片需要访问您的相册或相机权限（仅在您手机本地预览，不会自动上传服务器），请在设置中开启授权。',
          confirmText: '去设置',
          cancelText: '取消',
          success: (modalRes) => {
            if (modalRes.confirm && typeof wx.openSetting === 'function') {
              wx.openSetting({});
            }
          }
        });
        return;
      }
      wx.showToast({
        title: '选择图片失败，请重试',
        icon: 'none'
      });
    };

    if (typeof wx.chooseMedia === 'function') {
      wx.chooseMedia({
        count: maxCount,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed', 'original'],
        success: (res) => {
          const files = res.tempFiles || [];
          const paths = files.map(f => f.tempFilePath).filter(Boolean);
          handleSuccess(paths);
        },
        fail: handleFail
      });
    } else {
      wx.chooseImage({
        count: maxCount,
        sizeType: ['compressed', 'original'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const paths = res.tempFilePaths || [];
          handleSuccess(paths);
        },
        fail: handleFail
      });
    }
  },


  addImage() {
    this.pickImages(9);
  },

  reselectExpiredImage(e) {
    this.pickImages(1, Number(e.currentTarget.dataset.index));
  },

  pickImages(count, replaceIndex) {
    const itemIndex = this.data.currentIndex;
    this.chooseLocalImages(count, paths => {
      if (!this.draft || this.data.currentIndex !== itemIndex || this.choosingCategory) return;
      try {
        const images = paths.map(path => ({
          path, moduleId: 'picked_' + Date.now() + '_' + (++this.localModSeq)
        }));
        const added = previewDraft.addPicked(this.draft, images);
        const modules = [...this.data.contentModules];
        const removed = replaceIndex === undefined ? null : modules.splice(replaceIndex, 1, ...added)[0];
        if (replaceIndex === undefined) modules.push(...added);
        this.setData({ contentModules: modules, imageUrls: this.collectValidImageUrls(modules) });
        this.onEditorMutation();
        previewDraft.releaseUnusedImage(this.draft, removed?.localPath);
      } catch (error) {
        this.showDialog({ title: '无法添加图片', content: error.message, showCancel: false });
      }
    });
  },

  onImageLoadError(e) {
    const id = e.currentTarget.dataset.moduleId;
    const modules = this.data.contentModules.map(mod => mod.moduleId === id
      ? { ...mod, status: 'missing' } : mod);
    this.setData({ contentModules: modules, imageUrls: this.collectValidImageUrls(modules) });
    this.onEditorMutation();
  },

  previewImage(e) {
    const currentUrl = e.currentTarget.dataset.url;
    if (!currentUrl) return;
    const urls = (this.data.imageUrls && this.data.imageUrls.length > 0)
      ? this.data.imageUrls
      : [currentUrl];
    wx.previewImage({
      current: currentUrl,
      urls
    });
  },


  onUploadAll() {
    if (this.draft && !this.draft.batchSubmitted && !this.draft.items.some(item => item.imageStage === 'READY')) {
      if (this.draft.mcpUploadId) return this.loadMcpFileBatch();
      try {
        previewDraft.stageNextBatch(this.draft);
        previewDraft.save(this.draft);
        this.loadCurrentItem(0);
      } catch (error) {
        this.showDialog({ title: '无法继续解析', content: error.message, showCancel: false });
      }
      return;
    }
    this.confirmBatch();
  },

  confirmBatch() {
    if (this.choosingCategory || this.advancing || !this.draft) return;
    if (this.draft.batchSubmitted) {
      this.finishSubmittedBatch();
      return;
    }
    const issue = this.findInvalidCard();
    if (issue) {
      this.showInvalidCard(issue);
      return;
    }
    const skipped = this.draft.items.filter(item => item.imageStage === 'READY')
      .flatMap(item => item.modules).filter(mod => mod.type === 'image' && mod.status !== 'ready').length;
    if (!this.data.pending && !skipped) {
      this.choosingCategory = true;
      this.openBatchCategoryPicker();
      return;
    }
    this.choosingCategory = true;
    const action = this.data.pending ? '将当前批次保存到分类后，继续解析下一批。' : '将当前预览内容保存到分类。';
    this.showDialog({
      title: this.data.pending ? '上传本批并继续' : '上传全部',
      content: action + (skipped ? '有 ' + skipped + ' 张无法预览的图片将跳过。' : ''),
      success: res => {
        if (res.confirm) this.openBatchCategoryPicker();
        else this.closeCategoryPicker();
      }
    });
  },

  openBatchCategoryPicker() {
    const token = wx.getStorageSync('userInfo')?.token;
    if (!token) {
      this.closeCategoryPicker();
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    wx.request({
      url: api.BASE_URL + '/memoryCategory/getCategoryList',
      header: { satoken: token },
      success: res => {
        const categories = Array.isArray(res.data) ? res.data : res.data?.data;
        if (res.statusCode !== 200 || !Array.isArray(categories) || !categories.length) {
          this.closeCategoryPicker();
          wx.showToast({ title: '未能读取分类，请确认已有可用分类', icon: 'none' });
          return;
        }
        this.categories = categories;
        this.setData({ showCategoryPicker: true, categoryNames: categories.map(category => category.name) });
      },
      fail: () => {
        this.closeCategoryPicker();
        wx.showToast({ title: '未能读取分类', icon: 'none' });
      }
    });
  },

  closeCategoryPicker() {
    this.choosingCategory = false;
    this.setData({ showCategoryPicker: false });
  },

  async onBatchCategoryConfirm(e) {
    const category = this.categories?.[Number(e.detail.value)];
    if (!category || !this.choosingCategory || this.advancing) return;
    this.advancing = true;
    this.setData({ showCategoryPicker: false, submitting: true });
    wx.showLoading({ title: '正在上传', mask: true });
    let failure;
    try {
      this.onEditorMutation();
      const count = await this.submitPreviewBatch(category);
      this.draft.batchSubmitted = count;
      previewDraft.save(this.draft);
    } catch (error) {
      failure = error;
    } finally {
      this.advancing = false;
      wx.hideLoading();
      this.setData({ submitting: false });
      this.closeCategoryPicker();
    }
    if (failure) {
      if (failure.invalidCard) return this.showInvalidCard(failure.invalidCard);
      this.showDialog({ title: '无法完成上传', content: failure.message, showCancel: false });
      return;
    }
    return this.finishSubmittedBatch();
  },

  async submitPreviewBatch(category) {
    const token = wx.getStorageSync('userInfo')?.token;
    if (!token) throw new Error('请先登录');
    const items = this.draft.items.filter(item => item.imageStage === 'READY');
    if (!items.length) throw new Error('当前没有可上传的卡片');
    const issue = this.findInvalidCard();
    if (issue) throw Object.assign(new Error(issue.message), { invalidCard: issue });
    const payload = [];
    this.draft.uploadedImages = this.draft.uploadedImages || {};
    for (const item of items) {
      const parts = [];
      for (const mod of item.modules) {
        if (mod.type === 'text' && mod.content?.trim()) parts.push(mod.content);
        if (mod.type === 'image' && mod.status === 'ready' && mod.localPath) {
          if (!this.draft.uploadedImages[mod.localPath]) {
            this.draft.uploadedImages[mod.localPath] = await this.uploadBatchImage(mod.localPath, token);
            previewDraft.save(this.draft);
          }
          parts.push(this.draft.uploadedImages[mod.localPath]);
        }
      }
      payload.push({ categoryId: category.id, title: item.title.trim(), hint: item.hint || '', content: parts.join('/!&') });
    }
    await new Promise((resolve, reject) => wx.request({
      url: api.BASE_URL + '/memoryItems/batchAddMemoryItems',
      method: 'POST',
      header: { satoken: token, 'content-type': 'application/json' },
      data: payload,
      success: res => {
        if (res.statusCode === 200 && res.data?.code === 1) resolve();
        else reject(new Error(res.data?.msg || '保存失败，草稿已保留'));
      },
      fail: () => reject(new Error('未收到保存结果，请先到内容管理确认后再重试'))
    }));
    return payload.length;
  },

  hasSavableContent(item) {
    return item.modules.some(mod => mod.type === 'text'
      ? mod.content?.trim()
      : mod.type === 'image' && mod.status === 'ready' && mod.localPath);
  },

  findInvalidCard() {
    for (const [index, item] of this.draft.items.entries()) {
      if (item.imageStage !== 'READY') continue;
      const missingTitle = !item.title?.trim();
      const missingContent = !this.hasSavableContent(item);
      if (!missingTitle && !missingContent) continue;
      const fields = [missingTitle && '标题', missingContent && '正文'].filter(Boolean).join('和');
      return { index, missingTitle, missingContent, message: `第 ${index + 1} 张卡片缺少${fields}。` };
    }
    return null;
  },

  showInvalidCard({ index, missingTitle, missingContent, message }) {
    this.showDialog({
      title: '请补全卡片',
      content: message,
      confirmText: `前往第 ${index + 1} 张`,
      success: ({ confirm }) => {
        if (!confirm) return;
        this.navigateItem(index);
        this.setData({
          validationAnchor: missingTitle ? 'preview-title' : 'preview-content',
          focusMissingTitle: missingTitle,
          missingTitle,
          missingContent
        });
      }
    });
  },

  uploadBatchImage(filePath, token) {
    return new Promise((resolve, reject) => wx.uploadFile({
      url: api.BASE_URL + '/user/uploadImage',
      filePath,
      name: 'file',
      header: { satoken: token },
      success: res => {
        try {
          const body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
          if (res.statusCode === 200 && body?.code === 1 && typeof body.data === 'string' && body.data) resolve(body.data);
          else reject(new Error(body?.msg || '图片上传失败'));
        } catch (_) {
          reject(new Error('无法读取图片上传结果'));
        }
      },
      fail: () => reject(new Error('图片上传失败，请检查网络'))
    }));
  },

  finishSubmittedBatch() {
    const count = this.draft.batchSubmitted;
    try {
      if (previewDraft.hasPending(this.draft)) {
        previewDraft.advance(this.draft);
        if (this.draft.mcpUploadId) return this.loadMcpFileBatch(count);
        this.loadCurrentItem(0);
        wx.showToast({ title: '已保存 ' + count + ' 条，继续预览下一批', icon: 'none' });
      } else {
        previewDraft.discard(this.draft.id);
        this.draft = null;
        this.navigateBackToUpload();
        wx.showToast({ title: '已保存 ' + count + ' 条', icon: 'success' });
      }
    } catch (error) {
      this.loadCurrentItem(this.draft.currentIndex);
      this.showDialog({ title: '本批已保存', content: error.message, showCancel: false });
    }
  },

  async loadMcpFileBatch(savedCount) {
    if (this.advancing) return;
    const login = wx.getStorageSync('userInfo');
    if (!login?.token || String(login.id) !== this.draft.mcpOwnerId) return;
    this.advancing = true;
    wx.showLoading({ title: '接收预览图片', mask: true });
    try {
      await previewDraft.stageMcpFileBatch(this.draft, login.token);
      previewDraft.save(this.draft);
      if (!previewDraft.hasPending(this.draft)) {
        previewDraft.acknowledgeMcpPreview(this.draft.mcpPreviewId, login.token).catch(() => {});
      }
      this.loadCurrentItem(0);
      if (savedCount) wx.showToast({ title: '已保存 ' + savedCount + ' 条，继续预览下一批', icon: 'none' });
    } catch (error) {
      this.loadCurrentItem(0);
      this.showDialog({ title: '无法接收预览图片', content: error.message, showCancel: false });
    } finally {
      wx.hideLoading();
      this.advancing = false;
    }
  },

  goBack() {
    if (this.choosingCategory || this.advancing) return;
    this.setData({ showExitSheet: true });
  },

  closeExitSheet() {
    this.setData({ showExitSheet: false });
  },

  onExitAction(e) {
    if (!this.data.showExitSheet) return;
    this.closeExitSheet();
    if (e.detail.index === 0) {
      this.onEditorMutation();
      this.navigateBackToUpload();
    } else if (e.detail.index === 1) {
      this.onDiscardTap();
    }
  },

  onDiscardTap() {
    if (!this.draft || this.choosingCategory || this.advancing) return;
    this.showDialog({
      title: '确认放弃本次预览？',
      content: '草稿及其中的本地图片将被删除。',
      cancelText: '继续预览',
      confirmText: '确认放弃',
      destructive: true,
      success: res => { if (res.confirm) this.confirmDiscard(); }
    });
  },

  confirmDiscard() {
    if (!this.draft || this.advancing) return;
    try {
      previewDraft.discard(this.draft.id);
      this.draft = null;
      this.navigateBackToUpload();
    } catch (error) {
      wx.showToast({ title: '无法删除草稿', icon: 'none' });
    }
  }
});
