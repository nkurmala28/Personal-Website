// Run with node scripts/bake-soccer.mjs. Preserve the original enamel artwork pixel for pixel.
import { writePng } from './write-png.mjs';

const S = 1024, rad = d => d * Math.PI / 180;
const clamp = (x,a,b) => Math.min(b, Math.max(a,x));
const lerp = (a,b,t) => a + (b - a) * t;
function artwork() {
  /* the panels are the truncated icosahedron projected from its centre onto the sphere: a direction belongs to whichever face plane it meets
     first. Pentagons sit on the icosahedron's vertices, hexagons on its faces; one pentagon faces up, and the view is a hemisphere seen
     from above, so the five pentagons round it show at the rim the way a ball does. */
  const ph = (1 + Math.sqrt(5)) / 2, un = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const IV = [[-1, ph, 0], [1, ph, 0], [-1, -ph, 0], [1, -ph, 0], [0, -1, ph], [0, 1, ph], [0, -1, -ph], [0, 1, -ph], [ph, 0, -1], [ph, 0, 1], [-ph, 0, -1], [-ph, 0, 1]], F = [];
  const near = (a, b) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < 1e-6;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(IV[i], IV[j]) && near(IV[j], IV[k]) && near(IV[i], IV[k])) F.push(un([IV[i][0] + IV[j][0] + IV[k][0], IV[i][1] + IV[j][1] + IV[k][1], IV[i][2] + IV[j][2] + IV[k][2]]));
  const up = un(IV[5]), ax = un([up[1], -up[0], 0]), ang = Math.acos(up[2]), spin = rad(9);   // turn the ball so pentagon 5 looks straight up, then give it a quarter twist
  const rot = (v) => { const cA = Math.cos(ang), sA = Math.sin(ang), d = ax[0] * v[0] + ax[1] * v[1] + ax[2] * v[2], cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]];
    const w = [v[0] * cA + cr[0] * sA + ax[0] * d * (1 - cA), v[1] * cA + cr[1] * sA + ax[1] * d * (1 - cA), v[2] * cA + cr[2] * sA + ax[2] * d * (1 - cA)], cs = Math.cos(spin), sn = Math.sin(spin); return [w[0] * cs - w[1] * sn, w[0] * sn + w[1] * cs, w[2]]; };
  const N = IV.map((v) => [rot(un(v)), 1 / 2.32744]).concat(F.map((v) => [rot(v), 1 / 2.26728]));   // face normals, each over its distance from the centre (edge 1)
  const D = new Uint8ClampedArray(S * S * 4), sm = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const x = (px + 0.5) / S * 2 - 1, y = 1 - (py + 0.5) / S * 2, q = x * x + y * y, o = (py * S + px) * 4; if (q > 1.0) { D[o] = 238; D[o + 1] = 235; D[o + 2] = 228; D[o + 3] = 255; continue; }
    const z = Math.sqrt(1 - q); let b1 = -9, b2 = -9, k1 = 0; for (let k = 0; k < 32; k++) { const n = N[k][0], sc = (n[0] * x + n[1] * y + n[2] * z) * N[k][1]; if (sc > b1) { b2 = b1; b1 = sc; k1 = k; } else if (sc > b2) b2 = sc; }
    const seam = 1 - sm(0.0035, 0.009, (b1 - b2) / b1 * Math.max(z, 0.25)), pent = k1 < 12, c0 = pent ? [16, 17, 19] : [240, 237, 230];
    D[o] = lerp(c0[0], 52, seam * (pent ? 0.25 : 0.85)); D[o + 1] = lerp(c0[1], 52, seam * (pent ? 0.25 : 0.85)); D[o + 2] = lerp(c0[2], 56, seam * (pent ? 0.25 : 0.85)); D[o + 3] = 255; }
  return Buffer.from(D.buffer);
}

// PNG with 8-bit RGBA scanlines and no filtering.
const pixels = artwork(), stride = S * 4;
const rows = Buffer.alloc((stride + 1) * S);
for (let y = 0; y < S; y++) pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
writePng(new URL('../textures/soccer.png', import.meta.url), S, rows, 'rgba');
