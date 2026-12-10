const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function writeZip(file, entries) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const { name, bytes, method = 0, options } of entries) {
    const label = Buffer.from(name);
    const compressed = method === 8 ? zlib.deflateRawSync(bytes, options) : bytes;
    const crc = crc32(bytes);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(method, 8);
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(compressed.length, 18);
    head.writeUInt32LE(bytes.length, 22);
    head.writeUInt16LE(label.length, 26);
    local.push(head, label, compressed);

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(20, 4);
    record.writeUInt16LE(20, 6);
    record.writeUInt16LE(method, 10);
    record.writeUInt32LE(crc, 16);
    record.writeUInt32LE(compressed.length, 20);
    record.writeUInt32LE(bytes.length, 24);
    record.writeUInt16LE(label.length, 28);
    record.writeUInt32LE(offset, 42);
    central.push(record, label);
    offset += head.length + label.length + compressed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  fs.writeFileSync(file, Buffer.concat([...local, directory, end]));
}

function setup(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ebh-preview-'));
  const userData = folder + '/user';
  fs.mkdirSync(userData);
  const store = new Map();
  const api = {
    ...fs,
    readFileSync(file, encoding, position, length) {
      if (position === undefined) return fs.readFileSync(file, encoding);
      const handle = fs.openSync(file, 'r');
      try {
        const bytes = Buffer.alloc(length);
        const read = fs.readSync(handle, bytes, 0, length, position);
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + read);
      } finally {
        fs.closeSync(handle);
      }
    },
    mkdirSync(file, recursive) { fs.mkdirSync(file, { recursive }); },
    rmdirSync(file, recursive) { fs.rmSync(file, { recursive }); },
    appendFileSync(file, bytes) { fs.appendFileSync(file, Buffer.from(bytes)); }
  };
  global.wx = {
    env: { USER_DATA_PATH: userData }, getFileSystemManager: () => api,
    setStorageSync: (key, value) => store.set(key, structuredClone(value)),
    getStorageSync: key => store.has(key) ? structuredClone(store.get(key)) : undefined,
    removeStorageSync: key => store.delete(key)
  };
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return { folder, userData, api };
}

function loadPage(modulePath) {
  let page;
  global.Page = config => { page = config; };
  const resolved = require.resolve(modulePath);
  delete require.cache[resolved];
  require(resolved);
  page.data = structuredClone(page.data);
  page.setData = function (values, callback) {
    Object.assign(this.data, values);
    callback?.();
  };
  return page;
}

module.exports = { setup, loadPage, writeZip };
