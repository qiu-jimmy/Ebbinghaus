/**
 * 添加记忆内容页面逻辑
 * 严格按照Figma设计稿实现
 */
const api = require('../../utils/api.js');
Page({
  data: {
    // 导航栏高度（状态栏+老实境）
    navBarHeight: 0,
    statusBarHeight: 0,

    // 表单数据
    title: '', // 标题
    contentPrompt: '', // 内容提示词
    startDate: '', // 开始日期
    selectedCurve: '', // 选择的曲线
    contentModules: [], // 内容模块列表
    images: [], // 图片列表
    needReview: true, // 今日是否需要推送复习（默认是）

    // 下拉选择器相关
    showDatePicker: false,
    showCurvePicker: false,
    selectedCurveIndex: 0,
    needReviewIndex: 0, // 推送复习选择索引（0-是，1-否）
    needReviewText: '是', // 推送复习显示文本
    // 推送复习选项列表
    needReviewList: ['是', '否'],
    // 深色底部选择器状态
    darkPicker: {
      visible: false,
      field: '',
      mode: 'selector',
      title: '请选择',
      range: [],
      value: 0,
      dateValue: '',
      startDate: ''
    },
    
    // 曲线列表（预设）
    curveList: [
      '艾宾浩斯曲线',
      '自定义曲线1',
      '自定义曲线2'
    ],
    
    // 曲线对象列表（包含id和name）
    curveListFull: [],

    // 分类ID（从上一个页面传递）
    categoryId: null,
    
    // 是否从内容管理页面进入
    fromContentManage: false,
    
    // 分类相关
    categoryList: [], // 分类列表
    categoryListNames: [], // 分类名称列表（用于picker）
    selectedCategoryIndex: 0, // 选中的分类索引
    selectedCategoryName: '', // 选中的分类名称
    selectedCategoryId: null // 选中的分类ID
  },

  onLoad(options) {
    // 接收分类ID
    if (options.categoryId) {
      this.setData({
        categoryId: options.categoryId
      });
    }

    // 判断是否从内容管理页面进入
    if (options.fromContentManage === '1') {
      this.setData({
        fromContentManage: true
      });
      // 加载分类列表
      this.loadCategoryList();
    }

    // 获取系统信息，计算导航栏高度
    this.calculateNavBarHeight();
    
    // 设置当前日期
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    this.setData({
      startDate: `${year}-${month}-${day}`
    });
    
    // 加载曲线列表
    this.loadCurves();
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
   * 标题输入（限制20个字）
   */
  onTitleInput(e) {
    const value = e.detail.value;
    // 限制标题最多20个字
    if (value.length > 500) {
      // 如果超过20个字，截断到20个字
      const truncatedValue = value.substring(0, 500);
      this.setData({
        title: truncatedValue
      });
      // 提示用户已超过最大长度
      wx.showToast({
        title: '标题最多500个字',
        icon: 'none',
        duration: 1500
      });
    } else {
      this.setData({
        title: value
      });
    }
  },

  /**
   * 内容提示词输入（限制200个字）
   */
  onContentPromptInput(e) {
    const value = e.detail.value;
    // 限制提示词最多200个字
    if (value.length > 500) {
      // 如果超过200个字，截断到200个字
      const truncatedValue = value.substring(0, 500);
      this.setData({
        contentPrompt: truncatedValue
      });
      // 提示用户已超过最大长度
      wx.showToast({
        title: '提示词最多500个字',
        icon: 'none',
        duration: 1500
      });
    } else {
      this.setData({
        contentPrompt: value
      });
    }
  },

  /**
   * 选择日期
   */
  onDateChange(e) {
    this.setData({
      startDate: e.detail.value
    });
  },

  /**
   * 加载曲线列表（从后端获取）
   */
  loadCurves() {
    const that = this;
    
    console.log('========================================');
    console.log('loadCurves方法开始执行');
    console.log('========================================');
    
    // 从本地存储获取token
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    
    if (!token) {
      console.log('用户未登录，无法获取曲线列表');
      // 如果未登录，使用默认曲线列表
      that.setData({
        curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
        selectedCurve: '',
        selectedCurveIndex: 0
      });
      return;
    }

    // 向后端发送请求获取曲线列表
    wx.request({
      url: api.BASE_URL + '/curves/getCurves',
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        'satoken': token  // 携带登录token
      },
      success: (res) => {
        console.log('获取曲线列表响应:', res);
        
        if (res.statusCode === 200) {
          // 请求成功
          let curvesList = [];
          
          // 兼容不同的返回格式
          let curvesArray = [];
          if (res.data.code === 1 && res.data.data) {
            // 如果返回的是包装对象 {code: 1, data: [...]}
            curvesArray = res.data.data;
            // 提取曲线名称到列表
            curvesList = curvesArray.map(curve => curve.name);
            console.log('提取的曲线名称列表:', curvesList);
          } else if (Array.isArray(res.data)) {
            // 如果直接返回数组
            curvesArray = res.data;
            curvesList = curvesArray.map(curve => curve.name);
          }
          
          // 如果获取到曲线列表，更新数据并默认选中「标准艾宾浩斯曲线」（若不存在则默认选第 1 条）
          if (curvesList.length > 0) {
            const defaultIdx = curvesList.indexOf('标准艾宾浩斯曲线');
            const targetIdx = defaultIdx !== -1 ? defaultIdx : 0;
            that.setData({
              curveList: curvesList,
              curveListFull: curvesArray, // 保存完整的曲线对象列表
              selectedCurve: curvesList[targetIdx],
              selectedCurveIndex: targetIdx
            });
            
            console.log('曲线列表加载成功，共', curvesList.length, '条曲线');
          } else {
            // 如果没有获取到数据，使用默认列表
            console.log('后端返回的曲线列表为空，使用默认列表');
            that.setData({
              curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
              selectedCurve: '',
              selectedCurveIndex: 0
            });
          }
        } else {
          // 请求失败，使用默认列表
          console.error('获取曲线列表失败:', res);
          that.setData({
            curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
            selectedCurve: '',
            selectedCurveIndex: 0
          });
        }
      },
      fail: (err) => {
        console.error('请求曲线列表失败:', err);
        // 使用默认列表
        that.setData({
          curveList: ['艾宾浩斯曲线', '自定义曲线1', '自定义曲线2'],
          selectedCurve: '',
          selectedCurveIndex: 0
        });
      }
    });
  },

  /**
   * 选择曲线
   */
  /**
   * 深色底部选择器：打开 / 取消 / 确认
   */
  openDatePicker() {
    this.setData({
      darkPicker: {
        visible: true,
        field: 'date',
        mode: 'date',
        title: '选择开始日期',
        range: [],
        value: 0,
        dateValue: this.data.startDate,
        startDate: this.data.startDate
      }
    });
  },

  openCurvePicker() {
    this.setData({
      darkPicker: {
        visible: true,
        field: 'curve',
        mode: 'selector',
        title: '选择记忆曲线',
        range: this.data.curveList || [],
        value: Number(this.data.selectedCurveIndex) || 0,
        dateValue: '',
        startDate: ''
      }
    });
  },

  openCategoryPicker() {
    this.setData({
      darkPicker: {
        visible: true,
        field: 'category',
        mode: 'selector',
        title: '选择分类',
        range: this.data.categoryListNames || [],
        value: Number(this.data.selectedCategoryIndex) || 0,
        dateValue: '',
        startDate: ''
      }
    });
  },

  openNeedReviewPicker() {
    this.setData({
      darkPicker: {
        visible: true,
        field: 'needReview',
        mode: 'selector',
        title: '今日是否推送复习',
        range: this.data.needReviewList || ['是', '否'],
        value: Number(this.data.needReviewIndex) || 0,
        dateValue: '',
        startDate: ''
      }
    });
  },

  onDarkPickerCancel() {
    this.setData({ 'darkPicker.visible': false });
  },

  onDarkPickerConfirm(e) {
    const field = this.data.darkPicker.field;
    const value = e.detail ? e.detail.value : 0;
    this.setData({ 'darkPicker.visible': false });
    const fakeEvent = { detail: { value } };
    if (field === 'date') {
      this.onDateChange(fakeEvent);
    } else if (field === 'curve') {
      this.onCurveChange(fakeEvent);
    } else if (field === 'category') {
      this.onCategoryChange(fakeEvent);
    } else if (field === 'needReview') {
      this.onNeedReviewChange(fakeEvent);
    }
  },

  onCurveChange(e) {
    const idx = Number(e.detail.value) || 0;
    this.setData({
      selectedCurve: this.data.curveList[idx] || '',
      selectedCurveIndex: idx
    });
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
      console.log('用户未登录，无法获取分类列表');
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
          
          // 提取分类名称列表
          const categoryNames = categoryList.map(category => category.name);
          
          // 更新页面数据
          that.setData({
            categoryList: categoryList,
            categoryListNames: categoryNames
          });
          
          console.log('分类列表加载成功，共', categoryList.length, '个分类');
        } else {
          console.error('获取分类列表失败:', res);
          wx.showToast({
            title: '获取分类列表失败',
            icon: 'none',
            duration: 2000
          });
        }
      },
      fail: (err) => {
        console.error('请求分类列表失败:', err);
        wx.showToast({
          title: '网络请求失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 选择分类
   */
  onCategoryChange(e) {
    const index = e.detail.value;
    const categoryList = this.data.categoryList;
    
    if (categoryList && categoryList.length > 0 && index < categoryList.length) {
      const selectedCategory = categoryList[index];
      this.setData({
        selectedCategoryIndex: index,
        selectedCategoryName: selectedCategory.name,
        selectedCategoryId: selectedCategory.id,
        categoryId: selectedCategory.id // 同时更新 categoryId，用于保存
      });
    }
  },

  /**
   * 选择今日是否需要推送复习
   */
  onNeedReviewChange(e) {
    const index = e.detail.value;
    const isYes = index === 0; // 0表示"是"，1表示"否"
    this.setData({
      needReviewIndex: index,
      needReviewText: this.data.needReviewList[index],
      needReview: isYes
    });
  },

  /**
   * 添加模块（直接添加新文本模块）
   */
  addModule() {
    const contentModules = this.data.contentModules;
    
    // 创建新文本模块对象
    const newModule = {
      id: Date.now(), // 使用时间戳作为唯一ID
      type: 'text',
      content: ''
    };

    // 添加到模块列表
    contentModules.push(newModule);

    this.setData({
      contentModules: contentModules
    });
  },

  /**
   * 上移模块
   */
  moveModuleUp(e) {
    const index = e.currentTarget.dataset.index;
    const contentModules = this.data.contentModules;
    
    if (index === 0) {
      return;
    }

    // 交换位置
    const temp = contentModules[index];
    contentModules[index] = contentModules[index - 1];
    contentModules[index - 1] = temp;

    this.setData({
      contentModules: contentModules
    });
  },

  /**
   * 下移模块
   */
  moveModuleDown(e) {
    const index = e.currentTarget.dataset.index;
    const contentModules = this.data.contentModules;
    
    if (index === contentModules.length - 1) {
      return;
    }

    // 交换位置
    const temp = contentModules[index];
    contentModules[index] = contentModules[index + 1];
    contentModules[index + 1] = temp;

    this.setData({
      contentModules: contentModules
    });
  },

  /**
   * 删除模块
   */
  deleteModule(e) {
    const index = e.currentTarget.dataset.index;
    const contentModules = this.data.contentModules;
    
    // 直接删除，不弹出确认框
    contentModules.splice(index, 1);
    this.setData({
      contentModules: contentModules
    });
  },

  /**
   * 模块内容输入
   */
  onModuleInput(e) {
    const index = e.currentTarget.dataset.index;
    const value = e.detail.value;
    const contentModules = this.data.contentModules;
    
    // 更新指定模块的内容
    contentModules[index].content = value;
    
    this.setData({
      contentModules: contentModules
    });
  },

  /**
   * 添加图片
   * 将选择的图片添加到最后一个模块中
   */
  addImage() {
    const that = this;
    
    wx.chooseImage({
      count: 1, // 每次只选择一张图片
      sizeType: ['compressed', 'original'], // 支持原图和压缩图
      sourceType: ['album', 'camera'],
      success: (res) => {
        console.log('选择的图片:', res.tempFilePaths);
        const imagePath = res.tempFilePaths[0];

          // 统一将本地/临时路径先记录到模块，保存时再判断是否需要上传
        
        // 获取图片信息（宽度和高度）
        wx.getImageInfo({
          src: imagePath,
          success: (imageInfo) => {
            console.log('图片信息:', imageInfo);
            
            // 获取最后一个模块
            const contentModules = that.data.contentModules;
            let lastModule = null;
            
            // 如果没有模块，创建一个新的图片模块
            if (contentModules.length === 0) {
              lastModule = {
                id: Date.now(),
                type: 'image',
                imageUrl: imagePath,
                imageWidth: imageInfo.width,
                imageHeight: imageInfo.height
              };
              contentModules.push(lastModule);
            } else {
              // 获取最后一个模块
              const lastIndex = contentModules.length - 1;
              lastModule = contentModules[lastIndex];
              
              // 如果最后一个模块是文本类型，创建一个新的图片模块
              if (lastModule.type === 'text') {
                lastModule = {
                  id: Date.now(),
                  type: 'image',
                  imageUrl: imagePath,
                  imageWidth: imageInfo.width,
                  imageHeight: imageInfo.height
                };
                contentModules.push(lastModule);
              } else if (lastModule.type === 'image') {
                // 如果最后一个模块已经是图片类型，替换图片
                lastModule.imageUrl = imagePath;
                lastModule.imageWidth = imageInfo.width;
                lastModule.imageHeight = imageInfo.height;
              }
            }
            
            // 更新数据
            that.setData({
              contentModules: contentModules
            });
            
            console.log('图片已添加到最后一个模块');
          },
          fail: (err) => {
            console.error('获取图片信息失败:', err);
            wx.showToast({
              title: '图片加载失败',
              icon: 'none',
              duration: 2000
            });
          }
        });
      },
      fail: (err) => {
        console.error('选择图片失败:', err);
        wx.showToast({
          title: '选择图片失败',
          icon: 'none',
          duration: 2000
        });
      }
    });
  },

  /**
   * 预览图片
   */
  previewImage(e) {
    const currentUrl = e.currentTarget.dataset.url;
    const urls = e.currentTarget.dataset.urls;
    wx.previewImage({
      current: currentUrl,
      urls: urls
    });
  },

  /**
   * 删除图片
   */
  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    this.setData({
      images: images
    });
  },

  /**
   * 上传图片到阿里云
   * @param {string} imagePath 本地图片路径
   * @param {string} token 登录token
   * @returns {Promise} 返回图片URL
   */
  uploadImageToAliyun(imagePath, token) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: api.BASE_URL + '/user/uploadImage',
        filePath: imagePath,
        name: 'file',
        header: {
          'satoken': token
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            if (data.code === 1 && data.data) {
              console.log('图片上传成功，URL:', data.data);
              resolve(data.data);
            } else {
              console.error('图片上传失败:', data);
              reject(new Error(data.msg || '图片上传失败'));
            }
          } catch (e) {
            console.error('解析上传响应失败:', e);
            reject(new Error('解析响应失败'));
          }
        },
        fail: (err) => {
          console.error('上传图片请求失败:', err);
          reject(err);
        }
      });
    });
  },

  /**
   * 判断是否为需要上传的临时/本地图片路径
   * - 开发者工具: http://tmp/..., 127.0.0.1/__tmp__
   * - 真机: wxfile://
   * - 其他本地文件标记: file://
   */
  isTemporaryImagePath(path) {
    if (!path || typeof path !== 'string') return false;
    const lower = path.toLowerCase();
    return (
      lower.startsWith('wxfile://') ||
      lower.startsWith('file://') ||
      lower.startsWith('http://tmp/') ||
      lower.includes('127.0.0.1') ||
      lower.includes('/__tmp__/')
    );
  },

  /**
   * 根据曲线名称获取曲线ID
   * @param {string} curveName 曲线名称
   * @returns {number|null} 曲线ID
   */
  getCurveIdByName(curveName) {
    const curveListFull = this.data.curveListFull;
    const curve = curveListFull.find(c => c.name === curveName);
    return curve ? curve.id : null;
  },

  /**
   * 保存记忆内容
   */
  async saveMemory() {
    const that = this;

    // 验证表单
    if (!that.data.title || that.data.title.trim() === '') {
      wx.showToast({
        title: '请填写标题',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    if (!that.data.contentPrompt || that.data.contentPrompt.trim() === '') {
      wx.showToast({
        title: '请填写内容提示词',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    if (!that.data.selectedCurve) {
      wx.showToast({
        title: '请选择记忆曲线',
        icon: 'none',
        duration: 2000
      });
      return;
    }

    // 验证分类信息
    // 如果是从内容管理页面进入，必须选择分类
    if (that.data.fromContentManage) {
      if (!that.data.selectedCategoryId || !that.data.categoryId) {
        wx.showToast({
          title: '请选择分类',
          icon: 'none',
          duration: 2000
        });
        return;
      }
    } else {
      // 如果不是从内容管理进入，也需要有分类ID（可能是从其他页面传递的）
      if (!that.data.categoryId) {
        wx.showToast({
          title: '缺少分类信息',
          icon: 'none',
          duration: 2000
        });
        return;
      }
    }

    // 验证是否有内容模块
    if (!that.data.contentModules || that.data.contentModules.length === 0) {
      wx.showToast({
        title: '请至少添加一个内容模块',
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
      title: '保存中...',
      mask: true
    });

    try {
      console.log('========================================');
      console.log('saveMemory方法开始执行');
      console.log('========================================');
      
      // 获取曲线ID
      const curveId = that.getCurveIdByName(that.data.selectedCurve);
      if (!curveId) {
        wx.hideLoading();
        wx.showToast({
          title: '获取复习曲线失败',
          icon: 'none',
          duration: 2000
        });
        return;
      }
      
      console.log('标题:', that.data.title);
      console.log('内容提示词:', that.data.contentPrompt);
      console.log('开始日期:', that.data.startDate);
      console.log('选择的曲线:', that.data.selectedCurve);
      console.log('曲线ID:', curveId);
      console.log('分类ID:', that.data.categoryId);
      console.log('内容模块数量:', that.data.contentModules.length);

      // 处理内容模块，上传图片并组装content
      const contentParts = [];
      for (let i = 0; i < that.data.contentModules.length; i++) {
        const module = that.data.contentModules[i];
        
        if (module.type === 'text') {
          // 文本模块，直接使用content
          if (module.content && module.content.trim()) {
            contentParts.push(module.content.trim());
          }
        } else if (module.type === 'image') {
          // 图片模块，需要先上传到阿里云
          if (module.imageUrl) {
            try {
              // 判断是否为临时/本地路径：是则上传；
              // 若为真正的线上地址（非临时）则直接使用。
              const url = module.imageUrl;
              if (that.isTemporaryImagePath(url)) {
                console.log('检测到临时本地路径，开始上传图片:', url);
                const imageUrl = await that.uploadImageToAliyun(url, token);
                contentParts.push(imageUrl);
                console.log('图片上传成功，URL:', imageUrl);
              } else if (url.startsWith('http://') || url.startsWith('https://')) {
                // 已经是线上可访问URL
                contentParts.push(url);
                console.log('使用已有的网络图片URL:', url);
              } else {
                // 兜底：未知前缀也按临时处理尝试上传
                console.log('未知图片路径前缀，尝试按临时路径上传:', url);
                const imageUrl = await that.uploadImageToAliyun(url, token);
                contentParts.push(imageUrl);
                console.log('图片上传成功，URL:', imageUrl);
              }
            } catch (error) {
              console.error('上传图片失败:', error);
              wx.hideLoading();
              wx.showToast({
                title: '上传图片失败',
                icon: 'none',
                duration: 2000
              });
              return;
            }
          }
        }
      }

      // 用 /!& 分隔所有模块内容
      const content = contentParts.join('/!&');
      console.log('组装后的content:', content);

      // 将开始日期字符串转换为LocalDate格式（后端需要的格式）
      const createdAt = that.data.startDate; // 格式应该是 YYYY-MM-DD

      // 构建请求数据
      const requestData = {
        categoryId: that.data.categoryId,
        title: that.data.title.trim(),
        hint: that.data.contentPrompt.trim(),
        curveId: curveId,
        createdAt: createdAt,
        content: content,
        needReview: that.data.needReview
      };

      console.log('请求URL: ' + api.BASE_URL + '/memoryItems/AddMemoryItems');
      console.log('请求方法: POST');
      console.log('请求数据:', requestData);

      // 向后端发送添加记忆内容的请求
      wx.request({
        url: api.BASE_URL + '/memoryItems/AddMemoryItems',
        method: 'POST',
        header: {
          'Content-Type': 'application/json',
          'satoken': token
        },
        data: requestData,
        success: (res) => {
          wx.hideLoading();
          console.log('添加记忆内容响应:', res);
          
          if (res.statusCode === 200) {
            if (res.data && res.data.code === 1) {
              console.log('记忆内容添加成功');
              wx.showToast({
                title: '添加成功',
                icon: 'success',
                duration: 2000
              });
              
              // 延迟返回上一页
              setTimeout(() => {
                wx.navigateBack();
              }, 2000);
            } else {
              console.error('添加失败:', res.data);
              wx.showToast({
                title: res.data.msg || '添加失败',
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
    } catch (error) {
      wx.hideLoading();
      console.error('保存过程中发生错误:', error);
      wx.showToast({
        title: '保存失败',
        icon: 'none',
        duration: 2000
      });
    }
  }
});

