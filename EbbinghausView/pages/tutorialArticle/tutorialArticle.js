const DEFAULT_ARTICLE_URL = 'https://mp.weixin.qq.com/s/DGqRtcj8-s6_dN2_qBKR-A';
const navBarUtils = require('../../utils/navBar.js');

Page({
  data: {
    articleUrl: DEFAULT_ARTICLE_URL,
    // 导航栏标题（短标题用于显示，fullTitle 用于完整标题/tooltip）
    pageTitle: '教程文章',
    fullTitle: '教程文章 - 官方示例'
  },

  onLoad(options) {
    // 设置导航栏高度（如果 navBarUtils 可用）
    try {
      navBarUtils.setPageNavBarData(this, { log: false });
    } catch (e) {
      // 忽略 navBar 设置失败
    }

    // 支持通过参数传入页面标题和文章链接
    if (options) {
      if (options.url) {
        try {
          const decoded = decodeURIComponent(options.url);
          if (decoded) {
            this.setData({ articleUrl: decoded });
          }
        } catch (err) {
          console.warn('Failed to decode tutorial url', err);
        }
      }
      if (options.title) {
        const decodedTitle = decodeURIComponent(options.title || '');
        if (decodedTitle) {
          // 保留 fullTitle，pageTitle 做截断处理（保持简短）
          const short = decodedTitle.length > 12 ? decodedTitle.slice(0, 12) + '...' : decodedTitle;
          this.setData({
            fullTitle: decodedTitle,
            pageTitle: short
          });
        }
      }
    }
  },

  // 返回上一页
  goBack() {
    try {
      wx.navigateBack({ delta: 1 });
    } catch (e) {
      wx.switchTab({ url: '/pages/plan/plan' });
    }
  },

  // 分享按钮处理（简单提示，可以扩展为调用系统分享）
  onShare() {
    wx.showToast({
      title: '分享功能暂未实现',
      icon: 'none',
      duration: 1500
    });
  }
});

