const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const preview = require('../utils/previewDraft');
const { setup, loadPage, writeZip } = require('./previewTestHelpers');

function pageFor(t, limit) {
  const env = setup(t);
  const page = loadPage('../pages/batchUpload/batchUpload.js');
  t.after(() => page.onUnload());
  const calls = { uploads: [], modals: [], navigated: [] };
  wx.setStorageSync('userInfo', { id: 1, token: 'test' });
  wx.request = options => options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: limit.value } } });
  page.showDialog = options => { calls.modals.push(options.title); options.success?.({ confirm: true }); };
  wx.showToast = options => assert.fail(options.title);
  wx.navigateTo = options => calls.navigated.push(options.url);
  wx.uploadFile = options => {
    calls.uploads.push(options.filePath);
    const response = options.formData.fileName === 'bad.docx'
      ? { code: 0, msg: '解析失败' }
      : { code: 1, data: [{ title: '题目', hint: '提示', content: '文本/!&docx://word/media/a.png' }] };
    options.success({ statusCode: 200, data: JSON.stringify(response) });
  };
  return { page, calls, ...env, select: files => {
    let result;
    wx.chooseMessageFile = options => {
      assert.equal(options.count, 100);
      result = options.success({ tempFiles: files });
    };
    page.onSelectWord();
    return result;
  } };
}

test('strictly checks full DOCX size on selection, including cumulative selections, with zero uploads', async t => {
  const limit = { value: 10_737_418_240 };
  const { page, select, calls } = pageFor(t, limit);
  await page.refreshQuota();
  await select([{ name: 'over.docx', path: '/oversized', size: limit.value + 1 }]);
  assert.equal(page.data.fileList.length, 0);
  await select([{ name: 'exact.docx', path: '/exact', size: limit.value }]);
  await select([{ name: 'extra.docx', path: '/extra', size: 1 }]);
  assert.deepEqual(page.data.fileList.map(file => file.name), ['exact.docx']);
  assert.equal(calls.modals.length, 2);
  assert.equal(calls.uploads.length, 0);
});

test('checks fresh quota again before starting an upload', async t => {
  const limit = { value: 100 };
  const { page, select, calls } = pageFor(t, limit);
  page.onShow();
  await select([{ name: 'word.docx', path: '/docx', size: 100 }]);
  limit.value = 99;
  await page.onUpload();
  assert.equal(calls.uploads.length, 0);
  assert.equal(page.data.uploading, false);
});

test('automatically opens an MCP preview without uploading or reopening a closed draft', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { page, calls } = pageFor(t, { value: 100 });
  const requests = [];
  const received = [];
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aOPsAAAAASUVORK5CYII=', 'base64');
  let pendingPreview;
  wx.request = options => {
    if (options.url.includes('/user/mcp-import-preview/received?')) {
      assert.equal(options.method, 'POST');
      const draft = preview.load();
      assert.deepEqual(fs.readFileSync(draft.items[0].modules[1].localPath), image);
      assert.equal(draft.items[0].modules[2].content, '图后的文字');
      received.push(draft.mcpPreviewId);
      options.success({ statusCode: 204 });
      options.complete?.();
    } else if (options.url.endsWith('/user/mcp-import-preview')) {
      assert.equal(options.method, undefined);
      requests.push(options.url);
      options.success(pendingPreview ? { statusCode: 200, data: pendingPreview } : { statusCode: 204 });
    } else {
      options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: 100 } } });
    }
  };
  await page.onShow();
  assert.equal(calls.navigated.length, 0);
  pendingPreview = { status: 'PREVIEW_ONLY', previewId: 'example', sourceName: '乱格式.xlsx',
    items: [{ title: '问题 A', modules: [{ type: 'text', content: '答案 A' },
      { type: 'image', mimeType: 'image/png', data: image.toString('base64'), size: image.length },
      { type: 'text', content: '图后的文字' }] }, { title: '问题 B', content: '答案 B', hint: '提示' }] };
  t.mock.timers.tick(3000);
  await Promise.resolve();
  const draft = preview.load();
  assert.equal(draft.mcpPreviewId, 'example');
  assert.equal(draft.items[0].modules[0].content, '答案 A');
  assert.deepEqual(received, ['example']);
  assert.equal(draft.items[0].modules[1].data, undefined);
  assert.equal(draft.items[1].hint, '提示');
  assert.equal(preview.hasPending(draft), false);
  assert.equal(calls.navigated.length, 1);
  assert.equal(calls.uploads.length, 0);
  assert.equal(requests.length, 2);
  assert.ok(requests[0].endsWith('/user/mcp-import-preview'));
  wx.setStorageSync('userInfo', { id: 2, token: 'other' });
  assert.equal(preview.load(), null);
  wx.setStorageSync('userInfo', { id: 1, token: 'refreshed' });
  assert.equal(preview.load().mcpPreviewId, 'example');
  await page.checkMcpPreview();
  assert.equal(calls.navigated.length, 1);
  preview.discard(draft.id);
  assert.equal(fs.existsSync(draft.items[0].modules[1].localPath), false);
  await page.checkMcpPreview();
  assert.equal(calls.navigated.length, 1);
  pendingPreview.previewId = 'new-preview';
  await page.checkMcpPreview();
  assert.equal(calls.navigated.length, 2);
});

test('withholds acknowledgement when the MCP image does not reach local storage', async t => {
  const { page, calls } = pageFor(t, { value: 100 });
  const requests = [];
  const errors = [];
  wx.showToast = options => errors.push(options.title);
  wx.request = options => {
    requests.push(options.url);
    if (options.url.endsWith('/user/mcp-import-preview')) {
      options.success({ statusCode: 200, data: { status: 'PREVIEW_ONLY', previewId: 'damaged', sourceName: '图片.docx',
        items: [{ title: '问题', modules: [{ type: 'image', mimeType: 'image/png', data: 'AAAA', size: 10 }] }] } });
    } else {
      options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: 100 } } });
    }
  };
  await page.onShow();
  assert.equal(preview.load(), null);
  assert.match(errors[0], /图片数据不完整/);
  assert.equal(calls.navigated.length, 0);
  assert.equal(requests.some(url => url.includes('/received')), false);
});

test('a file preview receives a picture above the old size limits and uses the existing local batches', async t => {
  const { userData } = setup(t);
  wx.setStorageSync('userInfo', { id: 1, token: 'test' });
  // Leave just under 9 MiB of preview space, so two 5 MiB pictures are handled in separate batches.
  fs.closeSync(fs.openSync(userData + '/existing', 'w'));
  fs.truncateSync(userData + '/existing', preview.SAFE_TOTAL - 9 * 1024 * 1024);
  const size = 5 * 1024 * 1024;
  const downloads = [];
  wx.downloadFile = options => {
    downloads.push(options.url);
    fs.closeSync(fs.openSync(options.filePath, 'w'));
    fs.truncateSync(options.filePath, size);
    options.success({ statusCode: 200 });
  };
  const file = { previewId: 'archive', uploadId: 'archive', sourceName: 'notes.docx', items: [1, 2].map(index => ({
    title: '条目 ' + index, modules: [
      { type: 'image', imagePath: 'word/media/picture' + index + '.png', size, mediaIndex: index },
      { type: 'image', imagePath: 'word/media/vector.emf', size: 20, mediaIndex: 3 }
    ]
  })) };
  const draft = preview.createMcpFileDraft(file, 1);
  await preview.stageMcpFileBatch(draft, 'test');
  preview.save(draft);
  const firstPath = draft.items[0].modules[0].localPath;
  assert.equal(fs.statSync(firstPath).size, size);
  assert.equal(draft.items[0].modules[1].status, 'unsupported');
  assert.equal(preview.hasPending(draft), true);
  assert.equal(downloads.length, 1);
  preview.advance(draft);
  assert.equal(fs.existsSync(firstPath), false);
  await preview.stageMcpFileBatch(draft, 'test');
  assert.equal(fs.statSync(draft.items[0].modules[0].localPath).size, size);
  assert.equal(preview.hasPending(draft), false);
  assert.equal(downloads.length, 2);
});

test('does not interrupt a manual selection or open a response after the page hides', async t => {
  const { page, calls } = pageFor(t, { value: 100 });
  let pendingRequest;
  wx.request = options => {
    if (options.url.endsWith('/user/mcp-import-preview')) pendingRequest = options;
    else options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: 100 } } });
  };
  page.setData({ fileList: [{ name: 'manual.docx', size: 10 }] });
  await page.onShow();
  assert.equal(pendingRequest, undefined);
  page.setData({ fileList: [] });
  const fetch = page.checkMcpPreview();
  assert.ok(pendingRequest);
  page.onHide();
  pendingRequest.success({ statusCode: 200, data: { status: 'PREVIEW_ONLY', previewId: 'example',
    sourceName: 'notes.docx', items: [{ title: '问题', content: '正文' }] } });
  await fetch;
  assert.equal(calls.navigated.length, 0);
  assert.equal(preview.load(), null);
});

test('appends more than nine selected files, stages local images and summarizes a partial failure', async t => {
  const { page, select, calls, folder } = pageFor(t, { value: 10000 });
  const source = folder + '/sample.docx';
  writeZip(source, [{ name: 'word/media/a.png', bytes: Buffer.from('preview') }]);
  const files = Array.from({ length: 12 }, (_, index) => ({
    name: index === 5 ? 'bad.docx' : index + '.docx', path: source, size: 100
  }));
  await select(files.slice(0, 9));
  await select(files.slice(9));
  await page.onUpload();
  assert.equal(calls.uploads.length, 12);
  const draft = preview.load();
  assert.equal(draft.items.length, 11);
  assert.equal(draft.items[0].modules[1].status, 'ready');
  assert.deepEqual(draft.failedFiles, [{ fileName: 'bad.docx', reason: '解析失败' }]);
  assert.equal(calls.navigated.length, 1);
});

test('selects Excel from the format sheet and stages a picture from the downloadable template', async t => {
  const { page, calls } = pageFor(t, { value: 100000 });
  const source = path.resolve(__dirname, '../../src/main/resources/templates/memory-import.xlsx');
  const [imagePath] = require('../utils/docxMediaExtractor')
    .readDirectory(wx.getFileSystemManager(), source).keys();
  let selection;
  wx.chooseMessageFile = options => {
    assert.deepEqual(options.extension, ['xlsx']);
    selection = options.success({ tempFiles: [{ name: 'sample.xlsx', path: source, size: fs.statSync(source).size }] });
  };
  wx.uploadFile = options => {
    assert.ok(options.url.endsWith('/memory/import-preview'));
    options.success({
      statusCode: 200,
      data: { code: 1, data: [{ title: '集合', content: 'xlsx://' + imagePath + '/!&参考答案' }] }
    });
  };
  page.onOpenFormats();
  assert.equal(page.data.formatSheetOpen, true);
  page.onSelectFormat({ currentTarget: { dataset: { extension: 'xlsx' } } });
  await selection;
  assert.equal(page.data.formatSheetOpen, false);
  await page.onUpload();
  const [image, answer] = preview.load().items[0].modules;
  assert.equal(image.status, 'ready');
  assert.equal(fs.readFileSync(image.localPath).subarray(1, 4).toString(), 'PNG');
  assert.equal(answer.content, '参考答案');
  assert.equal(calls.navigated.length, 1);
});

test('guides user to MCP connect tutorial when manually opening MCP preview with no draft', async t => {
  const { page, calls } = pageFor(t, { value: 100 });
  wx.request = options => {
    if (options.url.endsWith('/user/mcp-import-preview')) {
      options.success({ statusCode: 204 });
    } else {
      options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: 100 } } });
    }
  };
  await page.onOpenMcpPreview();
  assert.equal(calls.modals.includes('暂未发现预览草稿'), true);
  assert.deepEqual(calls.navigated, ['/pages/mcpConnect/mcpConnect']);

  page.onMcpTutorialTap();
  assert.deepEqual(calls.navigated, ['/pages/mcpConnect/mcpConnect', '/pages/mcpConnect/mcpConnect']);
});

test('opens remote MCP preview on manual button click without breaking existing draft flow', async t => {
  const { page, calls } = pageFor(t, { value: 100 });
  wx.request = options => {
    if (options.url.includes('/user/mcp-import-preview/received?')) {
      options.success({ statusCode: 204 });
      options.complete?.();
    } else if (options.url.endsWith('/user/mcp-import-preview')) {
      options.success({
        statusCode: 200,
        data: {
          status: 'PREVIEW_ONLY',
          previewId: 'manual-open-1',
          sourceName: '笔记.docx',
          items: [{ title: '卡片一', content: '正文一' }]
        }
      });
    } else {
      options.success({ statusCode: 200, data: { code: 1, data: { remainingBytes: 100 } } });
    }
  };
  await page.onOpenMcpPreview();
  assert.equal(preview.load().mcpPreviewId, 'manual-open-1');
  assert.deepEqual(calls.navigated, ['/pages/previewMemory/previewMemory']);
});
