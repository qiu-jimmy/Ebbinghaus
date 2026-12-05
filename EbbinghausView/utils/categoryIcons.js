// 分类图标动态加载与极简矢量渲染工具（方案一 + 变体 A：纯线无底托）
const api = require('./api.js');

const DEFAULT_COLOR = '#9EA3AC';
const ACTIVE_COLOR = '#24B494';

// 离线兜底图标清单（正常情况下优先从后端 GET /memoryCategory/icons 动态获取）
const FALLBACK_ICONS = [
  { key: 'icon:code', label: '编程代码', path: "<polyline points='16 18 22 12 16 6'/><polyline points='8 6 2 12 8 18'/><line x1='14' y1='4' x2='10' y2='20'/>" },
  { key: 'icon:book', label: '书籍阅读', path: "<path d='M4 19.5A2.5 2.5 0 0 1 6.5 17H20'/><path d='M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'/><line x1='9' y1='7' x2='15' y2='7'/>" },
  { key: 'icon:globe', label: '语言英语', path: "<circle cx='12' cy='12' r='9'/><line x1='3' y1='12' x2='21' y2='12'/><path d='M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18'/>" },
  { key: 'icon:pen', label: '笔记摘录', path: "<path d='M12 20h9'/><path d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'/>" },
  { key: 'icon:algo', label: '算法结构', path: "<rect x='4' y='4' width='6' height='6' rx='1'/><rect x='14' y='14' width='6' height='6' rx='1'/><path d='M10 7h4a3 3 0 0 1 3 3v4'/>" },
  { key: 'icon:target', label: '考证目标', path: "<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='5'/><circle cx='12' cy='12' r='1.5'/>" },
  { key: 'icon:db', label: '数据库', path: "<ellipse cx='12' cy='5' rx='8' ry='3'/><path d='M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5'/><path d='M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'/>" },
  { key: 'icon:bulb', label: '灵感思维', path: "<path d='M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z'/><path d='M9 20h6'/>" },
  { key: 'icon:chart', label: '金融经济', path: "<polyline points='22 7 13.5 15.5 8.5 10.5 2 17'/><polyline points='16 7 22 7 22 13'/>" },
  { key: 'icon:flask', label: '科学实验', path: "<line x1='8' y1='3' x2='16' y2='3'/><path d='M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3'/>" },
  { key: 'icon:music', label: '音乐艺术', path: "<path d='M9 18V5l12-2v13'/><circle cx='6' cy='18' r='3'/><circle cx='18' cy='16' r='3'/>" },
  { key: 'icon:star', label: '星标收藏', path: "<polygon points='12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2'/>" },
  { key: 'icon:layers', label: '架构设计', path: "<polygon points='12 2 2 7 12 12 22 7 12 2'/><polyline points='2 12 12 17 22 12'/><polyline points='2 17 12 22 22 17'/>" },
  { key: 'icon:terminal', label: '运维命令', path: "<polyline points='4 17 10 11 4 5'/><line x1='12' y1='19' x2='20' y2='19'/>" },
  { key: 'icon:bookmark', label: '高频考点', path: "<path d='M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'/>" },
  { key: 'icon:compass', label: '综合百科', path: "<circle cx='12' cy='12' r='9'/><polygon points='16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8'/>" }
];

const CACHE_STORAGE_KEY = 'category_vector_icons_v1';
let memoryIcons = null;

/**
 * 纯 JS UTF-8 Base64 编码（兼容所有微信小程序基础库）
 */
function encodeBase64(str) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  let i = 0;
  while (i < str.length) {
    const c1 = str.charCodeAt(i++);
    const c2 = str.charCodeAt(i++);
    const c3 = str.charCodeAt(i++);
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4);
    const e3 = isNaN(c2) ? 64 : ((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6);
    const e4 = isNaN(c3) ? 64 : (c3 & 63);
    output += chars.charAt(e1) + chars.charAt(e2) +
      (e3 === 64 ? '=' : chars.charAt(e3)) +
      (e4 === 64 ? '=' : chars.charAt(e4));
  }
  return output;
}

/**
 * 将 SVG path 片段转为 Base64 Data URI，供 <image> 直接渲染
 */
function buildSvgDataUri(pathMarkup, color) {
  const stroke = color || DEFAULT_COLOR;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 24 24' fill='none' stroke='${stroke}' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'>${pathMarkup}</svg>`;
  return 'data:image/svg+xml;base64,' + encodeBase64(svg);
}

/**
 * 预处理图标清单，附带默认态与选中态 Base64 Data URI
 */
function hydrateIconList(rawList) {
  const list = Array.isArray(rawList) && rawList.length > 0 ? rawList : FALLBACK_ICONS;
  return list.map(item => ({
    key: item.key,
    label: item.label || '',
    path: item.path,
    src: buildSvgDataUri(item.path, DEFAULT_COLOR),
    activeSrc: buildSvgDataUri(item.path, ACTIVE_COLOR)
  }));
}

function getCachedIcons() {
  if (memoryIcons && memoryIcons.length > 0) {
    return memoryIcons;
  }
  try {
    const stored = wx.getStorageSync(CACHE_STORAGE_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      memoryIcons = hydrateIconList(stored);
      return memoryIcons;
    }
  } catch (e) {}
  memoryIcons = hydrateIconList(FALLBACK_ICONS);
  return memoryIcons;
}

/**
 * 从后端动态拉取图标清单（失败时优雅降级为本地缓存/内置兜底）
 */
function fetchCategoryIcons() {
  return new Promise((resolve) => {
    const fallback = getCachedIcons();
    const userInfo = wx.getStorageSync('userInfo');
    const token = userInfo ? userInfo.token : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers.satoken = token;
    }
    wx.request({
      url: api.BASE_URL + '/memoryCategory/icons',
      method: 'GET',
      header: headers,
      timeout: 5000,
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 1 && Array.isArray(res.data.data) && res.data.data.length > 0) {
          memoryIcons = hydrateIconList(res.data.data);
          try {
            wx.setStorageSync(CACHE_STORAGE_KEY, res.data.data);
          } catch (e) {}
          resolve(memoryIcons);
        } else {
          resolve(fallback);
        }
      },
      fail: () => {
        resolve(fallback);
      }
    });
  });
}

/**
 * 根据后端返回的 category.iconUrl / 名称解析为可直接渲染的图标 src
 * - 新数据（icon:code 等）：精准渲染对应极简矢量图标
 * - 历史旧 OSS URL 或空值：按分类名稳定映射到对应极简矢量图标，彻底告别裂图空白
 */
function resolveCategoryIconSrc(iconUrl, categoryName, active) {
  const list = getCachedIcons();
  if (iconUrl && typeof iconUrl === 'string' && iconUrl.startsWith('icon:')) {
    const found = list.find(item => item.key === iconUrl);
    if (found) {
      return active ? found.activeSrc : found.src;
    }
  }

  // 对历史数据做智能语义映射（编程、数据库、英语等）
  const name = (categoryName || '').toLowerCase();
  let matchedKey = '';
  if (/mysql|redis|sql|db|数据/.test(name)) matchedKey = 'icon:db';
  else if (/spring|java|mybatis|kafka|rabbit|xxl|代码|后端|前端|vue|js|py/.test(name)) matchedKey = 'icon:code';
  else if (/英|word|english|日语|语言/.test(name)) matchedKey = 'icon:globe';
  else if (/算|leet|结构/.test(name)) matchedKey = 'icon:algo';
  else if (/考|面|题|政治/.test(name)) matchedKey = 'icon:target';
  else if (/书|读|文/.test(name)) matchedKey = 'icon:book';
  else if (/架构|设计|系统/.test(name)) matchedKey = 'icon:layers';

  if (matchedKey) {
    const semantic = list.find(item => item.key === matchedKey);
    if (semantic) return active ? semantic.activeSrc : semantic.src;
  }

  // 稳定哈希兜底
  const seed = String(categoryName || iconUrl || 'default');
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  const picked = list[Math.abs(hash) % list.length];
  return active ? picked.activeSrc : picked.src;
}

module.exports = {
  getCachedIcons,
  fetchCategoryIcons,
  resolveCategoryIconSrc
};
