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
