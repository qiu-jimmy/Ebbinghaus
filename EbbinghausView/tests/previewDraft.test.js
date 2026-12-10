const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const preview = require('../utils/previewDraft');
const { setup, writeZip } = require('./previewTestHelpers');

test('stages within budget, deduplicates, and releases the earlier batch before extracting the next one', t => {
  const { folder, userData } = setup(t);
  const archive = folder + '/sample.docx';
  writeZip(archive, [
    { name: 'word/media/a.png', bytes: Buffer.alloc(5, 1) },
    { name: 'word/media/b.png', bytes: Buffer.alloc(5, 2) },
    { name: 'word/media/c.tiff', bytes: Buffer.alloc(1) }
  ]);
  const baseline = userData + '/baseline';
  fs.closeSync(fs.openSync(baseline, 'w'));
  fs.truncateSync(baseline, preview.SAFE_TOTAL - 5);
  const draft = preview.createDraft();
  preview.addDocument(draft, { name: 'a.docx', path: archive }, [
    { content: 'docx://word/media/a.png/!&docx://word/media/a.png/!&docx://word/media/c.tiff' },
    { content: 'docx://word/media/b.png' }
  ]);

  preview.stageNextBatch(draft);
  preview.save(draft);
  assert.deepEqual(draft.items.map(item => item.imageStage), ['READY', 'PENDING_EXTRACT']);
  const [first, repeat, unsupported] = draft.items[0].modules;
  assert.equal(repeat.localPath, first.localPath);
  assert.equal(unsupported.status, 'unsupported');
  assert.equal(preview.diskUsage(wx.getFileSystemManager(), userData + '/import/' + draft.id), 5);

  preview.advance(draft);
  assert.equal(fs.existsSync(first.localPath), false);
  assert.equal(draft.items[0].imageStage, 'READY');
  assert.deepEqual(fs.readFileSync(draft.items[0].modules[0].localPath), Buffer.alloc(5, 2));
  assert.equal(preview.hasPending(draft), false);
});

test('restores persisted album files, cleans startup orphans, and removes the active folder on discard', t => {
  const { folder, userData } = setup(t);
  const orphan = userData + '/import/draft_orphan';
  fs.mkdirSync(orphan, { recursive: true });
  fs.writeFileSync(orphan + '/image.png', 'orphan');
  const draft = preview.createDraft();
  const picked = folder + '/image.png';
  fs.writeFileSync(picked, 'picked');
  const modules = preview.addPicked(draft, [{ path: picked, moduleId: 'my_image' }]);
  draft.items.push({ title: '已编辑', modules });
  preview.save(draft);
  fs.unlinkSync(picked);

  preview.cleanupOrphans();
  assert.equal(fs.existsSync(orphan), false);
  assert.equal(preview.load().items[0].title, '已编辑');
  assert.equal(fs.readFileSync(modules[0].localPath, 'utf8'), 'picked');
  preview.discard(draft.id);
  assert.equal(preview.load(), null);
  assert.equal(fs.existsSync(userData + '/import/' + draft.id), false);
});

test('keeps the current batch when an original pending document disappeared', t => {
  const { folder } = setup(t);
  const draft = preview.createDraft();
  preview.addDocument(draft, { name: 'lost.docx', path: folder + '/lost.docx' },
    [{ content: 'text' }, { content: 'docx://word/media/a.png' }]);
  draft.items[0].imageStage = 'READY';
  preview.save(draft);
  assert.throws(() => preview.advance(draft), /原文档已失效/);
  assert.equal(preview.load().items.length, 2);
});

test('enforces a 180 MiB task cap even when the device still has more free space', t => {
  const { folder, userData, api } = setup(t);
  const archive = folder + '/sample.docx';
  writeZip(archive, [
    { name: 'word/media/a.png', bytes: Buffer.from('aaaaa') },
    { name: 'word/media/b.png', bytes: Buffer.from('bbbbb') }
  ]);
  const draft = preview.createDraft();
  // A sparse file represents a previously staged image and uses negligible physical disk.
  const draftFolder = userData + '/import/' + draft.id;
  fs.mkdirSync(draftFolder, { recursive: true });
  const existing = draftFolder + '/existing.png';
  fs.writeFileSync(existing, '');
  fs.truncateSync(existing, preview.TASK_LIMIT - 5);
  preview.addDocument(draft, { name: 'a.docx', path: archive }, [
    { content: 'docx://word/media/a.png' }, { content: 'docx://word/media/b.png' }
  ]);
  preview.stageNextBatch(draft);
  assert.deepEqual(draft.items.map(item => item.imageStage), ['READY', 'PENDING_EXTRACT']);
  assert.equal(preview.diskUsage(api, draftFolder), preview.TASK_LIMIT);
});

test('persists oversized draft metadata with a local snapshot and removes it on discard', t => {
  const { userData } = setup(t);
  const draft = preview.createDraft();
  draft.items = [{ title: '题目', modules: [{ content: '中文'.repeat(150000) }] }];
  preview.save(draft);
  assert.deepEqual(wx.getStorageSync('preview_local_draft'), { id: draft.id, onDisk: true });
  assert.deepEqual(preview.load(), draft);
  preview.discard(draft.id);
  assert.equal(fs.existsSync(userData + '/import/' + draft.id), false);
});
