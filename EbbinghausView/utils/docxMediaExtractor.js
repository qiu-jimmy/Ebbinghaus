const MEDIA_PATH = /^(?:word|xl)\/media\/(?!\.{1,2}$)[^/\\\x00-\x1f]+$/;
const UNSUPPORTED = /\.(emf|wmf|tiff?)$/i;
const CHUNK_SIZE = 64 * 1024;
const LENGTH_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const DISTANCE_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

function read(fs, path, offset, size) {
  if (size === 0) return new Uint8Array(0);
  const bytes = new Uint8Array(fs.readFileSync(path, undefined, offset, size));
  if (bytes.length !== size) throw new Error('ZIP 数据不完整');
  return bytes;
}

function view(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function uint64(data, offset) {
  const value = data.getUint32(offset, true) + data.getUint32(offset + 4, true) * 0x100000000;
  if (!Number.isSafeInteger(value)) throw new Error('ZIP64 偏移超限');
  return value;
}

function directory(fs, path) {
  const size = fs.statSync(path).size;
  if (size < 22) throw new Error('DOCX 文件不完整');
  const tailLength = Math.min(size, 65557);
  const tail = view(read(fs, path, size - tailLength, tailLength));
  for (let i = tailLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) !== 0x06054b50 || i + 22 + tail.getUint16(i + 20, true) !== tailLength) continue;
    if (tail.getUint32(i + 4, true) !== 0) throw new Error('不支持多卷 ZIP');
    const count = tail.getUint16(i + 10, true);
    const length = tail.getUint32(i + 12, true);
    const start = tail.getUint32(i + 16, true);
    if (count !== 0xffff && length !== 0xffffffff && start !== 0xffffffff) return { count, length, start };
    const locator = view(read(fs, path, size - tailLength + i - 20, 20));
    if (locator.getUint32(0, true) !== 0x07064b50 || locator.getUint32(16, true) !== 1) throw new Error('ZIP64 目录无效');
    const end = view(read(fs, path, uint64(locator, 8), 56));
    if (end.getUint32(0, true) !== 0x06064b50 || end.getUint32(16, true) || end.getUint32(20, true)) {
      throw new Error('ZIP64 目录无效');
    }
    return { count: uint64(end, 32), length: uint64(end, 40), start: uint64(end, 48) };
  }
  throw new Error('未找到 DOCX 的 ZIP 目录');
}

function readDirectory(fs, path) {
  const { count, length, start } = directory(fs, path);
  const entries = new Map();
  let cursor = start;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > start + length) throw new Error('ZIP 目录不完整');
    const header = view(read(fs, path, cursor, 46));
    if (header.getUint32(0, true) !== 0x02014b50) throw new Error('ZIP 目录项无效');
    const nameLength = header.getUint16(28, true);
    const extraLength = header.getUint16(30, true);
    const variableOffset = cursor + 46;
    cursor = variableOffset + nameLength + extraLength + header.getUint16(32, true);
    if (cursor > start + length) throw new Error('ZIP 目录项超界');
    const rawName = read(fs, path, variableOffset, nameLength);
    let encoded = '';
    for (const byte of rawName) encoded += '%' + byte.toString(16).padStart(2, '0');
    let name;
    try { name = decodeURIComponent(encoded); } catch (_) { continue; }
    if (!MEDIA_PATH.test(name)) continue;
    const sizes = [header.getUint32(24, true), header.getUint32(20, true), header.getUint32(42, true)];
    if (sizes.includes(0xffffffff)) {
      const extra = view(read(fs, path, variableOffset + nameLength, extraLength));
      for (let offset = 0; offset + 4 <= extraLength;) {
        const fieldLength = extra.getUint16(offset + 2, true);
        if (extra.getUint16(offset, true) === 1) {
          let field = offset + 4;
          for (let index = 0; index < sizes.length; index++) {
            if (sizes[index] !== 0xffffffff) continue;
            if (field + 8 > offset + 4 + fieldLength) throw new Error('ZIP64 图片目录不完整');
            sizes[index] = uint64(extra, field);
            field += 8;
          }
          break;
        }
        offset += 4 + fieldLength;
      }
      if (sizes.includes(0xffffffff)) throw new Error('ZIP64 图片目录不完整');
    }
    if (entries.has(name)) throw new Error('ZIP 图片路径重复');
    entries.set(name, {
      name, size: sizes[0], compressed: sizes[1], offset: sizes[2],
      flags: header.getUint16(8, true), method: header.getUint16(10, true),
      crc: header.getUint32(16, true), unsupported: UNSUPPORTED.test(name)
    });
  }
  return entries;
}

function huffman(lengths) {
  const counts = Array(16).fill(0);
  for (const length of lengths) if (length) counts[length]++;
  const next = Array(16).fill(0);
  for (let length = 1; length <= 15; length++) {
    next[length] = (next[length - 1] + counts[length - 1]) * 2;
    if (next[length] + counts[length] > 1 << length) throw new Error('DEFLATE 编码表无效');
  }
  const symbols = Array.from({ length: 16 }, () => new Map());
  lengths.forEach((length, symbol) => {
    if (length) symbols[length].set(next[length]++, symbol);
  });
  return symbols;
}

const FIXED_LITERAL = huffman(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8));
const FIXED_DISTANCE = huffman(Array(32).fill(5));

function inflate(nextByte, emit, outputSize) {
  let bits = 0;
  let bitCount = 0;
  const window = new Uint8Array(32768);
  let written = 0;
  function take(count) {
    while (bitCount < count) {
      bits |= nextByte() << bitCount;
      bitCount += 8;
    }
    const value = bits & ((1 << count) - 1);
    bits >>>= count;
    bitCount -= count;
    return value;
  }
  function decode(tree) {
    let code = 0;
    for (let length = 1; length <= 15; length++) {
      code = code * 2 + take(1);
      if (tree[length].has(code)) return tree[length].get(code);
    }
    throw new Error('DEFLATE 符号无效');
  }
  function output(byte) {
    if (written >= outputSize) throw new Error('解压数据超过声明大小');
    window[written++ & 32767] = byte;
    emit(byte);
  }
  function dynamicTrees() {
    const literals = take(5) + 257;
    const distances = take(5) + 1;
    const count = take(4) + 4;
    const codeLengths = Array(19).fill(0);
    for (let i = 0; i < count; i++) codeLengths[CODE_LENGTH_ORDER[i]] = take(3);
    const tree = huffman(codeLengths);
    const lengths = [];
    while (lengths.length < literals + distances) {
      const symbol = decode(tree);
      if (symbol < 16) {
        lengths.push(symbol);
        continue;
      }
      if (symbol === 16 && !lengths.length) throw new Error('DEFLATE 重复码无效');
      const repeat = symbol === 16 ? take(2) + 3 : symbol === 17 ? take(3) + 3 : take(7) + 11;
      if (lengths.length + repeat > literals + distances) throw new Error('DEFLATE 编码表超界');
      const value = symbol === 16 ? lengths[lengths.length - 1] : 0;
      for (let i = 0; i < repeat; i++) lengths.push(value);
    }
    return [huffman(lengths.slice(0, literals)), huffman(lengths.slice(literals))];
  }
  let last;
  do {
    last = take(1);
    const type = take(2);
    if (type === 0) {
      take(bitCount % 8);
      const length = take(16);
      if ((length ^ take(16)) !== 65535) throw new Error('DEFLATE 存储块无效');
      for (let i = 0; i < length; i++) output(take(8));
      continue;
    }
    if (type === 3) throw new Error('DEFLATE 块类型无效');
    const [literals, distances] = type === 1 ? [FIXED_LITERAL, FIXED_DISTANCE] : dynamicTrees();
    for (;;) {
      const symbol = decode(literals);
      if (symbol < 256) {
        output(symbol);
        continue;
      }
      if (symbol === 256) break;
      const index = symbol - 257;
      if (index >= LENGTH_BASE.length) throw new Error('DEFLATE 长度无效');
      const length = LENGTH_BASE[index] + take(index < 8 || index === 28 ? 0 : (index >> 2) - 1);
      const distanceCode = decode(distances);
      if (distanceCode >= DISTANCE_BASE.length) throw new Error('DEFLATE 距离无效');
      const distance = DISTANCE_BASE[distanceCode] + take(Math.max(0, (distanceCode >> 1) - 1));
      if (distance > written) throw new Error('DEFLATE 回溯超界');
      for (let i = 0; i < length; i++) output(window[(written - distance) & 32767]);
    }
  } while (!last);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function extractMedia(fs, path, entry, destination) {
  if (entry.unsupported || (entry.flags & 1) || ![0, 8].includes(entry.method)) {
    throw new Error('不支持此 ZIP 图片条目');
  }
  const header = view(read(fs, path, entry.offset, 30));
  if (header.getUint32(0, true) !== 0x04034b50 || header.getUint16(8, true) !== entry.method) {
    throw new Error('ZIP 图片本地记录无效');
  }
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  if (start + entry.compressed > fs.statSync(path).size) throw new Error('ZIP 图片数据超界');

  let input = new Uint8Array(0);
  let offset = 0;
  let consumed = 0;
  function nextByte() {
    if (offset === input.length) {
      const length = Math.min(CHUNK_SIZE, entry.compressed - consumed);
      if (length <= 0) throw new Error('ZIP 图片数据不完整');
      input = read(fs, path, start + consumed, length);
      consumed += length;
      offset = 0;
    }
    return input[offset++];
  }

  const chunk = new Uint8Array(CHUNK_SIZE);
  let buffered = 0;
  let written = 0;
  let crc = -1;
  function flush() {
    if (buffered) fs.appendFileSync(destination, chunk.buffer.slice(0, buffered));
    buffered = 0;
  }
  function emit(byte) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 255];
    chunk[buffered++] = byte;
    written++;
    if (buffered === chunk.length) flush();
  }
  fs.writeFileSync(destination, '');
  try {
    if (entry.method === 0) {
      if (entry.compressed !== entry.size) throw new Error('ZIP STORE 图片长度无效');
      for (let i = 0; i < entry.size; i++) emit(nextByte());
    } else {
      inflate(nextByte, emit, entry.size);
    }
    if (written !== entry.size || ((crc ^ -1) >>> 0) !== entry.crc) throw new Error('ZIP 图片校验失败');
    flush();
  } catch (error) {
    fs.unlinkSync(destination);
    throw error;
  }
}

module.exports = { MEDIA_PATH, UNSUPPORTED, readDirectory, extractMedia };
