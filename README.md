# 小程序分享功能实现

本项目实现了微信小程序的完整分享功能，包括**分享给朋友**和**分享到朋友圈**两种方式。

## 🚀 功能特性

- ✅ 全局分享配置，一次设置全项目可用
- ✅ 支持分享给朋友功能
- ✅ 支持分享到朋友圈功能（需微信支持）
- ✅ 自定义分享标题、描述、图片
- ✅ 按钮触发分享功能
- ✅ 分享成功/失败回调处理
- ✅ 支持页面级分享参数自定义

## 📁 项目结构

```
├── utils/
│   └── share.js          # 全局分享配置文件
├── pages/
│   └── index/
│       └── index.vue     # 示例页面
├── main.js               # 项目入口文件
└── README.md            # 说明文档
```

## 🛠️ 安装使用

### 1. 引入分享配置

在 `main.js` 中引入全局分享配置：

```javascript
import { createSSRApp } from 'vue'
import App from './App.vue'

// 引入全局分享配置
import share from '@/utils/share.js'

export function createApp() {
  const app = createSSRApp(App)
  
  // 全局混入分享功能
  app.mixin(share)
  
  return {
    app
  }
}
```

### 2. 配置分享参数

在 `utils/share.js` 中修改默认分享参数：

```javascript
share: {
    title: '我的小程序',                    // 分享标题
    path: '/pages/index/index',            // 分享路径
    imageUrl: '',                          // 分享图片URL
    desc: '欢迎使用我的小程序',              // 分享描述
    content: '精彩内容等你来体验'            // 分享内容
}
```

### 3. 页面中使用

引入配置后，所有页面自动具备分享功能：

```vue
<template>
  <view>
    <!-- 通过按钮触发分享 -->
    <button 
      open-type="share"
      :data-title="自定义标题"
      :data-path="自定义路径"
    >
      分享给朋友
    </button>
  </view>
</template>

<script>
export default {
  methods: {
    // 动态更新分享配置
    updateShare() {
      this.setShareConfig({
        title: '新的分享标题',
        desc: '新的分享描述'
      })
    }
  }
}
</script>
```

## 📋 API 说明

### 全局方法

| 方法名 | 参数 | 说明 |
|--------|------|------|
| `setShareConfig(config)` | `Object` | 动态设置分享配置 |
| `triggerShare(shareData)` | `Object` | 主动触发分享菜单 |

### 生命周期钩子

| 钩子名 | 说明 |
|--------|------|
| `onShareAppMessage(res)` | 分享给朋友时触发 |
| `onShareTimeline()` | 分享到朋友圈时触发 |

### 分享配置参数

| 参数 | 类型 | 说明 |
|------|------|------|
| `title` | `String` | 分享标题 |
| `path` | `String` | 分享页面路径 |
| `imageUrl` | `String` | 分享图片链接 |
| `desc` | `String` | 分享描述 |
| `content` | `String` | 分享内容 |

## 🎯 使用场景

### 场景1：全局默认分享

所有页面自动具备分享功能，使用默认配置。

### 场景2：页面自定义分享

```javascript
// 在页面的 onLoad 或 mounted 中
this.setShareConfig({
  title: '当前页面的分享标题',
  path: '/pages/detail/detail?id=123',
  desc: '当前页面的分享描述'
})
```

### 场景3：按钮触发分享

```vue
<button 
  open-type="share"
  data-title="按钮分享标题"
  data-path="/pages/custom/custom"
>
  自定义分享
</button>
```

## ⚠️ 注意事项

1. **朋友圈分享限制**：
   - 需要微信版本支持
   - 仅在真机上有效，开发者工具可能无法完全测试

2. **分享图片**：
   - 建议使用 HTTPS 链接
   - 图片尺寸建议 5:4 比例
   - 留空则使用页面截图

3. **分享路径**：
   - 必须是小程序内的有效页面路径
   - 可以携带参数，用于分享来源追踪

4. **平台兼容性**：
   - 主要适用于微信小程序
   - 其他平台可能需要额外适配

## 🔧 故障排除

### 问题1：分享按钮是灰色的

**原因**：页面没有正确配置分享功能

**解决方案**：
1. 确保已引入 `share.js` 配置
2. 检查 `main.js` 中的 mixin 配置
3. 确保页面中有 `onShareAppMessage` 方法

### 问题2：朋友圈分享不可用

**原因**：朋友圈分享功能未激活

**解决方案**：
```javascript
// 在页面 onLoad 中调用
wx.showShareMenu({
  withShareTicket: true,
  menus: ['shareAppMessage', 'shareTimeline']
})
```

### 问题3：分享图片不显示

**原因**：图片链接无效或格式不支持

**解决方案**：
1. 使用 HTTPS 链接
2. 确保图片可访问
3. 支持的格式：JPG、PNG

## 📚 参考资料

- [微信小程序分享官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/share.html)
- [分享到朋友圈官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/share-timeline.html)
- [原文参考链接](https://blog.csdn.net/weixin_47115388/article/details/135649920)

## 🤝 贡献

欢迎提交 Issue 和 Pull Request 来完善这个项目！

## 📄 许可证

MIT License
