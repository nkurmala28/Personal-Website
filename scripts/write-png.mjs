import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

function word(value) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  return Buffer.concat([word(data.length), body, word(crc32(body))]);
}

// Square, 8-bit PNG. The first byte of every row is its filter type.
export function writePng(path, size, rows, type) {
  const color = {grayAlpha: 4, rgba: 6}[type];
  if (!color || rows.length !== size * (1 + size * (color === 4 ? 2 : 4))) {
    throw new Error('Invalid PNG scanlines or color type');
  }
  writeFileSync(path, Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR', Buffer.concat([word(size), word(size), Buffer.from([8,color,0,0,0])])),
    chunk('IDAT', deflateSync(rows, {level:9})),
    chunk('IEND', Buffer.alloc(0))
  ]));
}
