module.exports = {
  showDialog(options) {
    const previous = this.dialogOptions;
    this.dialogOptions = options;
    this.setData({
      batchDialog: {
        title: options.title,
        content: options.content,
        showCancel: options.showCancel !== false,
        cancelText: options.cancelText || '取消',
        confirmText: options.confirmText || '确定',
        destructive: Boolean(options.destructive)
      }
    });
    previous?.success?.({ confirm: false });
  },

  cancelDialog() {
    this.finishDialog(false);
  },

  confirmDialog() {
    this.finishDialog(true);
  },

  finishDialog(confirm) {
    const options = this.dialogOptions;
    this.dialogOptions = null;
    this.setData({ batchDialog: null });
    options?.success?.({ confirm });
  }
};
