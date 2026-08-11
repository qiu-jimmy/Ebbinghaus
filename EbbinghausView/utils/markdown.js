// 简易 Markdown 转 HTML（覆盖常用子集）
function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// 仅允许的内联样式键
const ALLOWED_STYLE_KEYS = ['color', 'font-size'];

function normalizeColor(value) {
  if (!value) return '';
  let v = String(value).trim();
  // 允许不带 # 的十六进制，如 FF0000 -> #FF0000
  if (/^[0-9a-fA-F]{6}$/.test(v)) return '#' + v.toUpperCase();
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v.toUpperCase();
  // 简单的 rgb(...) 直接返回
  if (/^rgb(a)?\(/i.test(v)) return v;
  return '';
}

function normalizeFontSize(value) {
  if (!value) return '';
  const m = String(value).trim().match(/^(\d+(?:\.\d+)?)(px|pt)?$/i);
  if (!m) return '';
  const num = m[1];
  const unit = (m[2] || 'pt').toLowerCase();
  return num + unit;
}

function sanitizeStyle(styleText) {
  if (!styleText) return '';
  const pairs = String(styleText)
    .replace(/^['"]|['"]$/g, '')
    .split(';')
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
  const out = [];
  for (let i = 0; i < pairs.length; i++) {
    const kv = pairs[i].split(':');
    if (kv.length < 2) continue;
    const key = kv[0].trim().toLowerCase();
    const val = kv.slice(1).join(':').trim();
    if (ALLOWED_STYLE_KEYS.indexOf(key) === -1) continue;
    if (key === 'color') {
      const c = normalizeColor(val);
      if (c) out.push('color:' + c);
    } else if (key === 'font-size') {
      const fs = normalizeFontSize(val);
      if (fs) out.push('font-size:' + fs);
    }
  }
  return out.join('; ');
}

// 将允许的标签占位，转义其他，再恢复成净化后的 HTML
function allowAndSanitizeInlineHtml(input) {
  if (!input || typeof input !== 'string') return '';

  // 预处理：移除明显的空标签例如 <span ...></span> 与孤立 <u></u>
  let s = input.replace(/<span[^>]*>\s*<\/span>/gi, '')
               .replace(/<u>\s*<\/u>/gi, '');

  // 占位 span（捕获 style）
  const spanOpenPlaceholders = [];
  s = s.replace(/<span([^>]*)>/gi, function (match, attrs) {
    const styleMatch = String(attrs || '').match(/\sstyle\s*=\s*(['"])(.*?)\1/i);
    const rawStyle = styleMatch ? styleMatch[2] : '';
    const sanitized = sanitizeStyle(rawStyle);
    const token = '[[__SPAN_OPEN__' + spanOpenPlaceholders.length + ']]';
    spanOpenPlaceholders.push('<span' + (sanitized ? ' style="' + sanitized + '"' : '') + '>');
    return token;
  });
  s = s.replace(/<\/span>/gi, '[[__SPAN_CLOSE__]]');

  // 占位 <u> 标签，保持为原标签（rich-text 支持）
  let uCount = 0;
  s = s.replace(/<u>/gi, function () {
    const token = '[[__U_OPEN__' + (uCount++) + ']]';
    return token;
  });
  s = s.replace(/<\/u>/gi, '[[__U_CLOSE__]]');

  // 其余全部转义
  s = escapeHtml(s);

  // 恢复 span
  s = s.replace(/\[\[__SPAN_OPEN__(\d+)]]/g, function (_m, idx) {
    const i = parseInt(idx, 10);
    return spanOpenPlaceholders[i] || '<span>';
  });
  s = s.replace(/\[\[__SPAN_CLOSE__]]/g, '</span>');

  // 恢复 u 标签
  s = s.replace(/\[\[__U_OPEN__\d+]]/g, '<u>')
       .replace(/\[\[__U_CLOSE__]]/g, '</u>');

  return s;
}

function markdownToHtml(md) {
  if (!md || typeof md !== 'string') return '';
  // 先允许/净化内联 HTML（span/u），再进行 Markdown 子集渲染
  let html = allowAndSanitizeInlineHtml(md);
  // 代码行内
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // 粗体、斜体
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  // 链接 [text](url)
  html = html.replace(/\[([^\]]+)]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
  // 标题（行首）
  html = html.replace(/^\s*###\s+(.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^\s*##\s+(.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^\s*#\s+(.+)$/gm, '<h1>$1</h1>');
  // 水平线
  html = html.replace(/^\s*-{3,}\s*$/gm, '<hr/>');
  // 无序列表（简单处理连续以 - 开头的行）
  html = html.replace(/(?:^|\n)(- .+(?:\n- .+)*)/g, function (match, group) {
    const items = group.split('\n').map(function (line) {
      return line.replace(/^- (.+)$/, '<li>$1</li>');
    }).join('');
    return '\n<ul>' + items + '</ul>';
  });
  // 换行
  html = html.replace(/\n/g, '<br/>');
  return html;
}

module.exports = {
  markdownToHtml
};


