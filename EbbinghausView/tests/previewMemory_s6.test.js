const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const draftUtil = require('../utils/previewDraft');
const { setup, loadPage } = require('./previewTestHelpers');

test('validation opens before category selection and jumps to the first incomplete card', t => {
  setup(t);
  const draft = draftUtil.createDraft();
  draftUtil.addDocument(draft, { name: 'sample.txt' }, [
    { title: '第一张', content: '正文' },
    { title: '第二张', content: '正文' }
  ]);
  draftUtil.stageNextBatch(draft);
  draft.items[1].title = '';
  draft.items[1].modules = [];
  draftUtil.save(draft);
  const page = loadPage('../pages/previewMemory/previewMemory.js');
  wx.request = () => assert.fail('incomplete cards must block category selection');
  page.onLoad();
  page.onUploadAll();
  assert.equal(page.data.batchDialog.content, '第 2 张卡片缺少标题和正文。');
  assert.equal(page.data.batchDialog.confirmText, '前往第 2 张');
  page.cancelDialog();
  assert.equal(page.data.currentIndex, 0);
  page.onUploadAll();
  page.confirmDialog();
  assert.equal(page.data.currentIndex, 1);
  assert.equal(page.data.validationAnchor, 'preview-title');
  assert.equal(page.data.focusMissingTitle, true);
  assert.equal(page.data.missingContent, true);
  page.onTitleInput({ detail: { value: '补填标题' } });
  page.onUploadAll();
  page.confirmDialog();
  assert.equal(page.data.validationAnchor, 'preview-content');
  assert.equal(page.data.focusMissingTitle, false);
  assert.equal(page.data.missingTitle, false);
});

test('edits and copied album images survive a fresh page; discard requires confirmation', t => {
  const { folder } = setup(t);
  const draft = draftUtil.createDraft();
  draftUtil.addDocument(draft, { name: 'sample.docx' }, [{ title: 'Original', content: 'module' }]);
  draftUtil.stageNextBatch(draft);
  draftUtil.save(draft);
  const image = folder + '/picked.png';
  fs.writeFileSync(image, 'test');
  wx.chooseMedia = options => options.success({ tempFiles: [{ tempFilePath: image }] });
  const page = loadPage('../pages/previewMemory/previewMemory.js');
  page.onLoad();
  page.onTitleInput({ detail: { value: '修改后的标题' } });
  page.addImage();
  fs.unlinkSync(image);

  const fresh = loadPage('../pages/previewMemory/previewMemory.js');
  fresh.onLoad();
  assert.equal(fresh.data.title, '修改后的标题');
  assert.equal(fresh.data.contentModules.length, 2);
  const saved = fresh.data.contentModules[1].localPath;
  assert.ok(fs.existsSync(saved));

  fresh.goBack();
  assert.equal(fresh.data.showExitSheet, true);
  fresh.onExitAction({ detail: { index: 1 } });
  assert.equal(fresh.data.showExitSheet, false);
  assert.equal(fresh.data.batchDialog.destructive, true);
  fresh.cancelDialog();
  assert.ok(fs.existsSync(saved));
  wx.navigateBack = () => {};
  fresh.onDiscardTap();
  fresh.confirmDialog();
  assert.equal(fs.existsSync(saved), false);
  assert.equal(draftUtil.load(), null);
});

test('upload all retains the draft on rejection and clears it after a successful retry', async t => {
  setup(t);
  const draft = draftUtil.createDraft();
  draftUtil.addDocument(draft, { name: 'sample.txt' }, [{ title: '标题', content: '正文' }]);
  draftUtil.stageNextBatch(draft);
  draftUtil.save(draft);
  const page = loadPage('../pages/previewMemory/previewMemory.js');
  wx.setStorageSync('userInfo', { token: 'test' });
  wx.showLoading = wx.hideLoading = wx.showToast = wx.navigateBack = () => {};
  let attempt = 0;
  wx.request = options => {
    if (options.method !== 'POST') {
      options.success({ statusCode: 200, data: [{ id: 7, name: '分类' }] });
      return;
    }
    assert.deepEqual(options.data, [{ categoryId: 7, title: '标题', hint: '', content: '正文' }]);
    options.success({ statusCode: 200, data: ++attempt === 1 ? { code: 0, msg: '保存失败' } : { code: 1 } });
  };
  page.onLoad();
  page.onUploadAll();
  await page.onBatchCategoryConfirm({ detail: { value: 0 } });
  assert.equal(page.data.batchDialog.content, '保存失败');
  page.confirmDialog();
  assert.equal(draftUtil.load().items[0].title, '标题');
  page.onUploadAll();
  await page.onBatchCategoryConfirm({ detail: { value: 0 } });
  assert.equal(draftUtil.load(), null);
});
