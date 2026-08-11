/**
 * 小程序全局分享配置
 * 支持分享给朋友和分享到朋友圈功能
 */
export default {
    data() {
        return {
            // 设置默认的分享参数
            share: {
                title: '我的小程序', // 分享标题
                path: '/pages/index/index', // 分享路径
                imageUrl: '', // 分享图片URL，留空使用默认截图
                desc: '欢迎使用我的小程序', // 分享描述
                content: '精彩内容等你来体验' // 分享内容
            }
        }
    },
    
    /**
     * 分享给朋友
     * @param {Object} res 分享事件参数
     * @returns {Object} 分享配置对象
     */
    onShareAppMessage(res) {
        console.log('分享给朋友:', res);
        
        // 可以根据不同的触发来源设置不同的分享内容
        let shareData = {
            title: this.share.title,
            path: this.share.path,
            imageUrl: this.share.imageUrl,
            desc: this.share.desc,
            content: this.share.content,
            success: (shareRes) => {
                console.log('分享成功:', shareRes);
                uni.showToast({
                    title: '分享成功',
                    icon: 'success',
                    duration: 2000
                });
            },
            fail: (shareRes) => {
                console.log('分享失败:', shareRes);
                uni.showToast({
                    title: '分享失败',
                    icon: 'none',
                    duration: 2000
                });
            }
        };

        // 如果是通过按钮触发的分享，可以获取自定义参数
        if (res.from === 'button') {
            const dataset = res.target.dataset;
            if (dataset.title) shareData.title = dataset.title;
            if (dataset.path) shareData.path = dataset.path;
            if (dataset.imageUrl) shareData.imageUrl = dataset.imageUrl;
        }

        return shareData;
    },

    /**
     * 分享到朋友圈
     * 注意：朋友圈分享功能需要在页面中调用 wx.showShareMenu() 来激活
     * @returns {Object} 朋友圈分享配置对象
     */
    onShareTimeline() {
        console.log('分享到朋友圈');
        
        return {
            title: this.share.title,
            query: '', // 自定义页面路径中携带的参数
            imageUrl: this.share.imageUrl,
            success: (res) => {
                console.log('朋友圈分享成功:', res);
                uni.showToast({
                    title: '分享到朋友圈成功',
                    icon: 'success',
                    duration: 2000
                });
            },
            fail: (res) => {
                console.log('朋友圈分享失败:', res);
                uni.showToast({
                    title: '朋友圈分享失败',
                    icon: 'none',
                    duration: 2000
                });
            }
        };
    },

    /**
     * 页面加载时自动开启分享功能
     */
    onLoad() {
        // #ifdef MP-WEIXIN
        // 开启分享到朋友圈功能
        wx.showShareMenu({
            withShareTicket: true,
            menus: ['shareAppMessage', 'shareTimeline']
        });
        // #endif
    },

    methods: {
        /**
         * 自定义分享参数
         * @param {Object} shareConfig 分享配置
         */
        setShareConfig(shareConfig) {
            this.share = Object.assign(this.share, shareConfig);
        },

        /**
         * 主动触发分享
         * @param {Object} shareData 分享数据
         */
        triggerShare(shareData = {}) {
            // #ifdef MP-WEIXIN
            wx.showShareMenu({
                withShareTicket: true,
                menus: ['shareAppMessage', 'shareTimeline'],
                success: (res) => {
                    console.log('分享菜单显示成功:', res);
                },
                fail: (res) => {
                    console.log('分享菜单显示失败:', res);
                }
            });
            // #endif
        }
    }
}
