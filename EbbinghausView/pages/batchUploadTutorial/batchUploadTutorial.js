Page({
  data: {
    navBarHeight: 88,
    rules: [
      '1. 标题由《标题》开始，《标题E》结尾；为保证预览效果，建议控制在 10 个字以内，超出部分可能被截断。',
      '2. 提示词以《提示词》开始，《提示词E》结尾，字数不受限制。',
      '3. 内容模块依次以《模块1》…《模块1E》《模块2》…《模块2E》成对出现；每个模块单独作为内容的一部分（暂不支持图片批量上传，可在预览页补充）。',
      '4. 不同内容之间使用单独一行的 ### 进行分隔。'
    ],
    errors: [
      '1. 只上传一个或者上传不完全：### 没放在单独一行',
      '2. 如仍有疑问，可通过「我的 → 反馈建议」提交反馈。'
    ],
    steps: [
      {
        title: '整理要上传的记忆',
        desc: '将每条记忆整理在 Word 文档中，建议使用“问题 + 答案”或“术语 + 释义”的格式，方便复习页面展示。'
      },
      {
        title: '确保文件为 .docx 格式',
        desc: '目前仅支持 .docx 格式的 Word 文档，若是其他格式请先另存或转换为 .docx 后再导入。'
      },
      {
        title: '按照规则向内容添加标识符（最重要）',
        desc: '按照规则向内容添加标识符才能识别出你的内容（规则在下方最后）'
      },
      {
        title: '控制单次文件大小',
        desc: '文档只截取需要上传的内容上传，内容不宜过长，避免上传失败或解析耗时过久。'
      },
      {
        title: '上传后预览',
        desc: '上传完成将跳转到预览页，请逐条确认并按需修改，确保记忆内容准确无误后在任意预览页最底部点击“上传全部”按钮即可。（上传完成后再我的-内容管理查看）'
      }
    ]
  },

  onLoad() {
    this.initNavBarHeight();
  },

  initNavBarHeight() {
    wx.getSystemInfo({
      success: (res) => {
        const { statusBarHeight, system } = res;
        // 44px is the standard custom nav bar height in iOS, 48 in Android
        const isIOS = /ios/i.test(system);
        const navBarHeight = (statusBarHeight || 20) + (isIOS ? 44 : 48);
        this.setData({ navBarHeight });
      },
      fail: () => {
        // fallback to default when system info is unavailable
        this.setData({ navBarHeight: 88 });
      }
    });
  },

  onBackTap() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({
        url: '/pages/plan/plan'
      });
    }
  }
});

