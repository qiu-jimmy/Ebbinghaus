const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const zlib = require('node:zlib');
const media = require('../utils/docxMediaExtractor');
const { setup, writeZip } = require('./previewTestHelpers');

test('extracts STORE and all DEFLATE block types, without reading the entire archive', t => {
  const { folder, api } = setup(t);
  const source = folder + '/sample.docx';
  const bytes = Buffer.from('test data and repeated words '.repeat(13000));
  const entries = [
    { name: 'word/media/store.png', bytes },
    { name: 'word/media/raw.png', bytes, method: 8, options: { level: 0 } },
    { name: 'word/media/fixed.png', bytes, method: 8, options: { strategy: zlib.constants.Z_FIXED } },
    { name: 'word/media/dynamic.png', bytes, method: 8 },
    { name: 'word/media/old.emf', bytes: Buffer.from('unsupported') },
    { name: 'word/media/../evil.png', bytes: Buffer.from('ignore') }
  ];
  writeZip(source, entries);
  const bounded = api.readFileSync;
  api.readFileSync = (path, encoding, offset, length) => {
    assert.ok(Number.isInteger(offset) && length <= 65557, 'read only a bounded byte range');
    return bounded(path, encoding, offset, length);
  };
  const directory = media.readDirectory(api, source);
  for (const { name } of entries.slice(0, 4)) {
    const target = folder + '/output.png';
    media.extractMedia(api, source, directory.get(name), target);
    assert.deepEqual(fs.readFileSync(target), bytes);
  }
  assert.equal(directory.get('word/media/old.emf').unsupported, true);
  assert.throws(() => media.extractMedia(api, source, directory.get('word/media/old.emf'), folder + '/skip.emf'));
  assert.equal(fs.existsSync(folder + '/skip.emf'), false);
  assert.equal(directory.has('word/media/../evil.png'), false);
});

test('extracts the exact PNG from the supplied LangChain document', t => {
  const { folder, api } = setup(t);
  const source = process.env.EBH_SAMPLE_DOCX ||
    'C:/Users/28190/Documents/Codex/2026-11-07/new-chat/reference/LangChain_Interview_New_Format_Optimized(1).docx';
  if (!fs.existsSync(source)) return t.skip('Set EBH_SAMPLE_DOCX to the real fixture');
  const target = folder + '/real.png';
  const entry = media.readDirectory(api, source).get('word/media/image1.png');
  assert.equal(entry.size, 126228);
  media.extractMedia(api, source, entry, target);
  const png = fs.readFileSync(target);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.length, 126228);
});
