const media = require('./docxMediaExtractor.js');
const api = require('./api.js');

const STORAGE_KEY = 'preview_local_draft';
const TASK_LIMIT = 180 * 1024 * 1024;
const SAFE_TOTAL = 185 * 1024 * 1024;
const INLINE_LIMIT = 256 * 1024;
const DRAFT_ID = /^draft_[a-z0-9_]+$/;
const MCP_IMAGE_EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const root = () => wx.env.USER_DATA_PATH + '/import';
const filesystem = () => wx.getFileSystemManager();

function draftPath(id) {
  if (!DRAFT_ID.test(id)) throw new Error('无效的草稿编号');
  return root() + '/' + id;
}

function exists(fs, path) {
  try { fs.accessSync(path); return true; } catch (_) { return false; }
}

function diskUsage(fs, path) {
  if (!exists(fs, path)) return 0;
  const stat = fs.statSync(path);
  if (!stat.isDirectory()) return stat.size;
  return fs.readdirSync(path).reduce((total, name) => total + diskUsage(fs, path + '/' + name), 0);
}

function budget(draft, fs) {
  return Math.max(0, Math.min(
    TASK_LIMIT - diskUsage(fs, draftPath(draft.id)),
    SAFE_TOTAL - diskUsage(fs, wx.env.USER_DATA_PATH)
  ));
}

function load() {
  const stored = wx.getStorageSync(STORAGE_KEY);
  if (!stored || !DRAFT_ID.test(stored.id)) return null;
  if (stored.mcpOwnerId && stored.mcpOwnerId !== String(wx.getStorageSync('userInfo')?.id ?? '')) return null;
  if (!stored.onDisk) return Array.isArray(stored.items) ? stored : null;
  const fs = filesystem();
  return JSON.parse(fs.readFileSync(draftPath(stored.id) + '/draft.json', 'utf8'));
}

function save(draft) {
  const json = JSON.stringify(draft);
  const fs = filesystem();
  const folder = draftPath(draft.id);
  const snapshot = folder + '/draft.json';
  if (json.length <= INLINE_LIMIT) {
    wx.setStorageSync(STORAGE_KEY, draft);
    if (exists(fs, snapshot)) fs.unlinkSync(snapshot);
    return;
  }
  if (!exists(fs, folder)) fs.mkdirSync(folder, true);
  const pending = snapshot + '.tmp';
  try {
    fs.writeFileSync(pending, json, 'utf8');
    fs.renameSync(pending, snapshot);
    const metadata = { id: draft.id, onDisk: true };
    if (draft.mcpOwnerId) {
      metadata.mcpOwnerId = draft.mcpOwnerId;
      metadata.mcpPreviewId = draft.mcpPreviewId;
    }
    wx.setStorageSync(STORAGE_KEY, metadata);
  } finally {
    if (exists(fs, pending)) fs.unlinkSync(pending);
  }
}

function removeFiles(id, fs = filesystem()) {
  const path = draftPath(id);
  if (exists(fs, path)) fs.rmdirSync(path, true);
}

function discard(id) {
  removeFiles(id);
  const stored = wx.getStorageSync(STORAGE_KEY);
  if (stored?.id !== id) return;
  if (stored.mcpOwnerId && stored.mcpPreviewId) {
    wx.setStorageSync(discardedMcpKey(stored.mcpOwnerId), stored.mcpPreviewId);
  }
  wx.removeStorageSync(STORAGE_KEY);
}

function discardedMcpKey(ownerId) {
  return 'mcp_last_closed_preview_' + ownerId;
}

function lastClosedMcpPreviewId(ownerId) {
  return wx.getStorageSync(discardedMcpKey(ownerId));
}

function cleanupOrphans() {
  const fs = filesystem();
  if (!exists(fs, root())) return;
  const active = wx.getStorageSync(STORAGE_KEY)?.id;
  for (const name of fs.readdirSync(root())) {
    const path = root() + '/' + name;
    if (name !== active && fs.statSync(path).isDirectory()) fs.rmdirSync(path, true);
  }
}

function createDraft() {
  return {
    id: 'draft_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2),
    documents: [], items: [], failedFiles: [], currentIndex: 0
  };
}

function saveMcpPreview(preview, ownerId, fs = filesystem()) {
  const draft = createDraft();
  draft.mcpPreviewId = preview.previewId;
  draft.mcpOwnerId = String(ownerId);
  const folder = draftPath(draft.id) + '/mcp';
  let available;
  try {
    draft.items = preview.items.map((card, index) => {
      const itemId = 'item_' + index;
      const modules = (card.modules ?? [{ type: 'text', content: card.content }]).map((module, position) => {
        const moduleId = itemId + '_module_' + position;
        if (module.type === 'text') return { moduleId, type: 'text', content: module.content };
        const extension = MCP_IMAGE_EXTENSIONS[module.mimeType];
        if (module.type !== 'image' || !extension || !module.data || !Number.isSafeInteger(module.size) || module.size < 1) {
          throw new Error('草稿中的图片数据不完整');
        }
        available ??= budget(draft, fs);
        if (module.size > available) throw new Error('本地预览空间不足，请清理空间后再试');
        const localPath = folder + '/' + moduleId + '.' + extension;
        if (!exists(fs, folder)) fs.mkdirSync(folder, true);
        fs.writeFileSync(localPath, module.data, 'base64');
        if (fs.statSync(localPath).size !== module.size) throw new Error('草稿中的图片数据不完整');
        available -= module.size;
        return { moduleId, type: 'image', source: 'mcp', localPath, status: 'ready' };
      });
      return { itemId, sourceFileName: preview.sourceName, title: card.title, hint: card.hint || '',
        imageStage: 'READY', modules };
    });
    save(draft);
  } catch (error) {
    removeFiles(draft.id, fs);
    throw error;
  }
  return draft;
}

function createMcpFileDraft(preview, ownerId) {
  const draft = createDraft();
  draft.mcpPreviewId = preview.previewId;
  draft.mcpOwnerId = String(ownerId);
  draft.mcpUploadId = preview.uploadId;
  draft.items = preview.items.map((card, index) => {
    const itemId = 'item_' + index;
    const modules = card.modules.map((module, position) => {
      const moduleId = itemId + '_module_' + position;
      if (module.type === 'text') return { moduleId, type: 'text', content: module.content };
      const status = !media.MEDIA_PATH.test(module.imagePath || '') ? 'missing'
        : media.UNSUPPORTED.test(module.imagePath) ? 'unsupported'
        : Number.isSafeInteger(module.size) && module.size > 0 && Number.isSafeInteger(module.mediaIndex) &&
          module.mediaIndex >= 0 ? 'pending' : 'missing';
      return { moduleId, type: 'image', source: 'mcp', imagePath: module.imagePath, mediaIndex: module.mediaIndex,
        size: module.size, status };
    });
    return { itemId, sourceFileName: preview.sourceName, title: card.title, hint: card.hint || '',
      imageStage: 'PENDING_EXTRACT', modules };
  });
  return draft;
}

async function stageMcpFileBatch(draft, token, fs = filesystem()) {
  let available = budget(draft, fs);
  let ready = draft.items.filter(item => item.imageStage === 'READY').length;
  const folder = draftPath(draft.id) + '/mcp';
  const pathFor = mod => folder + '/' + mod.mediaIndex + (mod.imagePath.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg');
  for (const item of draft.items) {
    if (item.imageStage === 'READY') continue;
    const pending = item.modules.filter(mod => mod.status === 'pending');
    const needed = [...new Map(pending.map(mod => [pathFor(mod), mod.size])).entries()]
      .filter(([path, size]) => size <= TASK_LIMIT && !exists(fs, path)).reduce((sum, [, size]) => sum + size, 0);
    if (needed > available && ready) break;
    for (const mod of pending) {
      const path = pathFor(mod);
      if (!exists(fs, path)) {
        if (mod.size > available) {
          mod.status = 'oversize';
          continue;
        }
        if (!exists(fs, folder)) fs.mkdirSync(folder, true);
        const url = api.BASE_URL + '/user/mcp-import-preview/media/' + encodeURIComponent(draft.mcpUploadId) + '/' + mod.mediaIndex;
        try {
          await new Promise((resolve, reject) => wx.downloadFile({
            url, filePath: path, header: { satoken: token },
            success: response => response.statusCode === 200 ? resolve() : reject(new Error('图片暂未下载成功，请重试')),
            fail: () => reject(new Error('图片暂未下载成功，请重试'))
          }));
          if (!exists(fs, path) || fs.statSync(path).size !== mod.size) throw new Error('图片未下载完整，请重试');
          available -= mod.size;
        } catch (error) {
          if (exists(fs, path)) fs.unlinkSync(path);
          throw error;
        }
      }
      mod.localPath = path;
      mod.status = 'ready';
    }
    ready++;
    item.imageStage = 'READY';
  }
}

function acknowledgeMcpPreview(previewId, token) {
  return new Promise(resolve => wx.request({
    url: api.BASE_URL + '/user/mcp-import-preview/received?previewId=' + encodeURIComponent(previewId),
    method: 'POST', timeout: 8000, header: { satoken: token },
    success: res => resolve(res.statusCode === 204),
    fail: () => resolve(false)
  }));
}

function addDocument(draft, file, parsedItems) {
  const docIndex = draft.documents.push({ path: file.path, name: file.name }) - 1;
  for (const row of parsedItems) {
    const itemId = 'item_' + draft.items.length;
    const modules = String(row.content || '').split('/!&').filter(Boolean).map((content, index) => {
      const moduleId = itemId + '_module_' + index;
      const excel = /\.xlsx$/i.test(file.name);
      const prefix = excel ? 'xlsx://xl/' : /\.docx$/i.test(file.name) ? 'docx://word/' : '';
      const imagePath = prefix && content.startsWith(prefix) ? content.slice(7) : '';
      if (media.MEDIA_PATH.test(imagePath)) {
        return { moduleId, type: 'image', source: 'docx_embedded', imagePath,
          status: media.UNSUPPORTED.test(imagePath) ? 'unsupported' : 'pending' };
      }
      return { moduleId, type: 'text', content };
    });
    draft.items.push({
      itemId, docIndex, sourceFileName: file.name, title: row.title, hint: row.hint,
      imageStage: 'PENDING_EXTRACT', modules
    });
  }
}

function sourceDirectory(draft, item, fs, directories) {
  if (!directories.has(item.docIndex)) {
    const source = draft.documents[item.docIndex];
    if (!exists(fs, source.path)) throw new Error('原文档已失效，请重新选择：' + source.name);
    directories.set(item.docIndex, media.readDirectory(fs, source.path));
  }
  return directories.get(item.docIndex);
}

function stageNextBatch(draft, fs = filesystem()) {
  const directories = new Map();
  const base = draftPath(draft.id);
  let available = budget(draft, fs);
  let readyCount = draft.items.filter(item => item.imageStage === 'READY').length;
  for (const item of draft.items) {
    if (item.imageStage === 'READY') continue;
    const pending = item.modules.filter(mod => mod.status === 'pending');
    const files = new Map();
    if (pending.length) {
      const entries = sourceDirectory(draft, item, fs, directories);
      for (const mod of pending) {
        const entry = entries.get(mod.imagePath);
        const path = base + '/doc_' + item.docIndex + '/' + mod.imagePath;
        files.set(mod.imagePath, { entry, path, present: exists(fs, path) });
      }
    }

    let needed = 0;
    for (const { entry, present } of files.values()) {
      if (entry && !present && entry.size <= TASK_LIMIT) needed += entry.size;
    }
    if (needed > available && readyCount) break;

    for (const mod of pending) {
      const { entry, path, present } = files.get(mod.imagePath);
      if (!entry) {
        mod.status = 'missing';
      } else if (!present && entry.size > available) {
        mod.status = 'oversize';
      } else {
        if (!present) {
          try {
            const folder = path.slice(0, path.lastIndexOf('/'));
            if (!exists(fs, folder)) fs.mkdirSync(folder, true);
            media.extractMedia(fs, draft.documents[item.docIndex].path, entry, path);
            available -= entry.size;
            files.get(mod.imagePath).present = true;
          } catch (error) {
            mod.status = 'missing';
            continue;
          }
        }
        mod.localPath = path;
        mod.status = 'ready';
      }
    }
    item.imageStage = 'READY';
    readyCount++;
  }
}

function hasPending(draft) {
  return draft.items.some(item => item.imageStage === 'PENDING_EXTRACT');
}

function advance(draft, fs = filesystem()) {
  if (!hasPending(draft)) return;
  const directories = new Map();
  // Verify that pending source files still exist before releasing the current preview.
  for (const item of draft.items) {
    if (!draft.mcpUploadId && item.imageStage === 'PENDING_EXTRACT' && item.modules.some(mod => mod.status === 'pending')) {
      sourceDirectory(draft, item, fs, directories);
    }
  }
  const folder = draftPath(draft.id);
  if (exists(fs, folder)) {
    for (const name of fs.readdirSync(folder)) {
      if (name === 'picked' || name === 'mcp' || /^doc_\d+$/.test(name)) fs.rmdirSync(folder + '/' + name, true);
    }
  }
  draft.items = draft.items.filter(item => item.imageStage === 'PENDING_EXTRACT');
  delete draft.batchSubmitted;
  delete draft.uploadedImages;
  draft.currentIndex = 0;
  save(draft);
  if (draft.mcpUploadId) return;
  try {
    stageNextBatch(draft, fs);
  } finally {
    save(draft);
  }
}

function addPicked(draft, images, fs = filesystem()) {
  const sizes = images.map(image => fs.statSync(image.path).size);
  if (sizes.reduce((total, size) => total + size, 0) > budget(draft, fs)) {
    throw new Error('本地预览空间不足，无法添加图片');
  }
  const folder = draftPath(draft.id) + '/picked';
  if (!exists(fs, folder)) fs.mkdirSync(folder, true);
  const copied = [];
  try {
    for (const image of images) {
      const extension = image.path.match(/\.[a-z0-9]+$/i)?.[0] || '.jpg';
      const localPath = folder + '/' + image.moduleId + extension;
      fs.copyFileSync(image.path, localPath);
      copied.push({ moduleId: image.moduleId, type: 'image', source: 'user_local',
        localPath, status: 'ready' });
    }
  } catch (error) {
    for (const image of copied) fs.unlinkSync(image.localPath);
    throw error;
  }
  return copied;
}

function releaseUnusedImage(draft, path, fs = filesystem()) {
  if (!path || !path.startsWith(draftPath(draft.id) + '/') || !exists(fs, path)) return;
  if (!draft.items.some(item => item.modules.some(mod => mod.localPath === path))) fs.unlinkSync(path);
}

module.exports = {
  load, save, discard, cleanupOrphans, createDraft, saveMcpPreview, lastClosedMcpPreviewId, addDocument, stageNextBatch,
  createMcpFileDraft, stageMcpFileBatch, acknowledgeMcpPreview, hasPending, advance, addPicked, releaseUnusedImage,
  diskUsage, TASK_LIMIT, SAFE_TOTAL
};
