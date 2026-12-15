// Small repeating layer of translucent fibres for the mobile drawer.
import { writePng } from './write-png.mjs';
const size = 128;
const rows = Buffer.alloc((size * 2 + 1) * size);
let seed = 247;
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const i = y * (size * 2 + 1) + 1 + x * 2;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    rows[i] = seed >>> 31 ? 255 : 0;
    rows[i + 1] = (seed >>> 27) & 15;
  }
}
writePng(new URL('../textures/tray-grain.png', import.meta.url), size, rows, 'grayAlpha');
