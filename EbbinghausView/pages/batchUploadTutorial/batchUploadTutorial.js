Page({
  data: {
    navBarHeight: 88,
    rules: [
      '1. 标题由《标题》开始，《标题E》结尾；为保证预览效果，建议控制在 10 个字以内，超出部分可能被截断。',
      '2. 提示词以《提示词》开始，《提示词E》结尾，字数不受限制。',
      '3. 内容模块依次使用成对标签，例如《模块1》…《模块1E》《模块2》…《模块2E》。',
      '4. Word、TXT 和 Markdown 的卡片之间用单独一行的 ### 分隔。TXT 和 Markdown 请使用 UTF-8 编码。',
      '5. Excel 每行填写一张卡片，标题和正文必填。配图请放在该行的内容列，可参照模板预留换行位置。'
    ],
    errors: [
      '1. 只上传一个或者上传不完全：### 没放在单独一行',
      '2. 如仍有疑问，可通过「我的 → 反馈建议」提交反馈。'
    ],
    steps: [
      {
        title: '整理要上传的记忆',
        desc: '建议使用“问题 + 答案”或“术语 + 释义”的格式，方便预览和复习。'
      },
      {
        title: '选择上传格式',
        desc: '支持 Word（.docx）、TXT（.txt）、Markdown（.md）和 Excel（.xlsx）。Excel 模板可在格式选择弹窗下载，上传前请用自己的内容替换示例。'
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
        desc: '解析完成后可逐条核对、编辑。点击上传按钮并选择分类，保存当前批次。还有待解析内容时，保存后会继续预览下一批。'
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

