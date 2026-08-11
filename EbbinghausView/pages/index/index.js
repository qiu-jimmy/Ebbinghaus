// pages/index/index.js
// 引入导航栏工具函数
const navBarUtils = require('../../utils/navBar.js');

Page({

  /**
   * 页面的初始数据
   */
  data: {
    // 导航栏相关数据
    statusBarHeight: 0,
    navBarHeight: 0,
    totalNavHeight: 0,
    menuButtonInfo: null
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {
    // 设置导航栏数据
    this.setNavBarData();
  },

  /**
   * 设置导航栏数据 - 使用全局参数
   */
  setNavBarData() {
    // 使用工具函数设置页面导航栏数据（关闭日志以提升性能）
    navBarUtils.setPageNavBarData(this, { log: false });
    
    // 或者单独获取某个值
    // const statusBarHeight = navBarUtils.getStatusBarHeight();
    // const navBarHeight = navBarUtils.getNavBarHeight();
    // const totalNavHeight = navBarUtils.getTotalNavHeight();
  },

  /**
   * 生命周期函数--监听页面初次渲染完成
   */
  onReady() {

  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow() {

  },

  /**
   * 生命周期函数--监听页面隐藏
   */
  onHide() {

  },

  /**
   * 生命周期函数--监听页面卸载
   */
  onUnload() {

  },

  /**
   * 页面相关事件处理函数--监听用户下拉动作
   */
  onPullDownRefresh() {

  },

  /**
   * 页面上拉触底事件的处理函数
   */
  onReachBottom() {

  },

  /**
   * 用户点击右上角分享
   */
  onShareAppMessage() {

  }
})