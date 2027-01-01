// Minimal ZIP file builder (no compression, "store" method), enough to assemble a .docx.
// Works in the browser and in Node, without dependencies.

let CRC_TABLE = null;

function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    CRC_TABLE[n] = c >>> 0;
  }
  return CRC_TABLE;
}

export function crc32(bytes) {
  const t = crcTable();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function utf8(text) {
  return new TextEncoder().encode(text);
}

function dosDate(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const day = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, day };
}

// files: [{ name: 'word/document.xml', data: Uint8Array | string }]
export function createZip(files, when = new Date()) {
  const { time, day } = dosDate(when);
  const entries = files.map(a => {
    const data = typeof a.data === 'string' ? utf8(a.data) : a.data;
    return { name: utf8(a.name), data, crc: crc32(data) };
  });

  const localSize = entries.reduce((s, x) => s + 30 + x.name.length + x.data.length, 0);
  const centralSize = entries.reduce((s, x) => s + 46 + x.name.length, 0);
  const output = new Uint8Array(localSize + centralSize + 22);
  const v = new DataView(output.buffer);
  let pos = 0;
  const offsets = [];

  for (const x of entries) {
    offsets.push(pos);
    v.setUint32(pos, 0x04034b50, true);
    v.setUint16(pos + 4, 20, true); // version needed
    v.setUint16(pos + 6, 0x0800, true); // names in UTF-8
    v.setUint16(pos + 8, 0, true); // no compression
    v.setUint16(pos + 10, time, true);
    v.setUint16(pos + 12, day, true);
    v.setUint32(pos + 14, x.crc, true);
    v.setUint32(pos + 18, x.data.length, true);
    v.setUint32(pos + 22, x.data.length, true);
    v.setUint16(pos + 26, x.name.length, true);
    v.setUint16(pos + 28, 0, true);
    output.set(x.name, pos + 30);
    output.set(x.data, pos + 30 + x.name.length);
    pos += 30 + x.name.length + x.data.length;
  }

  const centralStart = pos;
  entries.forEach((x, i) => {
    v.setUint32(pos, 0x02014b50, true);
    v.setUint16(pos + 4, 20, true);
    v.setUint16(pos + 6, 20, true);
    v.setUint16(pos + 8, 0x0800, true);
    v.setUint16(pos + 10, 0, true);
    v.setUint16(pos + 12, time, true);
    v.setUint16(pos + 14, day, true);
    v.setUint32(pos + 16, x.crc, true);
    v.setUint32(pos + 20, x.data.length, true);
    v.setUint32(pos + 24, x.data.length, true);
    v.setUint16(pos + 28, x.name.length, true);
    v.setUint16(pos + 30, 0, true); // extra
    v.setUint16(pos + 32, 0, true); // comment
    v.setUint16(pos + 34, 0, true); // disk
    v.setUint16(pos + 36, 0, true); // internal attributes
    v.setUint32(pos + 38, 0, true); // external attributes
    v.setUint32(pos + 42, offsets[i], true);
    output.set(x.name, pos + 46);
    pos += 46 + x.name.length;
  });

  v.setUint32(pos, 0x06054b50, true);
  v.setUint16(pos + 4, 0, true);
  v.setUint16(pos + 6, 0, true);
  v.setUint16(pos + 8, entries.length, true);
  v.setUint16(pos + 10, entries.length, true);
  v.setUint32(pos + 12, pos - centralStart, true);
  v.setUint32(pos + 16, centralStart, true);
  v.setUint16(pos + 20, 0, true);
  return output;
}

// Simple reader, used by the tests to check what was written.
export function readZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  if (v.getUint32(end, true) !== 0x06054b50) throw new Error('end of ZIP not found');
  const total = v.getUint16(end + 10, true);
  let pos = v.getUint32(end + 16, true);
  const dec = new TextDecoder();
  const files = [];
  for (let i = 0; i < total; i++) {
    if (v.getUint32(pos, true) !== 0x02014b50) throw new Error('corrupted central directory');
    const crc = v.getUint32(pos + 16, true);
    const size = v.getUint32(pos + 24, true);
    const nameLength = v.getUint16(pos + 28, true);
    const location = v.getUint32(pos + 42, true);
    const name = dec.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    const localNameLength = v.getUint16(location + 26, true);
    const localExtraLength = v.getUint16(location + 28, true);
    const start = location + 30 + localNameLength + localExtraLength;
    const data = bytes.subarray(start, start + size);
    files.push({ name, data, crc, crcMatches: crc32(data) === crc });
    pos += 46 + nameLength + v.getUint16(pos + 30, true) + v.getUint16(pos + 32, true);
  }
  return files;
}
