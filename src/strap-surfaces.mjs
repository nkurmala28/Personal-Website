const TAU = Math.PI * 2, rad = (d) => d * Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const prng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const runG = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };   // runs a baking generator to the end in one go
const CALF = { L: [80, 105], n: [80, 105], hole: 60.5, holes: [41, 47.5, 54, 60.5, 67, 73.5, 80], zt0: -4.3, hc: 34, uc: 1.6, tau0: 0, t70: 0.4 };
export { SPX, sSmooth, sLat, sFbm, sNoise, grainTileG, sPut, STRAPS, CALF, prng, runG };

/* strap surfaces are baked per pixel, in mm: a height field (it becomes the normal map), a colour and a roughness, then the seam and the scratches are drawn on top.
   A stitched strap has one texture for its whole length (512 x 1024, 26 px per mm) so creases, wear and the box stitch sit where they would on a real one; webbing tiles. */
const SPX = 512 / 19.7, sSmooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const sLat = (() => { const r = prng(9), t = new Float32Array(65536); for (let i = 0; i < 65536; i++) t[i] = r(); return t; })();
const sNoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8, a = sLat[x0 + y0], b = sLat[x1 + y0], c = sLat[x0 + y1], d = sLat[x1 + y1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const sFbm = (x, y, o) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * sNoise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s / n; };
/* leather grain as a tile of cells: e is 0 on the fine creases between cells, f the distance to the cell's pore, v one value per cell */
const grainMemo = {};   // the grain is the same for every piece that asks for it, so it is worked out once
function* grainTileG(cell, sd) { const key = cell + ',' + sd; if (grainMemo[key]) return grainMemo[key]; const N = 256, n = Math.round(N / cell), r = prng(sd), px = new Float32Array(n * n), py = new Float32Array(n * n), pv = new Float32Array(n * n), e = new Float32Array(N * N), f = new Float32Array(N * N), v = new Float32Array(N * N);
  for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); pv[i] = r(); }
  for (let y = 0; y < N; y++) { if (!(y & 31)) yield; for (let x = 0; x < N; x++) { const gx = x * n / N, gy = y * n / N, ix = Math.floor(gx), iy = Math.floor(gy); let f1 = 9, f2 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const jx = ix + dx, jy = iy + dy, k = ((jx % n + n) % n) + ((jy % n + n) % n) * n, d = Math.hypot(jx + px[k] - gx, jy + py[k] - gy); if (d < f1) { f2 = f1; f1 = d; id = k; } else if (d < f2) f2 = d; }
    const i = y * N + x; e[i] = f2 - f1; f[i] = f1; v[i] = pv[id]; } }
  return (grainMemo[key] = { e, f, v }); }
function* strapBake(H, tile, fill, draw) {   // a generator: it yields every few rows so a strap can be baked a slice per frame (runG bakes it in one go)
  const W = 512, n = W * H, h = new Float32Array(n), mk = () => { if (typeof document === 'undefined') return new OffscreenCanvas(W, H); const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const cC = mk(), gC = cC.getContext('2d'), iC = gC.createImageData(W, H), cR = mk(), gR = cR.getContext('2d'), iR = gR.createImageData(W, H), cF = mk(), gF = cF.getContext('2d', { willReadFrequently: true });
  yield* fill(h, iC.data, iR.data, W, H); yield; gC.putImageData(iC, 0, 0); gR.putImageData(iR, 0, 0); yield;
  if (draw) { gF.fillStyle = '#808080'; gF.fillRect(0, 0, W, H); draw(gC, gF, gR, W, H); yield; const f = gF.getImageData(0, 0, W, H).data; for (let i = 0; i < n; i++) h[i] += (f[i * 4] - 128) * 0.0016; }   // drawn height: 128 is level, one step is 1.6 microns
  const cN = mk(), gN = cN.getContext('2d'), iN = gN.createImageData(W, H), d = iN.data;
  for (let y = 0; y < H; y++) { if (!(y & 31)) yield; const ya = tile ? (y + H - 1) % H : Math.max(0, y - 1), yb = tile ? (y + 1) % H : Math.min(H - 1, y + 1);
    for (let x = 0; x < W; x++) { const xa = Math.max(0, x - 1), xb = Math.min(W - 1, x + 1), dx = (h[y * W + xb] - h[y * W + xa]) * SPX * 0.5, dy = (h[yb * W + x] - h[ya * W + x]) * SPX * 0.5, l = 127.5 / Math.hypot(dx, dy, 1), j = (y * W + x) * 4; d[j] = 127.5 - dx * l; d[j + 1] = 127.5 - dy * l; d[j + 2] = 127.5 + l; d[j + 3] = 255; } }
  yield; gN.putImageData(iN, 0, 0); yield;
  return { map: cC, normalMap: cN, roughnessMap: cR };
}
const sPut = (C, R, i, r, g, b, ro) => { const j = i * 4; C[j] = r; C[j + 1] = g; C[j + 2] = b; C[j + 3] = 255; R[j] = R[j + 1] = R[j + 2] = ro * 255; R[j + 3] = 255; };
/* creases across the strap where it bends: a soft valley with slightly raised shoulders, wandering, fading at both ends. Each is [mm from the lug, depth mm, width mm, how much it shows in colour] */
function sCrease(list, sd, h, L, ro, W, H) { const r = prng(sd); list.forEach((c) => { const xa = W * (0.14 + r() * 0.2), xb = W * (0.86 - r() * 0.2), ph = r() * 9, fq = 0.006 + r() * 0.012, am = (0.12 + 0.3 * r()) * SPX, wd = c[2] * SPX;
  for (let x = xa | 0; x < xb; x++) { const t = clamp((x - xa) / (xb - xa), 0, 1), s = Math.pow(Math.sin(Math.PI * t), 0.6) * (0.55 + 0.9 * sNoise(x / 34, ph * 7)), yc = c[0] * SPX + am * Math.sin(x * fq + ph) + 7 * (sNoise(x / 46, ph * 3) - 0.5), r0 = Math.ceil(wd * 3.2);
    for (let y = Math.max(0, (yc - r0) | 0); y <= Math.min(H - 1, yc + r0); y++) { const q = (y - yc) / wd, v = Math.exp(-q * q), sh = Math.exp(-(Math.abs(q) - 1.7) * (Math.abs(q) - 1.7) * 1.5), i = y * W + x; h[i] += c[1] * s * (0.4 * sh - v); L[i] += c[3] * s * (0.55 * sh - v); ro[i] += 0.1 * s * v - 0.06 * s * sh; } } }); }
/* the seam: a row down each side and a box row under the lug, a hole every 3 mm, each stitch leaning a little the way saddle stitching does */
const SEAM = [2.15 * SPX, 512 - 2.15 * SPX];
function seam(H, fn, cross) { const r = prng(31), P = 2.8 * SPX, j = () => (r() - 0.5) * 0.12 * SPX;
  SEAM.forEach((x) => { let a = [x + j(), 3.2 * SPX]; for (let y = 3.2 * SPX + P; y < H + P; y += P) { const b = [x + j(), y + j()]; fn(a, b); a = b; } });
  [6.0].concat(cross || []).forEach((mm) => { let a = [SEAM[0], mm * SPX]; for (let i = 1; i <= 6; i++) { const b = [lerp(SEAM[0], SEAM[1], i / 6) + (i < 6 ? j() : 0), mm * SPX + (i < 6 ? j() : 0)]; fn(a, b); a = b; } }); }
function sew(gC, gF, gR, H, col, tw, shade = 1, cross, proud = 1) { const w = tw * SPX, rd = prng(47); [gC, gF, gR].forEach((g) => { g.lineCap = 'round'; });
  const chan = (g, style, lw) => { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); SEAM.forEach((x) => { g.moveTo(x, 2.8 * SPX); g.lineTo(x, H); }); [6].concat(cross || []).forEach((mm) => { g.moveTo(SEAM[0], mm * SPX); g.lineTo(SEAM[1], mm * SPX); }); g.stroke(); };
  chan(gF, 'rgba(0,0,0,.06)', 1.5 * SPX); chan(gF, 'rgba(0,0,0,.08)', 0.9 * SPX); chan(gF, 'rgba(0,0,0,.09)', 0.45 * SPX);     // the channel the thread pulls the leather into
  chan(gC, 'rgba(0,0,0,' + 0.07 * shade + ')', 1.3 * SPX); chan(gC, 'rgba(0,0,0,' + 0.09 * shade + ')', 0.6 * SPX);
  seam(H, (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, s = 0.06 * SPX, inn = 0.13 * SPX, x0 = a[0] + ux * inn + uy * s, y0 = a[1] + uy * inn - ux * s, x1 = b[0] - ux * inn - uy * s, y1 = b[1] - uy * inn + ux * s;
    const line = (g, style, lw, o = 0) => { g.strokeStyle = style; g.lineWidth = lw; g.beginPath(); g.moveTo(x0 - uy * o, y0 + ux * o); g.lineTo(x1 - uy * o, y1 + ux * o); g.stroke(); };
    [a, b].forEach((p) => { [[gF, 'rgba(0,0,0,.4)'], [gC, 'rgba(0,0,0,' + 0.3 * shade + ')']].forEach(([g, c]) => { g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], 0.19 * SPX, 0, TAU); g.fill(); }); });
    [[48, 1], [86, 0.62], [114, 0.26]].forEach(([q, k]) => { const v = Math.round(128 + q * proud); line(gF, 'rgb(' + v + ',' + v + ',' + v + ')', w * k); });                                         // a round thread, standing a little proud
    line(gC, col, w); line(gC, 'rgba(40,28,14,' + (0.04 + 0.16 * rd()) * shade + ')', w); line(gC, 'rgba(0,0,0,.16)', w * 0.3, w * 0.36); line(gC, 'rgba(255,255,255,.12)', w * 0.25, -w * 0.2);
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (0.34 * SPX))), ca = Math.cos(1.0), sa = Math.sin(1.0), tx = (ux * ca - uy * sa) * w * 0.5, ty = (ux * sa + uy * ca) * w * 0.5; gC.strokeStyle = 'rgba(0,0,0,.13)'; gC.lineWidth = 1;     // the twist of the thread
    for (let k = 1; k < n; k++) { const cx = lerp(x0, x1, k / n), cy = lerp(y0, y1, k / n); gC.beginPath(); gC.moveTo(cx - tx, cy - ty); gC.lineTo(cx + tx, cy + ty); gC.stroke(); }
    line(gR, '#d4d4d4', w); }, cross); }
/* a few fine scratches: the finish broken to a lighter, duller tone, skipping where the grain dips. Colour and sheen only; nothing deep enough to catch the light */
function sScratch(gC, gR, H, n, sd, tone) { const r = prng(sd); for (let i = 0; i < n; i++) { const x = 512 * (0.18 + 0.64 * r()), y = H * (0.14 + 0.76 * r()), a = (r() > 0.5 ? 0.9 : 2.2) + (r() - 0.5) * 0.9, l = SPX * (1 + 4.5 * r() * r()), k = (r() - 0.5) * 0.35 * l, al = 0.1 + 0.16 * r(), lw = 1.3 + r() * 1.3, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, cx = (x + x1) / 2 - Math.sin(a) * k, cy = (y + y1) / 2 + Math.cos(a) * k, seg = 6 + (r() * 6 | 0);
  const at = (t) => [(1 - t) * (1 - t) * x + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y + 2 * (1 - t) * t * cy + t * t * y1];
  for (let q = 0; q < seg; q++) { const fa = al * Math.sqrt(Math.sin(Math.PI * (q + 0.5) / seg)) * (0.5 + 0.5 * r()); if (r() < 0.22) continue; const p0 = at(q / seg), p1 = at((q + 0.92) / seg);
    [[gC, 'rgba(' + tone + ',' + fa + ')', lw], [gR, 'rgba(255,255,255,' + fa * 0.6 + ')', lw * 1.6]].forEach(([g, c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }); } } }
/* buckle holes: punched ovals, 1.8 across by 2.2 along, their rims pressed in and burnished dark. The texture is drawn for a 19.7 mm strap and squeezed onto the 16 mm tail */
const sHoles = (gC, gF, gR, list, lin) => list.forEach((mm) => { const y = mm * SPX, rx = 0.9 * SPX * 19.7 / 16, ry = 1.1 * SPX; [[gF, 'rgba(0,0,0,.4)', 1.4], [gF, '#000', 1], [gC, 'rgba(0,0,0,.3)', 1.35], [gC, lin ? '#160f08' : '#03050a', 1], [gR, '#f4f4f4', 1]].forEach(([g, c, k]) => { g.fillStyle = c; g.beginPath(); g.ellipse(256, y, rx * k, ry * k, 0, 0, TAU); g.fill(); }); });
/* leather: fine grain and pores, tone that wanders, pull-up where the padding is rubbed, burnished dark at the edges and at the lug, creased where it bends */
function* leatherMaps(o) { const T = yield* grainTileG(o.cell, o.sd);
  return yield* strapBake(o.H || 1024, false, function* (h, C, R, W, H) { const n = W * H, L = new Float32Array(n), wr = new Float32Array(n), ro = new Float32Array(n);
    const cr = new Float32Array(W); if (o.crown) for (let x = 0; x < W; x++) { const d = x / SPX - 9.85; cr[x] = o.crown * Math.exp(-d * d / 14); }
    const Q = W >> 2, b1 = new Float32Array(Q), b2 = new Float32Array(Q), bx = new Float32Array(Q), by = new Float32Array(Q);   // the slow-moving terms are worked out once per 4 x 4 block
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const lug = Math.exp(-y / SPX / 2.4); if (!(y & 3)) for (let q = 0; q < Q; q++) { const x = q * 4 + 2; b1[q] = sFbm(x / 64, y / 64, 2); b2[q] = sFbm(x / 190 + 40, y / 190, 2); bx[q] = 6 * (sNoise(x / 26, y / 26) - 0.5); by[q] = 6 * (sNoise(x / 26 + 31, y / 26 + 7) - 0.5); }
      for (let x = 0; x < W; x++) { const i = y * W + x, q = x >> 2, xm = x / SPX, e = Math.min(xm, 19.7 - xm), ti = ((x + bx[q]) & 255) + (((y + by[q]) & 255) << 8);
      const val = (1 - sSmooth(T.e[ti] / o.gw)) * sSmooth(sNoise(x / 11 + 3, y / 11 + 8) * 2.6 - 0.75), dome = 1 - Math.min(1, T.f[ti] * T.f[ti] * 3), pore = T.f[ti] < 0.17 && T.v[ti] > 0.45 ? o.pore : 0, n1 = b1[q], n2 = b2[q], mic = sLat[(x * 3 + y * 1021) & 65535] - 0.5, pad = sSmooth((e - 2.4) / 4), edge = 1 - sSmooth(e / 1.7);
      wr[i] = clamp(o.wear * (0.3 + 1.6 * (n2 - 0.5) + 0.45 * pad + 0.8 * (n1 - 0.5) + cr[x] * (0.5 + n1)) * (1 - 0.55 * val), 0, 1);
      L[i] = 1 + o.mottle * (n1 - 0.5) + o.mottle * 0.7 * (n2 - 0.5) - o.edge * edge * edge - o.lug * lug - o.gcol * val - 0.3 * pore + 0.04 * mic;
      h[i] = -o.gh * val + o.gh * 0.5 * dome - 0.035 * pore + 0.004 * mic; ro[i] = o.ro + 0.12 * val - o.shine * wr[i] - 0.1 * lug + 0.06 * mic + 0.06 * (n1 - 0.5); } }
    yield; sCrease(o.creases, o.sd + 5, h, L, ro, W, H); if (o.growth) sGrowth(o.growth, o.sd + 3, h, L, ro, W, H);
    for (let i = 0; i < n; i++) { if (!(i & 131071)) yield; const t = wr[i], l = L[i]; sPut(C, R, i, lerp(o.base[0], o.hi[0], t) * l, lerp(o.base[1], o.hi[1], t) * l, lerp(o.base[2], o.hi[2], t) * l, clamp(ro[i], 0.2, 1)); }
  }, (gC, gF, gR, W, H) => {
    if (o.line) [1.05 * SPX, W - 1.05 * SPX].forEach((x) => { [[gF, 'rgba(0,0,0,.2)'], [gC, 'rgba(0,0,0,.16)']].forEach(([g, c]) => { g.fillStyle = c; g.fillRect(x - 1.5, 0, 3, H); }); });   // the creased line a dress strap carries inside its edge
    if (o.foll) sPores(gC, gF, gR, H, o.sd + 13, o.foll[0], o.foll[1]);
    sew(gC, gF, gR, H, o.thread, 0.4, o.shade, o.cross); if (o.holes) sHoles(gC, gF, gR, o.holes); sScratch(gC, gR, H, o.scratches, o.sd + 9, o.tone); }); }
/* sailcloth: a tight plain weave over padding. Every thread is a little different, which is what still reads when the weave itself is too fine to see */
function sailMaps(o) { return strapBake(o.H || 1024, false, function* (h, C, R, W, H) { const n = W * H, L = new Float32Array(n), ro = new Float32Array(n), P = W / 72; let pn = 0.5;
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const lug = Math.exp(-y / SPX / 2.4); for (let x = 0; x < W; x++) { const i = y * W + x, xm = x / SPX, e = Math.min(xm, 19.7 - xm), cx = x / P, cy = y / P, ix = cx | 0, iy = cy | 0, sx = Math.sin(Math.PI * (cx - ix)), sy = Math.sin(Math.PI * (cy - iy)), over = (ix + iy) & 1;
      const top = over ? sx * (0.5 + 0.5 * sy) : sy * (0.5 + 0.5 * sx), tv = over ? sLat[(ix * 131 + 7) & 65535] : sLat[(iy * 197 + 30011) & 65535], cv = sLat[(ix * 71 + iy * 1237) & 65535], n1 = (x & 3) ? pn : (pn = sFbm(x / 90, y / 90, 2)), pad = sSmooth((e - 2.4) / 4), edge = 1 - sSmooth(e / 1.5);
      L[i] = (0.7 + 0.36 * top) * (1 + 0.22 * (tv - 0.5) + 0.1 * (cv - 0.5) + 0.14 * (n1 - 0.5) + 0.05 * pad * n1) * (1 - 0.16 * edge * edge - 0.1 * lug);
      h[i] = 0.04 * top; ro[i] = 0.9 - 0.2 * top - 0.06 * lug; } }
    yield; sCrease(o.creases, 61, h, L, ro, W, H);
    for (let i = 0; i < n; i++) { if (!(i & 131071)) yield; sPut(C, R, i, o.base[0] * L[i], o.base[1] * L[i], o.base[2] * L[i], clamp(ro[i], 0.3, 1)); }
  }, (gC, gF, gR, W, H) => { sew(gC, gF, gR, H, o.thread, 0.4); if (o.holes) { sHoles(gC, gF, gR, o.holes);   // punched hot: the cut threads melt into a narrow, smooth, slightly raised bead round each hole
      o.holes.forEach((mm) => { const y = mm * SPX, rx = 0.9 * SPX * 19.7 / 16, ry = 1.1 * SPX; [[gC, 'rgba(0,0,0,.3)', 1.4, 0.44], [gC, 'rgba(255,255,255,.07)', 1.46, 0.1], [gF, 'rgba(255,255,255,.3)', 1.42, 0.42], [gF, 'rgba(255,255,255,.3)', 1.42, 0.2], [gR, 'rgba(0,0,0,.5)', 1.42, 0.5]].forEach(([g, c, k, lw]) => { g.strokeStyle = c; g.lineWidth = lw * SPX; g.beginPath(); g.ellipse(256, y, rx * k, ry * k, 0, 0, TAU); g.stroke(); }); }); } }); }
/* recycled bottle webbing for the upcycled dial: a fine herringbone twill of heathered yarn, baked in neutral grey so the strap takes whatever colour the batch came out, with the odd pale fleck of another bottle */
function petMaps(o) { return strapBake(o.H || 1024, false, function* (h, C, R, W, H) { const n = W * H, L = new Float32Array(n), ro = new Float32Array(n), P = W / 60; let pn = 0.5;
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const lug = Math.exp(-y / SPX / 2.4); for (let x = 0; x < W; x++) { const i = y * W + x, xm = x / SPX, e = Math.min(xm, 19.7 - xm), cx = x / P, cy = y / P, ix = cx | 0, iy = cy | 0, sx = Math.sin(Math.PI * (cx - ix)), sy = Math.sin(Math.PI * (cy - iy)), band = (ix / 10) | 0, ph = (((band & 1 ? ix : -ix) + iy) % 4 + 4) % 4, over = ph < 2;
      const top = over ? sx * (0.45 + 0.55 * sy) : sy * (0.45 + 0.55 * sx), tv = over ? sLat[(ix * 131 + 7) & 65535] : sLat[(iy * 197 + 30011) & 65535], cv = sLat[(ix * 71 + iy * 1237) & 65535], fl = sLat[(ix * 53 + iy * 911 + 77) & 65535], n1 = (x & 3) ? pn : (pn = sFbm(x / 110, y / 110, 2)), edge = 1 - sSmooth(e / 1.3), rib = ix % 10 === 0 ? 0.9 : 1;
      L[i] = (0.62 + 0.4 * top) * (over ? 1.04 : 0.88) * rib * (1 + 0.3 * (tv - 0.5) + 0.12 * (cv - 0.5) + 0.12 * (n1 - 0.5)) * (fl > 0.988 ? 1.5 : fl < 0.01 ? 0.7 : 1) * (1 - 0.2 * edge * edge - 0.1 * lug);
      h[i] = 0.05 * top * rib; ro[i] = 0.86 - 0.22 * top - 0.05 * lug; } }
    yield; sCrease(o.creases || [], 71, h, L, ro, W, H);
    for (let i = 0; i < n; i++) { if (!(i & 131071)) yield; const v = clamp(214 * L[i], 0, 255); sPut(C, R, i, v, v, v, clamp(ro[i], 0.3, 1)); }
  }, (gC, gF, gR, W, H) => { sew(gC, gF, gR, H, o.thread, 0.4); if (o.holes) { sHoles(gC, gF, gR, o.holes);
      o.holes.forEach((mm) => { const y = mm * SPX, rx = 0.9 * SPX * 19.7 / 16, ry = 1.1 * SPX; [[gC, 'rgba(0,0,0,.3)', 1.4, 0.44], [gF, 'rgba(255,255,255,.3)', 1.42, 0.42], [gR, 'rgba(0,0,0,.5)', 1.42, 0.5]].forEach(([g, c, k, lw]) => { g.strokeStyle = c; g.lineWidth = lw * SPX; g.beginPath(); g.ellipse(256, y, rx * k, ry * k, 0, 0, TAU); g.stroke(); }); }); } }); }
/* nylon webbing: ribs across, each one a row of warp ends, the next row set half a step over. Navy / grey / navy with a red pinstripe, woven selvedges */
function natoMaps() { return strapBake(512, true, function* (h, C, R, W, H) { const cols = [[22, 35, 63], [126, 131, 138], [176, 40, 46]], ribs = 44, ends = 62, rh = H / ribs, cw = W / ends;
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const ry = y / rh, j = ry | 0, sy = Math.pow(Math.sin(Math.PI * (ry - j)), 0.7), rv = sLat[(j * 613 + 11) & 65535];
      for (let x = 0; x < W; x++) { const cx = x / cw + (j & 1) * 0.5, ix = Math.floor(cx), sx = Math.sin(Math.PI * (cx - ix)), top = sy * (0.6 + 0.4 * sx), en = Math.floor(x / cw * 2), tv = sLat[(en * 389 + 77) & 65535], fz = sLat[(x * 7 + y * 3001) & 65535];
        const u = (en + 0.5) / (ends * 2), xm = x / SPX, sel = 1 - sSmooth(Math.min(xm, 19.7 - xm) / 0.8), c = cols[Math.abs(u - 0.5) < 0.017 ? 2 : Math.abs(u - 0.5) < 0.125 ? 1 : 0];
        const l = (0.58 + 0.52 * top) * (1 + 0.16 * (tv - 0.5) + 0.07 * (rv - 0.5) + 0.12 * (fz - 0.5)) * (1 - 0.22 * sel);
        h[y * W + x] = 0.06 * top * (1 - 0.5 * sel) + 0.035 * sel; sPut(C, R, y * W + x, c[0] * l, c[1] * l, c[2] * l, 0.95 - 0.16 * top - 0.18 * sel); } } }); }
/* the lining: tan nubuck with the seam coming through, darkened where it sits on the wrist, and a maker's stamp pressed in */
function* liningMaps(HH = 1024, holes, cross) { let p2 = 0.5; const m = yield* strapBake(HH, false, function* (h, C, R, W, H) {
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const lug = Math.exp(-y / SPX / 4); for (let x = 0; x < W; x++) { const i = y * W + x, xm = x / SPX, e = Math.min(xm, 19.7 - xm), n0 = sLat[(x * 5 + y * 2053) & 65535] - 0.5, n1 = sNoise(x / 7, y / 7) - 0.5, n2 = (x & 3) ? p2 : (p2 = sFbm(x / 150 + 9, y / 150, 3)), pad = sSmooth((e - 1.5) / 5);
      const l = 0.97 + 0.09 * n0 + 0.1 * n1 - 0.2 * pad * n2 - 0.12 * lug - 0.1 * (1 - sSmooth(e / 1.2));
      h[i] = 0.02 * n0 + 0.015 * n1; sPut(C, R, i, 178 * l, 151 * l, 112 * l, 0.9); } }
  }, (gC, gF, gR, W, H) => { sew(gC, gF, gR, H, '#c9b48c', 0.4, 0.8, cross); if (holes) sHoles(gC, gF, gR, holes, true);
    [[gC, 'rgba(58,38,18,.4)'], [gF, 'rgba(0,0,0,.28)']].forEach(([g, c]) => { g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 ' + Math.round(1.3 * SPX) + 'px Georgia, "Times New Roman", serif'; 'KURMALA'.split('').forEach((ch, i) => g.fillText(ch, 256 + (i - 3) * 1.32 * SPX, 16.6 * SPX));
      g.font = '600 ' + Math.round(1.05 * SPX) + 'px Helvetica, Arial, sans-serif'; g.fillText('20', 256, 18.9 * SPX); g.fillRect(256 - 3.4 * SPX, 18.85 * SPX, 2.2 * SPX, 2); g.fillRect(256 + 1.2 * SPX, 18.85 * SPX, 2.2 * SPX, 2); }); });
  m.roughnessMap.width = m.roughnessMap.height = 1; delete m.roughnessMap; return m; }   // the lining is evenly matte: it needs no roughness map
/* suede: the flesh side of the hide, buffed to a short nap. No pores and no gloss. What reads is the way the nap lies: broad soft strokes where a finger has brushed it one way or the other,
   fibres at the scale of a pixel, and nap pressed flat and dark wherever something bears on it: along the seam, under the lug, round the buckle holes. Baked in greys, so the material's colour dyes it */
function suedeMaps(o) { const HO = (o.holes || []).map((mm) => mm * SPX), XC = [6].concat(o.cross || []).map((mm) => mm * SPX), ca = Math.cos(o.ang), sa = Math.sin(o.ang);
  return strapBake(o.H || 1024, false, function* (h, C, R, W, H) { const n = W * H, L = new Float32Array(n), ro = new Float32Array(n), QW = (W >> 2) + 2, QH = (H >> 2) + 2, B = new Float32Array(QW * QH), Tn = new Float32Array(QW * QH), cS = new Float32Array(W), cI = new Float32Array(W), cE = new Float32Array(W);
    for (let x = 0; x < W; x++) { const xm = x / SPX, ds = Math.min(Math.abs(x - SEAM[0]), Math.abs(x - SEAM[1])) / SPX; cS[x] = Math.exp(-ds * ds / 0.56); cI[x] = x > SEAM[0] && x < SEAM[1] ? 1 : Math.exp(-ds * ds / 0.5); cE[x] = 1 - sSmooth(Math.min(xm, 19.7 - xm) / 1.5); }   /* what depends only on the distance from the seam and the edge */
    /* the lie of the nap and the slow drift of tone, worked out on a quarter-size grid and interpolated */
    for (let qy = 0; qy < QH; qy++) { if (!(qy & 7)) yield; for (let qx = 0; qx < QW; qx++) { const x = qx * 4, y = qy * 4, wx = 46 * (sNoise(x / 120 + 5, y / 120) - 0.5), wy = 46 * (sNoise(x / 120 + 50, y / 120 + 20) - 0.5), u = (x + wx) * ca + (y + wy) * sa, v = (y + wy) * ca - (x + wx) * sa;
      const s1 = sFbm(u / 250 + 3, v / 62 + 7, 2), s2 = sFbm(u / 120 + 30, v / 30 + 11, 2), s3 = sNoise(v / 240 + 9, u / 70 + 2);
      B[qy * QW + qx] = 0.62 * sSmooth((s1 - 0.36) / 0.28) + 0.26 * sSmooth((s2 - 0.38) / 0.28) + 0.12 * sSmooth((s3 - 0.4) / 0.25); Tn[qy * QW + qx] = sFbm(x / 170 + 60, y / 170 + 3, 2); } }
    for (let y = 0; y < H; y++) { if (!(y & 7)) yield; const ym = y / SPX, lug = Math.exp(-ym / 2.6), qy = y >> 2, fy = (y & 3) / 4, r0 = qy * QW, r1 = r0 + QW; let hy = 1e9, xr = 1e9; for (let k = 0; k < HO.length; k++) hy = Math.min(hy, Math.abs(y - HO[k])); for (let k = 0; k < XC.length; k++) xr = Math.min(xr, Math.abs(y - XC[k])); const xh = Math.exp(-xr * xr / (0.75 * SPX * 0.75 * SPX)), sOn = sSmooth((ym - 2.2) / 1.2);
      for (let x = 0; x < W; x++) { const i = y * W + x, qx = x >> 2, fx = (x & 3) / 4;
        const br = lerp(lerp(B[r0 + qx], B[r0 + qx + 1], fx), lerp(B[r1 + qx], B[r1 + qx + 1], fx), fy), tn = lerp(lerp(Tn[r0 + qx], Tn[r0 + qx + 1], fx), lerp(Tn[r1 + qx], Tn[r1 + qx + 1], fx), fy);
        const u = x * ca + y * sa, v = y * ca - x * sa, mic = sLat[(x * 3 + y * 1021) & 65535] - 0.5, lie = br + 0.7 * mic > 0.5, fib = (lie ? sNoise(u / 1.25 + 71, v / 4.4 + 29) : sNoise(u / 4.4 + 13, v / 1.25 + 4)) - 0.5, cl = (lie ? sNoise(u / 3.1 + 5, v / 11 + 40) : sNoise(u / 11 + 21, v / 3.1 + 90)) - 0.5, sk = sNoise(u / 90 + 8, v / 5.5 + 60) - 0.5;   /* the fibres lie one way or the other; where the two meet they are mixed pixel by pixel */
        const edge = cE[x]; let halo = Math.max(cS[x] * sOn, xh * cI[x]);
        if (hy < 4.2 * SPX) { const q = Math.hypot((x - 256) / (0.9 * SPX * 19.7 / 16), hy / (1.1 * SPX)); halo = Math.max(halo, 0.85 * Math.exp(-(q - 1) * (q - 1) / 0.5)); }
        L[i] = (1 + o.brush * (br - 0.5) + o.mottle * (tn - 0.5) + o.fib * fib + o.fib * 0.65 * cl + o.brush * 0.3 * sk + o.fib * 0.55 * mic * (1 + 1.2 * edge)) * (1 - o.press * halo) * (1 - o.edge * edge * edge) * (1 - o.lug * lug);
        h[i] = o.nh * (fib + 0.7 * cl + 0.4 * mic) * (1 - 0.6 * halo) - 0.045 * halo - 0.02 * lug + 0.006 * (br - 0.5); ro[i] = 0.98 - 0.07 * halo - 0.05 * lug + 0.04 * mic; } }
    yield; sCrease(o.creases, 71, h, L, ro, W, H);
    for (let i = 0; i < n; i++) { if (!(i & 131071)) yield; const g = o.base * L[i]; sPut(C, R, i, g, g, g, clamp(ro[i], 0.6, 1)); }
  }, (gC, gF, gR, W, H) => { sew(gC, gF, gR, H, o.thread, 0.4, o.shade, o.cross, 0.4); if (o.holes) sHoles(gC, gF, gR, o.holes); }); }
/* cowhide keeps its hair follicles: fine round pores, never evenly spread but gathered in loose groups and short curving rows. Each is a shallow pit, a touch darker, with the faintest raised lip */
function sPores(gC, gF, gR, H, sd, den, str) { const r = prng(sd), nC = Math.round(H / SPX * den);
  for (let c = 0; c < nC; c++) { const cx = 512 * (0.16 + 0.68 * r()), cy = H * (0.05 + 0.92 * r()), row = r() < 0.42, m = row ? 3 + (r() * 5 | 0) : 4 + (r() * 9 | 0), a = (r() - 0.5) * 2.4, sp = (0.4 + 0.22 * r()) * SPX, bend = (r() - 0.5) * 0.3, rad = (0.7 + 0.9 * r()) * SPX, s = str * (0.45 + 0.55 * r());
    for (let k = 0; k < m; k++) { let x, y; if (row) { const t = k - (m - 1) / 2, an = a + bend * t; x = cx + Math.cos(an) * sp * t + (r() - 0.5) * 0.12 * SPX; y = cy + Math.sin(an) * sp * t + (r() - 0.5) * 0.12 * SPX; } else { const an = r() * TAU, d = rad * Math.sqrt(r()); x = cx + Math.cos(an) * d; y = cy + Math.sin(an) * d * 0.8; }
      const pr = (0.07 + 0.055 * r()) * SPX, k2 = s * (0.6 + 0.4 * r()); if (x < 0.14 * 512 || x > 0.86 * 512) continue;
      [[gF, 'rgba(255,255,255,' + 0.07 * k2 + ')', pr * 2.1], [gC, 'rgba(255,214,170,' + 0.07 * k2 + ')', pr * 2.0], [gF, 'rgba(0,0,0,' + 0.22 * k2 + ')', pr * 1.25], [gF, 'rgba(0,0,0,' + 0.25 * k2 + ')', pr * 0.7], [gC, 'rgba(34,15,6,' + 0.2 * k2 + ')', pr * 1.2], [gC, 'rgba(24,10,4,' + 0.26 * k2 + ')', pr * 0.65], [gR, 'rgba(255,255,255,' + 0.22 * k2 + ')', pr * 1.2]].forEach(([g, col, q]) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); }); } } }
/* growth lines: the fine fat wrinkles a hide carries from the animal's neck and belly. Two or three hair-thin strands running across together, slightly aslant, breaking up and coming back. Each is [mm from the lug, depth mm, how much it shows in colour] */
function sGrowth(list, sd, h, L, ro, W, H) { const r = prng(sd); list.forEach((c) => { const ns = 2 + (r() * 2 | 0), tilt = (r() - 0.5) * 0.22; for (let s = 0; s < ns; s++) { const off = (s - (ns - 1) / 2) * (0.55 + 0.5 * r()) * SPX, ph = r() * 40, wd = (0.07 + 0.05 * r()) * SPX, k = 0.6 + 0.4 * r(), x0 = W * (0.02 + 0.2 * r() * s), x1 = W * (0.98 - 0.2 * r() * s);
    for (let x = x0 | 0; x < x1; x++) { const t = clamp((x - x0) / (x1 - x0), 0, 1), a = k * Math.pow(Math.sin(Math.PI * t), 0.4) * sSmooth(sNoise(x / 38 + ph, ph) * 2.4 - 0.5), yc = c[0] * SPX + off + tilt * (x - 256) + 9 * (sNoise(x / 70 + ph, 3) - 0.5) + 2.2 * (sNoise(x / 13, ph + 5) - 0.5), r0 = Math.ceil(wd * 3); if (a < 0.02) continue;
      for (let y = Math.max(0, (yc - r0) | 0); y <= Math.min(H - 1, yc + r0); y++) { const q = (y - yc) / wd, v = Math.exp(-q * q), sh = Math.exp(-(Math.abs(q) - 1.8) * (Math.abs(q) - 1.8) * 1.4), i = y * W + x; h[i] += c[1] * a * (0.35 * sh - v); L[i] += c[2] * a * (0.5 * sh - v); ro[i] += 0.05 * a * v; } } } }); }
const STRAPS = {
  consulting: { name: 'Navy suede', base: 0x16213d, back: 0xffffff, rest: rad(-55), rests: [rad(-62), rad(-50)], droop: 0.3, k: 110, c: 15, th: [3.4, 2.2], w: [19.7, 16], len: true, nap: true, sheen: 1, sheenR: 0.55, edgeRo: 0.82,
    maps: (i) => suedeMaps({ H: Math.ceil(CALF.L[i] * SPX), holes: i ? CALF.holes : null, cross: i ? null : [CALF.L[0] - 4.6], ang: 0.5, base: 204, brush: 0.15, mottle: 0.1, fib: 0.27, nh: 0.016, press: 0.2, edge: 0.2, lug: 0.16, thread: '#e4e4e4', shade: 0.9, creases: [[3.4, 0.03, 0.55, 0.05], [8.7, 0.015, 0.6, 0.03]].concat(i ? [[58.2, 0.03, 0.9, 0.07], [64.6, 0.025, 0.8, 0.05]] : []) }) },
  engineering: { name: 'Steel bracelet', links: true, dz: 1.3, rest: rad(0), droop: 1.0, k: 182, c: 4.9 },
  quant: { name: 'Grey sailcloth', base: 0x54585e, back: 0x4b4c50, rest: rad(-45), rests: [rad(-58), rad(-46)], len: true, droop: 0.4, k: 110, c: 14, th: [3.8, 2.4], w: [19.7, 17], sheen: 0.35, sheenC: 0xaab0b8,
    maps: (i) => sailMaps({ H: Math.ceil(CALF.L[i] * SPX), holes: i ? CALF.holes : null, base: [102, 106, 112], thread: '#b4b7bc', creases: [[3.4, 0.03, 0.4, 0.05], [8.8, 0.02, 0.45, 0.04]] }) },
  upcycle: { name: 'Recycled bottle webbing', base: 0x1f5482, back: 0x2c3036, rest: rad(-48), rests: [rad(-60), rad(-48)], len: true, droop: 0.45, k: 105, c: 14, th: [3.0, 2.0], w: [19.7, 16], sheen: 0.4, sheenC: 0xd0dae6,
    maps: (i) => petMaps({ H: Math.ceil(CALF.L[i] * SPX), holes: i ? CALF.holes : null, thread: '#dfe4e8', creases: [[3.4, 0.03, 0.4, 0.05]] }) },
  banking: { name: 'Brown cowhide', base: 0x5f3319, back: 0xffffff, rest: rad(-75), rests: [rad(-70), rad(-56)], len: true, droop: 0.42, k: 100, c: 16, th: [3.4, 2.0], w: [19.7, 16],
    maps: (i) => leatherMaps({ H: Math.ceil(CALF.L[i] * SPX), holes: i ? CALF.holes : null, cross: i ? null : [CALF.L[0] - 4.6], sd: 23, cell: 9, gw: 0.3, gh: 0.02, gcol: 0.04, pore: 0.16, foll: [0.7, 1], crown: 0.3, growth: i ? [[17, 0.022, 0.09], [34.5, 0.018, 0.08], [88, 0.018, 0.07]] : [[19.5, 0.022, 0.09], [47, 0.018, 0.08]], base: [112, 62, 33], hi: [158, 99, 56], wear: 0.9, mottle: 0.2, edge: 0.34, lug: 0.2, ro: 0.62, shine: 0.2, thread: '#d2c19c', shade: 1, scratches: 9, tone: '214,160,110', creases: [[3.2, 0.07, 0.34, 0.1], [4.6, 0.05, 0.3, 0.08], [7.9, 0.035, 0.3, 0.06], [9.6, 0.045, 0.4, 0.07], [12.4, 0.03, 0.4, 0.05], [24, 0.03, 0.45, 0.05], [27.5, 0.025, 0.4, 0.04]] }) },
  writing: { name: 'Striped nylon', base: 0x16233f, rest: rad(-10), droop: 0.85, k: 290, c: 34, under: true, sn: [26, 44], dz: 0.85, dy: 0.95, th: [1.3, 1.3], w: [19.7, 19.7], sheen: 0.3, sheenC: 0x9fb0d0, maps: natoMaps }
};

export function* bakeStrap(st, includeLining) {
  const fronts = [], backs = [];
  for (let i = 0; i < (st.len ? 2 : 1); i++) {
    fronts.push(yield* st.maps(i));
    yield;
  }
  if (st.len && includeLining) {
    for (let i = 0; i < 2; i++) {
      backs.push(yield* liningMaps(Math.ceil(CALF.L[i] * SPX), i ? CALF.holes : null, i ? null : [CALF.L[0] - 4.6]));
      yield;
    }
  }
  return { fronts, backs };
}
