const navBarUtils = require('../../utils/navBar.js');

Page({
  data: {
    navBarHeight: 88,
    pageTitle: '使用教程',
    guideSteps: [
      {
        title: '第一步：创建记忆分类',
        desc: '在底部「计划」页面点击「添加分类」，可按学科或主题（如英语词汇、专业课、考证笔记等）建立专属分类。'
      },
      {
        title: '第二步：添加记忆内容',
        desc: '进入对应分类后可逐条录入标题、提示词、图文内容，或使用 Word（.docx）批量导入功能一次性整理多条记忆卡片。'
      },
      {
        title: '第三步：每日按曲线复习',
        desc: '在「复习」页面查看今日待复习卡片：先通过标题与提示词主动回忆，再点击遮罩核对答案。选择「记得」进入下一阶段，「模糊/不记得」会重新安排复习。'
      },
      {
        title: '第四步：自定义复习频率与模式',
        desc: '在「我的」页面中可随时调整艾宾浩斯复习曲线间隔（复习频率管理）、切换单次/循环复习模式，或在「内容管理」中暂停/恢复特定条目。'
      }
    ]
  },

  onLoad(options) {
    try {
      navBarUtils.setPageNavBarData(this, { log: false });
    } catch (e) {
      // 忽略 navBar 设置失败
    }

    if (options && options.title) {
      try {
        const decodedTitle = decodeURIComponent(options.title);
        if (decodedTitle) {
          const short = decodedTitle.length > 12 ? decodedTitle.slice(0, 12) + '...' : decodedTitle;
          this.setData({ pageTitle: short });
        }
      } catch (err) {
        // 保持默认标题
      }
    }
  },

  goBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack({ delta: 1 });
    } else {
      wx.switchTab({ url: '/pages/review/review' });
    }
  }
});
