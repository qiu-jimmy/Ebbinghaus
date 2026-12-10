Component({
  properties: {
    visible: {
      type: Boolean,
      value: false
    },
    title: {
      type: String,
      value: '提示'
    },
    content: {
      type: String,
      value: ''
    },
    showCancel: {
      type: Boolean,
      value: true
    },
    destructive: {
      type: Boolean,
      value: false
    },
    flat: {
      type: Boolean,
      value: false
    },
    cancelText: {
      type: String,
      value: '暂不登录'
    },
    confirmText: {
      type: String,
      value: '去登录'
    }
  },
  methods: {
    noop() {},
    onMaskTap() {
      if (this.data.showCancel) {
        this.triggerEvent('cancel');
      }
    },
    onCancel() {
      this.triggerEvent('cancel');
    },
    onConfirm() {
      this.triggerEvent('confirm');
    }
  }
});
