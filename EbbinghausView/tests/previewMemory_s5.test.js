const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const draftUtil = require('../utils/previewDraft');
const { setup, loadPage, writeZip } = require('./previewTestHelpers');

test('the next item confirms a category, releases its predecessor and stages the next local image', async t => {
  const { folder, userData } = setup(t);
  const archive = folder + '/sample.docx';
  writeZip(archive, [
    { name: 'word/media/a.png', bytes: Buffer.from('aaaaa') },
    { name: 'word/media/b.png', bytes: Buffer.from('bbbbb') }
  ]);
  const baseline = userData + '/baseline';
  fs.writeFileSync(baseline, '');
  fs.truncateSync(baseline, draftUtil.SAFE_TOTAL - 5);

  const draft = draftUtil.createDraft();
  draftUtil.addDocument(draft, { name: 'sample.docx', path: archive }, [
    { title: 'first', content: 'docx://word/media/a.png/!&docx://word/media/legacy.wmf' },
    { title: 'next', content: 'docx://word/media/b.png' }
  ]);
  draftUtil.stageNextBatch(draft);
  draftUtil.save(draft);
  const page = loadPage('../pages/previewMemory/previewMemory.js');
  const requests = [];
  wx.setStorageSync('userInfo', { token: 'test' });
  wx.showLoading = wx.hideLoading = () => {};
  wx.request = options => {
    requests.push(options.url);
    if (options.method === 'POST') {
      assert.deepEqual(options.data, [{ categoryId: 42, title: 'first', hint: '', content: 'https://example.com/a.png' }]);
      options.success({ statusCode: 200, data: { code: 1 } });
      return;
    }
    options.success({ statusCode: 200, data: { code: 1, data: [{ id: 42, name: '分类' }] } });
  };
  wx.showToast = () => {};
  wx.uploadFile = options => options.success({
    statusCode: 200, data: JSON.stringify({ code: 1, data: 'https://example.com/a.png' })
  });
  let zoom;
  wx.previewImage = options => { zoom = options.current; };

  page.onLoad();
  assert.equal(page.data.contentModules[1].status, 'unsupported');
  const original = page.data.contentModules[0].localPath;
  page.previewImage({ currentTarget: { dataset: { url: original } } });
  assert.equal(zoom, original);
  page.nextItem();
  assert.equal(page.data.batchDialog.title, '上传本批并继续');
  page.confirmDialog();
  assert.equal(page.data.showCategoryPicker, true);
  assert.equal(fs.existsSync(original), true);
  await page.onBatchCategoryConfirm({ detail: { value: 0 } });
  assert.equal(requests.length, 2);
  assert.ok(requests[0].endsWith('/memoryCategory/getCategoryList'));
  assert.ok(requests[1].endsWith('/memoryItems/batchAddMemoryItems'));
  assert.equal(fs.existsSync(original), false);
  assert.equal(page.data.title, 'next');
  assert.equal(fs.readFileSync(page.data.contentModules[0].localPath, 'utf8'), 'bbbbb');
  assert.equal(page.data.pending, false);
});

test('the upload-all entry prompts when a subsequent batch exists', t => {
  setup(t);
  const page = loadPage('../pages/previewMemory/previewMemory.js');
  page.draft = { items: [{ imageStage: 'READY', title: '标题', modules: [{ type: 'text', content: '正文' }] }] };
  page.setData({ pending: true });
  page.onUploadAll();
  assert.equal(page.data.batchDialog.title, '上传本批并继续');
  page.cancelDialog();
  assert.equal(page.choosingCategory, false);
});
