const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');
const previewDraft = require('../../utils/previewDraft.js');

const previewUrl = '/pages/previewMemory/previewMemory';
const mcpConnectUrl = '/pages/mcpConnect/mcpConnect';
const mcpPreviewPollInterval = 3000;
const totalBytes = files => files.reduce((total, file) => total + file.size, 0);
const formats = [
  { label: 'Word', extension: 'docx' },
  { label: 'TXT', extension: 'txt' },
  { label: 'Markdown', extension: 'md' },
  { label: 'Excel', extension: 'xlsx' }
];

Page({
  ...require('../../utils/batchDialog'),
  data: {
    batchDialog: null,
    navBarHeight: 0,
    fileList: [],
    uploading: false,
    remainingBytes: null,
    quotaLabel: '',
    activePreview: false,
    checkingMcpPreview: false,
    formatSheetOpen: false,
    downloadingTemplate: false,
    formats
  },

  onLoad() {
    navBarUtils.setPageNavBarData(this);
  },

  onShow() {
    this.setData({ activePreview: Boolean(previewDraft.load()) });
    this.refreshQuota().catch(() => {});
    this.stopMcpPreviewPolling();
    this.mcpPreviewTimer = setInterval(() => this.checkMcpPreview(), mcpPreviewPollInterval);
    return this.checkMcpPreview();
  },

  onHide() {
    this.stopMcpPreviewPolling();
  },

  onUnload() {
    this.stopMcpPreviewPolling();
  },

  stopMcpPreviewPolling() {
    clearInterval(this.mcpPreviewTimer);
    this.mcpPreviewTimer = null;
  },

  refreshQuota() {
    if (this.quotaRequest) return this.quotaRequest;
    this.quotaRequest = new Promise((resolve, reject) => {
      wx.request({
        url: api.BASE_URL + '/memoryItems/upload-quota',
        header: { satoken: wx.getStorageSync('userInfo')?.token || '' },
        success: res => {
          const value = res.data?.data?.remainingBytes;
          if (res.statusCode === 200 && res.data?.code === 1 && Number.isSafeInteger(value) && value >= 0) {
            this.setData({ remainingBytes: value, quotaLabel: formatFileSize(value) });
            resolve(value);
          } else {
            reject(new Error(res.data?.msg || '无法查询本月额度，请稍后重试'));
          }
        },
        fail: () => reject(new Error('无法查询本月额度，请检查网络'))
      });
    }).catch(error => {
      this.setData({ remainingBytes: null, quotaLabel: '' });
      throw error;
    }).finally(() => { this.quotaRequest = null; });
    return this.quotaRequest;
  },

  checkQuota(bytes, remaining) {
    if (bytes <= remaining) return true;
    this.showDialog({
      title: '本月批量上传额度不足',
      content: '已选文件共 ' + formatFileSize(bytes) + '，超过本月剩余额度 ' + formatFileSize(remaining) + '，额度将于下月1日重置。',
      showCancel: false
    });
    return false;
  },

  onOpenFormats() {
    if (!this.data.uploading) this.setData({ formatSheetOpen: true });
  },

  onCloseFormats() {
    this.setData({ formatSheetOpen: false });
  },

  onSelectFormat(event) {
    this.selectFiles(event.currentTarget.dataset.extension);
  },

  onSelectWord() {
    return this.selectFiles('docx');
  },

  selectFiles(extension) {
    if (this.data.uploading) return;
    const format = formats.find(item => item.extension === extension);
    if (!format) return;
    this.onCloseFormats();
    this.choosingFiles = true;
    wx.chooseMessageFile({
      count: 100,
      type: 'file',
      extension: [extension],
      success: async ({ tempFiles }) => {
        try {
          const files = (tempFiles || []).filter(file => file.name?.toLowerCase().endsWith('.' + extension) &&
            Number.isSafeInteger(file.size) && file.size > 0);
          if (!files.length || this.data.uploading) return;
          const remaining = this.data.remainingBytes ?? await this.refreshQuota();
          if (this.data.uploading) return;
          const selected = this.data.fileList;
          if (!this.checkQuota(totalBytes(selected) + totalBytes(files), remaining)) return;
          const entries = files.map(file => ({
            path: file.path, name: file.name, size: file.size,
            extension, formattedSize: formatFileSize(file.size)
          }));
          this.setData({ fileList: selected.concat(entries) });
        } catch (error) {
          this.showError(error.message);
        } finally {
          this.choosingFiles = false;
        }
      },
      fail: error => {
        this.choosingFiles = false;
        if (!error.errMsg?.includes('cancel')) this.showError('无法选择 ' + format.label + ' 文件');
      }
    });
  },

  onDownloadTemplate() {
    if (this.data.uploading || this.data.downloadingTemplate) return;
    const token = wx.getStorageSync('userInfo')?.token;
    if (!token) return this.showError('请先登录');
    this.setData({ downloadingTemplate: true });
    wx.downloadFile({
      url: api.BASE_URL + '/memoryItems/memory/excel-template',
      header: { satoken: token },
      filePath: wx.env.USER_DATA_PATH + '/memory-import.xlsx',
      success: res => {
        if (res.statusCode !== 200) return this.showError('Excel 模板下载失败');
        wx.openDocument({
          filePath: res.filePath,
          fileType: 'xlsx',
          showMenu: true,
          fail: () => this.showError('无法打开 Excel 模板')
        });
      },
      fail: () => this.showError('Excel 模板下载失败'),
      complete: () => this.setData({ downloadingTemplate: false })
    });
  },

  onDeleteFile(e) {
    if (this.data.uploading) return;
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ fileList: this.data.fileList.filter((_, i) => i !== index) });
  },

  async onUpload() {
    if (this.data.uploading || !this.data.fileList.length) return;
    const token = wx.getStorageSync('userInfo')?.token;
    if (!token) return this.showError('请先登录');
    this.setData({ uploading: true });
    const files = this.data.fileList;
    const draft = previewDraft.createDraft();
    try {
      if (this.quotaRequest) await this.quotaRequest.catch(() => {});
      const remaining = await this.refreshQuota();
      if (!this.checkQuota(totalBytes(files), remaining)) return;
      const previous = previewDraft.load();
      if (previous && !await this.confirm('覆盖当前草稿？', '继续上传将删除旧草稿及其中的本地图片。')) return;
      if (previous) {
        previewDraft.discard(previous.id);
        this.setData({ activePreview: false });
      }

      for (const file of files) {
        try {
          previewDraft.addDocument(draft, file, await this.uploadDocument(file, token));
        } catch (error) {
          draft.failedFiles.push({ fileName: file.name, reason: error.message });
        }
      }
      if (!draft.items.length) {
        this.showDialog({
          title: '文档解析失败',
          content: draft.failedFiles.map(file => file.fileName + '：' + file.reason).join('\n'),
          showCancel: false
        });
        return;
      }

      previewDraft.stageNextBatch(draft);
      previewDraft.save(draft);
      this.setData({ fileList: [], activePreview: true });
      wx.navigateTo({ url: previewUrl });
    } catch (error) {
      previewDraft.discard(draft.id);
      this.showError(error.message);
    } finally {
      this.setData({ uploading: false });
      this.refreshQuota().catch(() => {});
    }
  },

  uploadDocument(file, token) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: api.BASE_URL + '/memoryItems/memory/' +
          (file.extension === 'docx' ? 'import-docx' : 'import-preview'),
        filePath: file.path,
        name: 'file',
        formData: { fileName: file.name },
        header: { satoken: token },
        success: res => {
          try {
            const body = typeof res.data === 'string' ? JSON.parse(res.data.replace(/^\uFEFF/, '')) : res.data;
            if (res.statusCode !== 200 || body?.code !== 1 || !Array.isArray(body.data)) {
              reject(new Error(body?.msg || '服务器未能解析文档'));
              return;
            }
            resolve(body.data);
          } catch (_) {
            reject(new Error('无法读取解析结果'));
          }
        },
        fail: () => reject(new Error('网络连接失败或上传超时'))
      });
    });
  },

  confirm(title, content) {
    return new Promise(resolve => this.showDialog({
      title, content, destructive: true, success: res => resolve(res.confirm)
    }));
  },

  showError(title) {
    wx.showToast({ title, icon: 'none' });
  },

  onResumePreview() {
    if (!this.data.uploading) wx.navigateTo({ url: previewUrl });
  },

  canOpenIncomingPreview() {
    return this.mcpPreviewTimer !== null && this.mcpPreviewTimer !== undefined && !this.choosingFiles &&
      !this.data.uploading && !this.data.fileList.length && !this.data.formatSheetOpen &&
      !this.data.downloadingTemplate && !this.data.batchDialog && !previewDraft.load();
  },

  async checkMcpPreview() {
    if (!this.mcpPreviewTimer || this.mcpPreviewRequest) return;
    const { token, id: ownerId } = wx.getStorageSync('userInfo') || {};
    if (!token || !ownerId) return;
    const afterPreviewId = previewDraft.lastClosedMcpPreviewId(ownerId);
    const existing = previewDraft.load();
    if (!existing || !previewDraft.hasPending(existing)) {
      this.acknowledgeMcpPreview(existing?.mcpPreviewId || afterPreviewId, token);
    }
    if (!this.canOpenIncomingPreview()) return;
    const timer = this.mcpPreviewTimer;
    this.mcpPreviewRequest = true;
    try {
      const preview = await new Promise(resolve => wx.request({
        url: api.BASE_URL + '/user/mcp-import-preview',
        timeout: 8000,
        header: { satoken: token },
        data: afterPreviewId ? { afterPreviewId } : {},
        success: res => resolve(res.statusCode === 200 ? res.data : null),
        fail: () => resolve(null)
      }));
      if (preview?.status !== 'PREVIEW_ONLY' || !preview.previewId || !Array.isArray(preview.items) ||
        !preview.items.length || timer !== this.mcpPreviewTimer || wx.getStorageSync('userInfo')?.id !== ownerId ||
        !this.canOpenIncomingPreview() || previewDraft.lastClosedMcpPreviewId(ownerId) === preview.previewId) return;
      let draft;
      if (preview.uploadId) {
        draft = previewDraft.createMcpFileDraft(preview, ownerId);
        try {
          await previewDraft.stageMcpFileBatch(draft, token);
          if (timer !== this.mcpPreviewTimer || wx.getStorageSync('userInfo')?.id !== ownerId || !this.canOpenIncomingPreview()) {
            previewDraft.discard(draft.id);
            return;
          }
          previewDraft.save(draft);
        } catch (error) {
          previewDraft.discard(draft.id);
          throw error;
        }
      } else {
        draft = previewDraft.saveMcpPreview(preview, ownerId);
      }
      if (!previewDraft.hasPending(draft)) this.acknowledgeMcpPreview(preview.previewId, token);
      this.setData({ activePreview: true });
      wx.navigateTo({ url: previewUrl });
    } catch (error) {
      this.showError(error.message);
    } finally {
      this.mcpPreviewRequest = false;
    }
  },

  acknowledgeMcpPreview(previewId, token) {
    if (!previewId || this.mcpAcknowledgedId === previewId || this.mcpAcknowledgingId === previewId) return;
    this.mcpAcknowledgingId = previewId;
    previewDraft.acknowledgeMcpPreview(previewId, token)
      .then(received => { if (received) this.mcpAcknowledgedId = previewId; })
      .catch(() => {})
      .finally(() => {
        if (this.mcpAcknowledgingId === previewId) this.mcpAcknowledgingId = null;
      });
  },

  async onDiscardActivePreview() {
    const draft = previewDraft.load();
    if (!draft || this.data.uploading ||
      !await this.confirm('确认放弃预览？', '草稿及其中的本地图片将被删除。')) return;
    try {
      previewDraft.discard(draft.id);
      this.setData({ activePreview: false });
    } catch (error) {
      this.showError(error.message);
    }
  },

  onBackTap() {
    if (this.data.uploading) return;
    if (getCurrentPages().length > 1) wx.navigateBack();
    else wx.switchTab({ url: '/pages/mine/mine' });
  },

  onTutorialTap() {
    wx.navigateTo({ url: '/pages/batchUploadTutorial/batchUploadTutorial' });
  },

  onMcpTutorialTap() {
    wx.navigateTo({ url: mcpConnectUrl });
  },

  async onOpenMcpPreview() {
    if (this.data.uploading || this.data.checkingMcpPreview) return;
    const existing = previewDraft.load();
    if (existing) {
      this.setData({ activePreview: true });
      wx.navigateTo({ url: previewUrl });
      return;
    }
    const { token, id: ownerId } = wx.getStorageSync('userInfo') || {};
    if (!token || !ownerId) {
      this.showDialog({
        title: '登录提示',
        content: '请先登录后再查看电脑端生成的 MCP 预览草稿。',
        cancelText: '取消',
        confirmText: '去登录',
        success: res => {
          if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
        }
      });
      return;
    }
    if (this.mcpPreviewRequest) return;
    this.mcpPreviewRequest = true;
    this.setData({ checkingMcpPreview: true });
    try {
      const afterPreviewId = previewDraft.lastClosedMcpPreviewId(ownerId);
      const preview = await new Promise(resolve => wx.request({
        url: api.BASE_URL + '/user/mcp-import-preview',
        timeout: 8000,
        header: { satoken: token },
        data: afterPreviewId ? { afterPreviewId } : {},
        success: res => resolve(res.statusCode === 200 ? res.data : null),
        fail: () => resolve(null)
      }));
      if (preview?.status === 'PREVIEW_ONLY' && preview.previewId && Array.isArray(preview.items) &&
        preview.items.length && wx.getStorageSync('userInfo')?.id === ownerId &&
        previewDraft.lastClosedMcpPreviewId(ownerId) !== preview.previewId) {
        let draft;
        if (preview.uploadId) {
          draft = previewDraft.createMcpFileDraft(preview, ownerId);
          try {
            await previewDraft.stageMcpFileBatch(draft, token);
            previewDraft.save(draft);
          } catch (error) {
            previewDraft.discard(draft.id);
            throw error;
          }
        } else {
          draft = previewDraft.saveMcpPreview(preview, ownerId);
        }
        if (!previewDraft.hasPending(draft)) this.acknowledgeMcpPreview(preview.previewId, token);
        this.setData({ activePreview: true });
        wx.navigateTo({ url: previewUrl });
        return;
      }
      this.showDialog({
        title: '暂未发现预览草稿',
        content: '请先在电脑上的 AI 客户端中生成批量导入预览，再用同一账号回到这里核对并保存。',
        cancelText: '我知道了',
        confirmText: '查看连接教程',
        success: res => {
          if (res.confirm) wx.navigateTo({ url: mcpConnectUrl });
        }
      });
    } catch (error) {
      this.showError(error.message || '获取 MCP 预览失败');
    } finally {
      this.mcpPreviewRequest = false;
      this.setData({ checkingMcpPreview: false });
    }
  }
});

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(2) + ' KB';
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(2) + ' MB';
  return (bytes / 1024 ** 3).toFixed(2) + ' GB';
}
