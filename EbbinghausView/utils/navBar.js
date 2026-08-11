// utils/navBar.js - 导航栏工具函数
/**
 * 导航栏工具函数
 * 提供统一的导航栏高度获取方法
 */

/**
 * 获取全局导航栏信息
 * @returns {Object} 包含状态栏高度、导航栏高度、总高度的对象
 */
function getNavBarInfo() {
  const app = getApp();
  return app.getNavBarInfo();
}

/**
 * 获取状态栏高度
 * @returns {number} 状态栏高度（px）
 */
function getStatusBarHeight() {
  const navBarInfo = getNavBarInfo();
  return navBarInfo.statusBarHeight;
}

/**
 * 获取导航栏高度
 * @returns {number} 导航栏高度（px）
 */
function getNavBarHeight() {
  const navBarInfo = getNavBarInfo();
  return navBarInfo.navBarHeight;
}

/**
 * 获取总导航高度（状态栏+导航栏）
 * @returns {number} 总导航高度（px）
 */
function getTotalNavHeight() {
  const navBarInfo = getNavBarInfo();
  return navBarInfo.totalNavHeight;
}

/**
 * 获取胶囊按钮信息
 * @returns {Object} 胶囊按钮位置信息
 */
function getMenuButtonInfo() {
  const navBarInfo = getNavBarInfo();
  return navBarInfo.menuButtonInfo;
}

/**
 * 设置页面导航栏数据
 * @param {Object} page 页面实例
 * @param {Object} options 可选参数
 * @param {boolean} options.log 是否输出日志，默认true
 */
function setPageNavBarData(page, options = {}) {
  const navBarInfo = getNavBarInfo();
  
  page.setData({
    statusBarHeight: navBarInfo.statusBarHeight,
    navBarHeight: navBarInfo.navBarHeight,
    totalNavHeight: navBarInfo.totalNavHeight,
    menuButtonInfo: navBarInfo.menuButtonInfo
  });
}

module.exports = {
  getNavBarInfo,
  getStatusBarHeight,
  getNavBarHeight,
  getTotalNavHeight,
  getMenuButtonInfo,
  setPageNavBarData
};
