// 图标缓存工具
// 用于将CDN图标下载到本地，提升加载速度
//
// 缓存生命周期说明：
// 1. 正常退出小程序：缓存保留，下次打开可直接使用
// 2. 用户手动清理缓存：缓存被清除，下次打开会重新下载
// 3. 卸载重装小程序：缓存被清除，下次打开会重新下载
// 4. 系统自动清理：缓存可能被清除，下次打开会重新下载
//
// 处理机制：
// - 每次访问都会检查缓存文件是否存在
// - 如果缓存丢失，自动清除缓存记录，使用CDN URL
// - 后台自动重新下载并缓存，下次打开即可使用本地缓存

const CACHE_KEY_PREFIX = 'icon_cache_';  // 缓存键前缀

/**
 * 从本地存储获取图标的缓存路径
 * @param {string} fileName - 图标文件名
 * @returns {string|null} 本地缓存路径，如果不存在则返回null
 */
function getCachedIconPath(fileName) {
  try {
    const cacheKey = `${CACHE_KEY_PREFIX}${fileName}`;
    const cachedPath = wx.getStorageSync(cacheKey);
    if (cachedPath) {
      // 检查文件是否还存在
      const fs = wx.getFileSystemManager();
      try {
        fs.accessSync(cachedPath);
        return cachedPath;
      } catch (e) {
        // 文件不存在，清除缓存记录
        wx.removeStorageSync(cacheKey);
        return null;
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * 保存图标的缓存路径到本地存储
 * @param {string} fileName - 图标文件名
 * @param {string} localPath - 本地缓存路径
 */
function saveCachedIconPath(fileName, localPath) {
  try {
    const cacheKey = `${CACHE_KEY_PREFIX}${fileName}`;
    wx.setStorageSync(cacheKey, localPath);
  } catch (e) {
    console.warn('保存图标缓存路径失败', e);
  }
}

/**
 * 检查图标是否已缓存到本地
 * @param {string} fileName - 图标文件名
 * @returns {Promise<boolean>} 是否已缓存
 */
function checkIconCached(fileName) {
  return new Promise((resolve) => {
    const cachedPath = getCachedIconPath(fileName);
    resolve(cachedPath !== null);
  });
}

/**
 * 下载单个图标到本地缓存
 * @param {string} cdnUrl - CDN完整URL
 * @param {string} fileName - 图标文件名
 * @returns {Promise<string>} 返回本地缓存路径
 */
function downloadIconToCache(cdnUrl, fileName) {
  return new Promise((resolve, reject) => {
    // 先检查是否已缓存
    const cachedPath = getCachedIconPath(fileName);
    if (cachedPath) {
      // 已缓存，直接返回本地路径
      resolve(cachedPath);
      return;
    }
    
    // 下载到临时文件
    wx.downloadFile({
      url: cdnUrl,
      success: (res) => {
        if (res.statusCode === 200) {
          // 保存到本地永久存储
          const fs = wx.getFileSystemManager();
          fs.saveFile({
            tempFilePath: res.tempFilePath,
            success: (saveRes) => {
              // 保存缓存路径到本地存储
              saveCachedIconPath(fileName, saveRes.savedFilePath);
              resolve(saveRes.savedFilePath);
            },
            fail: (err) => {
              console.warn(`保存图标到本地失败: ${fileName}`, err);
              // 保存失败，返回临时文件路径（但不会缓存）
              resolve(res.tempFilePath);
            }
          });
        } else {
          // 下载失败
          console.warn(`下载图标失败: ${cdnUrl}`, res.statusCode);
          reject(new Error(`下载失败: ${res.statusCode}`));
        }
      },
      fail: (err) => {
        console.warn(`下载图标网络错误: ${cdnUrl}`, err);
        reject(err);
      }
    });
  });
}

/**
 * 获取图标URL（优先返回本地缓存，如果没有则返回CDN URL）
 * 
 * 工作流程：
 * 1. 检查本地缓存是否存在
 * 2. 如果存在，返回本地路径（速度快）
 * 3. 如果不存在，返回CDN URL（保证可用）
 * 4. 后台会自动下载并缓存，下次打开即可使用本地缓存
 * 
 * @param {string} cdnUrl - CDN完整URL
 * @param {string} fileName - 图标文件名
 * @returns {Promise<string>} 图标路径（本地缓存或CDN URL）
 */
async function getIconUrl(cdnUrl, fileName) {
  const cachedPath = getCachedIconPath(fileName);
  if (cachedPath) {
    // 缓存存在，直接使用本地路径（速度快）
    return cachedPath;
  }
  // 缓存不存在（首次使用或缓存被清理），返回CDN URL
  // 页面会显示CDN图标，后台会异步下载并缓存，下次打开即可使用本地缓存
  return cdnUrl;
}

/**
 * 批量预加载图标到本地缓存（异步，不阻塞）
 * @param {Array<string>} iconUrls - 图标URL数组（CDN完整URL）
 * @param {Array<string>} fileNames - 图标文件名数组
 * @param {Function} onProgress - 进度回调 (current, total) => {}
 */
function preloadIcons(iconUrls, fileNames, onProgress) {
  if (!iconUrls || iconUrls.length === 0) return;
  
  let completed = 0;
  const total = iconUrls.length;
  
  // 并发下载（限制并发数为3，避免网络压力过大）
  const concurrency = 3;
  let currentIndex = 0;
  
  function downloadNext() {
    while (currentIndex < total && (currentIndex - completed) < concurrency) {
      const index = currentIndex++;
      const cdnUrl = iconUrls[index];
      const fileName = fileNames[index];
      
      downloadIconToCache(cdnUrl, fileName)
        .then(() => {
          completed++;
          if (onProgress) {
            onProgress(completed, total);
          }
          // 继续下载下一个
          downloadNext();
        })
        .catch(() => {
          completed++;
          if (onProgress) {
            onProgress(completed, total);
          }
          // 即使失败也继续下载下一个
          downloadNext();
        });
    }
  }
  
  // 开始下载
  downloadNext();
}

module.exports = {
  getIconUrl,
  downloadIconToCache,
  preloadIcons,
  checkIconCached
};

