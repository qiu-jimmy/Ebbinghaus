// 批量上传页面
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

Page({
  /**
   * 页面的初始数据
   */
  data: {
    // 顶部导航相关（通过工具函数统一设置）
    statusBarHeight: 0,
    navBarHeight: 0,
    totalNavHeight: 0,
    menuButtonInfo: null,
    // 上传文件列表
    fileList: [],
    // 上传状态
    uploading: false
  },

  /**
   * 返回按钮点击
   */
  onBackTap() {
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/mine/mine' });
    }
  },

  /**
   * 选择 Word 文件
   */
  onSelectWord() {
    this.selectFile(['docx']);
  },

  /**
   * 选择 PDF 文件
   */
  onSelectPdf() {
    wx.showToast({
      title: '当前仅支持 .docx 格式导入',
      icon: 'none',
      duration: 2000
    });
  },

  /**
   * 选择文件
   * @param {Array} fileTypes 文件类型数组
   */
  selectFile(fileTypes) {
    const that = this;
    // 判断是否为Word文件选择（只允许.docx）
    const isWordFile = fileTypes && fileTypes.length === 1 && fileTypes[0] === 'docx';
    
    wx.chooseMessageFile({
      count: 9, // 最多可以选择9个文件
      type: 'file',
      extension: fileTypes,
      success: (res) => {
        const files = res.tempFiles || [];
        if (files.length === 0) {
          return;
        }
        
        // 如果是Word文件选择，验证文件格式（只允许.docx文件）
        if (isWordFile) {
          const invalidFiles = [];
          const validFiles = [];
          
          files.forEach(file => {
            const fileName = file.name || '';
            const ext = fileName.split('.').pop().toLowerCase();
            if (ext === 'docx') {
              validFiles.push({
                name: file.name,
                path: file.path,
                size: file.size,
                formattedSize: this.formatFileSize(file.size),
                type: this.getFileType(file.name)
              });
            } else {
              invalidFiles.push(fileName);
            }
          });
          
          // 如果有无效格式的文件，提示用户
          if (invalidFiles.length > 0) {
            wx.showToast({
              title: `只能上传.docx格式文件，已跳过：${invalidFiles.join('、')}`,
              icon: 'none',
              duration: 3000
            });
          }
          
          // 只添加有效文件
          if (validFiles.length > 0) {
            that.setData({
              fileList: [...that.data.fileList, ...validFiles]
            });
          }
        } else {
          // 非Word文件选择，直接添加（如PDF等）
          const newFiles = files.map(file => ({
            name: file.name,
            path: file.path,
            size: file.size,
            formattedSize: this.formatFileSize(file.size),
            type: this.getFileType(file.name)
          }));
          
          that.setData({
            fileList: [...that.data.fileList, ...newFiles]
          });
        }
      },
      fail: (err) => {
        console.error('选择文件失败', err);
        if (err.errMsg && !err.errMsg.includes('cancel')) {
          wx.showToast({
            title: '选择文件失败',
            icon: 'none',
            duration: 2000
          });
        }
      }
    });
  },

  /**
   * 获取文件类型
   * @param {String} fileName 文件名
   */
  getFileType(fileName) {
    const ext = fileName.split('.').pop().toLowerCase();
    if (['doc', 'docx'].includes(ext)) {
      return 'word';
    } else if (ext === 'pdf') {
      return 'pdf';
    }
    return 'unknown';
  },

  /**
   * 删除文件
   */
  onDeleteFile(e) {
    const index = e.currentTarget.dataset.index;
    const fileList = this.data.fileList;
    fileList.splice(index, 1);
    this.setData({
      fileList: fileList
    });
  },

  /**
   * 跳转到批量上传教程
   */
  onTutorialTap() {
    wx.navigateTo({
      url: '/pages/batchUploadTutorial/batchUploadTutorial'
    });
  },

  /**
   * 修复UTF-8编码问题
   * 当微信小程序错误地将UTF-8编码的响应解析为ISO-8859-1时，使用此函数修复
   * 原理：将字符串按ISO-8859-1转换为字节数组，然后按UTF-8重新解析
   * @param {string} str 可能编码错误的字符串
   * @returns {string} 修复后的字符串
   */
  fixUtf8Encoding(str) {
    if (typeof str !== 'string') {
      return str;
    }
    
    try {
      // 将字符串按ISO-8859-1编码转换为字节数组
      const bytes = [];
      for (let i = 0; i < str.length; i++) {
        bytes.push(str.charCodeAt(i) & 0xFF);
      }
      
      // 将字节数组按UTF-8编码重新解析为字符串
      let utf8Str = '';
      let i = 0;
      while (i < bytes.length) {
        const byte = bytes[i];
        
        if (byte < 0x80) {
          // ASCII字符，直接使用
          utf8Str += String.fromCharCode(byte);
          i++;
        } else if ((byte & 0xE0) === 0xC0) {
          // 2字节UTF-8字符 (110xxxxx 10xxxxxx)
          if (i + 1 < bytes.length && (bytes[i + 1] & 0xC0) === 0x80) {
            const codePoint = ((byte & 0x1F) << 6) | (bytes[i + 1] & 0x3F);
            utf8Str += String.fromCharCode(codePoint);
            i += 2;
          } else {
            // 不完整的UTF-8序列，保留原字符
            utf8Str += String.fromCharCode(byte);
            i++;
          }
        } else if ((byte & 0xF0) === 0xE0) {
          // 3字节UTF-8字符 (1110xxxx 10xxxxxx 10xxxxxx)
          if (i + 2 < bytes.length && 
              (bytes[i + 1] & 0xC0) === 0x80 && 
              (bytes[i + 2] & 0xC0) === 0x80) {
            const codePoint = ((byte & 0x0F) << 12) | 
                             ((bytes[i + 1] & 0x3F) << 6) | 
                             (bytes[i + 2] & 0x3F);
            utf8Str += String.fromCharCode(codePoint);
            i += 3;
          } else {
            // 不完整的UTF-8序列，保留原字符
            utf8Str += String.fromCharCode(byte);
            i++;
          }
        } else if ((byte & 0xF8) === 0xF0) {
          // 4字节UTF-8字符 (11110xxx 10xxxxxx 10xxxxxx 10xxxxxx)
          if (i + 3 < bytes.length && 
              (bytes[i + 1] & 0xC0) === 0x80 && 
              (bytes[i + 2] & 0xC0) === 0x80 && 
              (bytes[i + 3] & 0xC0) === 0x80) {
            const codePoint = ((byte & 0x07) << 18) | 
                             ((bytes[i + 1] & 0x3F) << 12) | 
                             ((bytes[i + 2] & 0x3F) << 6) | 
                             (bytes[i + 3] & 0x3F);
            // JavaScript的String.fromCharCode只能处理BMP字符（0-0xFFFF）
            // 对于超出BMP的字符，需要使用代理对
            if (codePoint > 0xFFFF) {
              const surrogate1 = 0xD800 + ((codePoint - 0x10000) >> 10);
              const surrogate2 = 0xDC00 + ((codePoint - 0x10000) & 0x3FF);
              utf8Str += String.fromCharCode(surrogate1, surrogate2);
            } else {
              utf8Str += String.fromCharCode(codePoint);
            }
            i += 4;
          } else {
            utf8Str += String.fromCharCode(byte);
            i++;
          }
        } else {
          // 无效的UTF-8起始字节，保留原字符
          utf8Str += String.fromCharCode(byte);
          i++;
        }
      }
      
      return utf8Str;
    } catch (e) {
      // 如果修复失败，返回原字符串
      console.error('修复UTF-8编码失败:', e);
      return str;
    }
  },

  /**
   * 修复JSON字符串中的UTF-8编码问题并解析
   * @param {string} jsonStr JSON字符串
   * @returns {object} 解析后的对象
   */
  parseJsonWithUtf8Fix(jsonStr) {
    try {
      // 先尝试直接解析
      return JSON.parse(jsonStr);
    } catch (e) {
      // 如果解析失败，尝试修复编码后再解析
      try {
        const fixedStr = this.fixUtf8Encoding(jsonStr);
        return JSON.parse(fixedStr);
      } catch (e2) {
        console.error('修复编码后仍无法解析JSON:', e2);
        throw e;
      }
    }
  },

  /**
   * 上传文件
   */
  onUpload() {
    const that = this;
    const fileList = that.data.fileList;
    
    if (fileList.length === 0) {
      wx.showToast({
        title: '请先选择文件',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 过滤出 docx 文件（后端接口只支持 docx）
    const docxFiles = fileList.filter(file => file.type === 'word');
    if (docxFiles.length === 0) {
      wx.showToast({
        title: '请选择 Word 文件（.docx）',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    const token = that.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
    if (!token) {
      return;
    }

    that.setData({ uploading: true });
    wx.showLoading({
      title: '上传中...',
      mask: true
    });

    // 逐个上传文件
    let uploadCount = 0;
    let successCount = 0;
    let failCount = 0;
    let totalItems = 0; // 解析出的记忆项总数
    let allMemoryItems = []; // 收集所有上传成功的记忆项

    const uploadNext = () => {
      if (uploadCount >= docxFiles.length) {
        // 所有文件上传完成
        wx.hideLoading();
        that.setData({ uploading: false });
        
        if (successCount > 0) {
          let message = `成功上传 ${successCount} 个文件`;
          if (totalItems > 0) {
            message += `，共解析出 ${totalItems} 条记忆项`;
          }
          wx.showToast({
            title: message,
            icon: 'success',
            duration: 3000
          });
          
          // 如果有解析出的记忆项，跳转到预览页面
          if (allMemoryItems.length > 0) {
            // 使用本地存储传递数据，避免URL参数长度限制
            const storageKey = 'previewMemoryItems_' + Date.now();
            wx.setStorageSync(storageKey, allMemoryItems);
            setTimeout(() => {
              wx.navigateTo({
                url: `/pages/previewMemory/previewMemory?storageKey=${storageKey}`
              });
            }, 1500);
          } else {
            // 清空文件列表
            that.setData({ fileList: [] });
          }
        } else {
          // 清空文件列表
          that.setData({ fileList: [] });
        }
        
        if (failCount > 0) {
          wx.showToast({
            title: `${failCount} 个文件上传失败`,
            icon: 'none',
            duration: 2000
          });
        }
        
        return;
      }

      const file = docxFiles[uploadCount];
      uploadCount++;

      wx.uploadFile({
        url: `${api.BASE_URL}/memoryItems/memory/import-docx`,
        filePath: file.path,
        name: 'file',
        header: {
          'satoken': token
        },
        success: (res) => {
          try {
            // 使用修复函数来解析JSON，处理UTF-8编码问题
            const data = typeof res.data === 'string' 
              ? that.parseJsonWithUtf8Fix(res.data) 
              : res.data;
            if (res.statusCode === 200 && data.code === 1) {
              successCount++;
              // 统计解析出的记忆项数量并收集数据
              if (data.data && Array.isArray(data.data)) {
                totalItems += data.data.length;
                // 将当前文件解析出的记忆项添加到总列表
                allMemoryItems = allMemoryItems.concat(data.data);
              }
              console.log('上传成功，解析结果：', data.data);
            } else {
              failCount++;
              const errorMsg = data.message || '上传失败';
              console.error('上传失败', errorMsg);
              wx.showToast({
                title: `${file.name}: ${errorMsg}`,
                icon: 'none',
                duration: 2000
              });
            }
          } catch (e) {
            failCount++;
            console.error('解析响应失败', e);
            wx.showToast({
              title: `${file.name}: 解析响应失败`,
              icon: 'none',
              duration: 2000
            });
          }
          uploadNext();
        },
        fail: (err) => {
          failCount++;
          console.error('上传失败', err);
          wx.showToast({
            title: `${file.name}: 上传失败`,
            icon: 'none',
            duration: 2000
          });
          uploadNext();
        }
      });
    };

    uploadNext();
  },

  /**
   * 格式化文件大小
   */
  formatFileSize(size) {
    if (size < 1024) {
      return size + 'B';
    } else if (size < 1024 * 1024) {
      return (size / 1024).toFixed(2) + 'KB';
    } else {
      return (size / (1024 * 1024)).toFixed(2) + 'MB';
    }
  },

  /**
   * 生命周期：设置统一导航栏占位
   */
  onLoad() {
    navBarUtils.setPageNavBarData(this);
  },

  /**
   * 获取用户 token
   * @param {Object} options
   */
  getUserToken(options = {}) {
    const { redirectOnEmpty = false, toastOnEmpty = false } = options;
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    if (!token) {
      if (toastOnEmpty) {
        wx.showToast({
          title: '请先登录',
          icon: 'none',
          duration: 2000
        });
      }
      if (redirectOnEmpty) {
        wx.navigateTo({
          url: '/pages/login/login'
        });
      }
    }
    return token;
  }
});

