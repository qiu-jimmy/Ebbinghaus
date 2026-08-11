<template>
  <view class="container">
    <view class="header">
      <text class="title">小程序分享功能演示</text>
      <text class="subtitle">支持分享给朋友和分享到朋友圈</text>
    </view>

    <view class="content">
      <view class="share-info">
        <text class="info-title">当前分享配置：</text>
        <view class="info-item">
          <text class="label">标题：</text>
          <text class="value">{{ share.title }}</text>
        </view>
        <view class="info-item">
          <text class="label">路径：</text>
          <text class="value">{{ share.path }}</text>
        </view>
        <view class="info-item">
          <text class="label">描述：</text>
          <text class="value">{{ share.desc }}</text>
        </view>
      </view>

      <view class="buttons">
        <button 
          class="share-btn primary"
          open-type="share"
          :data-title="customShare.title"
          :data-path="customShare.path"
          :data-image-url="customShare.imageUrl"
        >
          自定义分享给朋友
        </button>
        
        <button 
          class="share-btn secondary"
          @click="updateShareConfig"
        >
          更新分享配置
        </button>
        
        <button 
          class="share-btn info"
          @click="showShareMenu"
        >
          显示分享菜单
        </button>
      </view>

      <view class="tips">
        <view class="tip-title">💡 使用提示：</view>
        <view class="tip-item">1. 点击右上角"..."可以看到分享选项</view>
        <view class="tip-item">2. "分享给朋友"功能已自动开启</view>
        <view class="tip-item">3. "分享到朋友圈"需要在支持的微信版本中使用</view>
        <view class="tip-item">4. 可以通过按钮触发自定义分享</view>
      </view>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      // 自定义分享数据（用于按钮分享）
      customShare: {
        title: '这是自定义分享标题',
        path: '/pages/index/index?from=custom',
        imageUrl: ''
      }
    }
  },
  
  onLoad(options) {
    console.log('页面加载参数:', options);
    
    // 如果是从分享进入的，可以根据参数做相应处理
    if (options.from === 'custom') {
      uni.showToast({
        title: '通过自定义分享进入',
        icon: 'none'
      });
    }
  },

  methods: {
    /**
     * 更新分享配置
     */
    updateShareConfig() {
      const newConfig = {
        title: '更新后的分享标题 - ' + new Date().getTime(),
        desc: '这是更新后的分享描述',
        path: '/pages/index/index?updated=' + Date.now()
      };
      
      this.setShareConfig(newConfig);
      
      uni.showToast({
        title: '分享配置已更新',
        icon: 'success'
      });
    },

    /**
     * 显示分享菜单
     */
    showShareMenu() {
      // #ifdef MP-WEIXIN
      wx.showShareMenu({
        withShareTicket: true,
        menus: ['shareAppMessage', 'shareTimeline'],
        success: (res) => {
          console.log('分享菜单显示成功:', res);
          uni.showToast({
            title: '请点击右上角分享',
            icon: 'none'
          });
        },
        fail: (res) => {
          console.log('分享菜单显示失败:', res);
          uni.showToast({
            title: '分享菜单显示失败',
            icon: 'none'
          });
        }
      });
      // #endif
      
      // #ifndef MP-WEIXIN
      uni.showToast({
        title: '仅支持微信小程序',
        icon: 'none'
      });
      // #endif
    }
  }
}
</script>

<style scoped>
.container {
  padding: 40rpx;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.header {
  text-align: center;
  margin-bottom: 60rpx;
}

.title {
  display: block;
  font-size: 48rpx;
  font-weight: bold;
  color: #ffffff;
  margin-bottom: 20rpx;
}

.subtitle {
  display: block;
  font-size: 28rpx;
  color: #e0e0e0;
}

.content {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 40rpx;
  box-shadow: 0 10rpx 30rpx rgba(0, 0, 0, 0.1);
}

.share-info {
  margin-bottom: 40rpx;
  padding: 30rpx;
  background: #f8f9fa;
  border-radius: 15rpx;
}

.info-title {
  display: block;
  font-size: 32rpx;
  font-weight: bold;
  color: #333;
  margin-bottom: 20rpx;
}

.info-item {
  display: flex;
  margin-bottom: 15rpx;
  align-items: flex-start;
}

.label {
  font-size: 28rpx;
  color: #666;
  min-width: 100rpx;
  font-weight: 500;
}

.value {
  font-size: 28rpx;
  color: #333;
  flex: 1;
  word-break: break-all;
}

.buttons {
  margin-bottom: 40rpx;
}

.share-btn {
  width: 100%;
  height: 88rpx;
  border-radius: 44rpx;
  font-size: 32rpx;
  font-weight: 500;
  margin-bottom: 20rpx;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #ffffff;
}

.secondary {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: #ffffff;
}

.info {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  color: #ffffff;
}

.tips {
  padding: 30rpx;
  background: #fff3cd;
  border-radius: 15rpx;
  border-left: 8rpx solid #ffc107;
}

.tip-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #856404;
  margin-bottom: 20rpx;
}

.tip-item {
  font-size: 26rpx;
  color: #856404;
  line-height: 1.6;
  margin-bottom: 10rpx;
}

.tip-item:last-child {
  margin-bottom: 0;
}
</style>
