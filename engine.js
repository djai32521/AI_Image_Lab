/* AI 이미지 랩 — 이미지 엔진 (전부 브라우저 안에서 계산, 외부 라이브러리 없음)
 * 색공간(Lab) · 배경 제거 · 스마트 박스 · 요술봉 · 지우고 메우기(PatchMatch 인페인팅) · 부분 효과 */
const ENG = (() => {
  const LUT = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; LUT[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  function rgb2lab(r, g, b) {
    const R = LUT[r], G = LUT[g], B = LUT[b];
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  function lab2rgb(L, a, b) {
    const y = (L + 16) / 116, x = a / 500 + y, z = y - b / 200, g = (t) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
    const X = g(x) * 0.95047, Y = g(y), Z = g(z) * 1.08883;
    const c = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
    return [c(3.2406 * X - 1.5372 * Y - 0.4986 * Z), c(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), c(0.0557 * X - 0.204 * Y + 1.057 * Z)];
  }
  const hex2rgb = (h) => { const n = parseInt(h.replace("#", ""), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgb2hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  function toLab(d) {
    const n = d.length / 4, out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const c = rgb2lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2]; }
    return out;
  }
  /* ---- k-means(Lab). pts: 인덱스 배열 ---- */
  function kmeans(lab, pts, k, iters = 12, seed = 7) {
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    if (!pts.length) return [];
    const cs = []; const p0 = pts[Math.floor(rnd() * pts.length)];
    cs.push([lab[p0 * 3], lab[p0 * 3 + 1], lab[p0 * 3 + 2]]);
    const D = new Float32Array(pts.length).fill(1e9);
    while (cs.length < k) {
      const c = cs[cs.length - 1]; let sum = 0;
      for (let i = 0; i < pts.length; i++) { const q = pts[i] * 3, a = lab[q] - c[0], b = lab[q + 1] - c[1], e = lab[q + 2] - c[2], d = a * a + b * b + e * e; if (d < D[i]) D[i] = d; sum += D[i]; }
      if (sum < 1) break;
      let t = rnd() * sum, j = 0; while (j < pts.length - 1 && (t -= D[j]) > 0) j++;
      cs.push([lab[pts[j] * 3], lab[pts[j] * 3 + 1], lab[pts[j] * 3 + 2]]);
    }
    for (let it = 0; it < iters; it++) {
      const acc = cs.map(() => [0, 0, 0, 0]);
      for (const p of pts) {
        const q = p * 3; let bi = 0, bd = 1e9;
        for (let j = 0; j < cs.length; j++) { const a = lab[q] - cs[j][0], b = lab[q + 1] - cs[j][1], e = lab[q + 2] - cs[j][2], d = a * a + b * b + e * e; if (d < bd) { bd = d; bi = j; } }
        const A = acc[bi]; A[0] += lab[q]; A[1] += lab[q + 1]; A[2] += lab[q + 2]; A[3]++;
      }
      acc.forEach((A, j) => { if (A[3]) cs[j] = [A[0] / A[3], A[1] / A[3], A[2] / A[3]]; });
    }
    return cs;
  }
  /* ---- 마스크 형태 연산 ---- */
  function boxBlur(src, w, h, r) {
    if (r < 1) return Float32Array.from(src);
    const a = Float32Array.from(src), b = new Float32Array(src.length);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
    }
    return a;
  }
  function grow(mask, w, h, r) { // r>0 확장, r<0 축소 (사각 커널 2회 = 근사)
    if (!r) return mask.slice();
    const inv = r < 0, R = Math.abs(r), out = new Uint8Array(mask.length), t = new Uint8Array(mask.length);
    const g = inv ? (v) => 255 - v : (v) => v;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, x - R); k <= Math.min(w - 1, x + R) && m < 255; k++) { const v = g(mask[y * w + k]); if (v > m) m = v; } t[y * w + x] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, y - R); k <= Math.min(h - 1, y + R) && m < 255; k++) { const v = t[k * w + x]; if (v > m) m = v; } out[y * w + x] = g(m); }
    return out;
  }
  function components(bin, w, h) { // bin: 0/1 → { label, sizes }
    const label = new Int32Array(w * h), sizes = [0], st = new Int32Array(w * h);
    for (let i = 0; i < bin.length; i++) if (bin[i] && !label[i]) {
      const id = sizes.length; let sp = 0, n = 0; st[sp++] = i; label[i] = id;
      while (sp) { const p = st[--sp], x = p % w; n++; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < bin.length && bin[q] && !label[q]) { label[q] = id; st[sp++] = q; } }
      sizes.push(n);
    }
    return { label, sizes };
  }
  /* ---- 배경 추정: 영역 가장자리의 색을 군집화하고, 가장자리에서 안쪽으로 번져 나감 ---- */
  function floodBg(d, w, h, box, tol, holes) {
    const { x0, y0, x1, y1 } = box, bw = x1 - x0, bh = y1 - y0, n = bw * bh;
    const sub = new Uint8ClampedArray(n * 4);
    for (let y = 0; y < bh; y++) sub.set(d.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x1) * 4), y * bw * 4);
    const lab = toLab(sub), border = [];
    for (let x = 0; x < bw; x++) border.push(x, (bh - 1) * bw + x, bw + x);
    for (let y = 0; y < bh; y++) border.push(y * bw, y * bw + bw - 1, y * bw + 1);
    const opaque = border.filter((p) => sub[p * 4 + 3] > 128 && p < n);
    const all = kmeans(lab, opaque, 6), share = all.map(() => 0);
    for (const p of opaque) { let b = 0, bd = 1e9; all.forEach((c, j) => { const e = (lab[p * 3] - c[0]) ** 2 + (lab[p * 3 + 1] - c[1]) ** 2 + (lab[p * 3 + 2] - c[2]) ** 2; if (e < bd) { bd = e; b = j; } }); share[b]++; }
    const cs = all.filter((c, j) => share[j] > opaque.length * 0.05), bg = new Uint8Array(n), st = new Int32Array(n * 2); let sp = 0;
    const near = (p) => { let m = 1e9; for (const c of cs) { const a = (lab[p * 3] - c[0]) * 0.8, b = lab[p * 3 + 1] - c[1], e = lab[p * 3 + 2] - c[2]; const v = a * a + b * b + e * e; if (v < m) m = v; } return Math.sqrt(m); };
    for (const p of border) if (p < n && !bg[p] && (sub[p * 4 + 3] < 128 || near(p) < tol)) { bg[p] = 1; st[sp++] = p; }
    const step = Math.max(1.2, tol * 0.16), far = tol * 2.4;
    while (sp) {
      const p = st[--sp], x = p % bw;
      for (const q of [x > 0 ? p - 1 : -1, x < bw - 1 ? p + 1 : -1, p - bw, p + bw]) {
        if (q < 0 || q >= n || bg[q]) continue;
        const dn = sub[q * 4 + 3] < 128 ? 0 : near(q); let ok = dn < tol;
        if (!ok && dn < far) { const a = lab[p * 3] - lab[q * 3], b = lab[p * 3 + 1] - lab[q * 3 + 1], e = lab[p * 3 + 2] - lab[q * 3 + 2]; ok = Math.sqrt(a * a + b * b + e * e) < step; }
        if (ok) { bg[q] = 1; st[sp++] = q; }
      }
    }
    if (holes) { // 손잡이 구멍처럼 갇힌 배경
      const t = new Uint8Array(n); for (let p = 0; p < n; p++) if (!bg[p] && near(p) < tol * 0.62) t[p] = 1;
      const { label, sizes } = components(t, bw, bh), min = n * 0.0012;
      for (let p = 0; p < n; p++) if (label[p] && sizes[label[p]] > min) bg[p] = 1;
    }
    return { bg, bw, bh };
  }
  // 배경 제거 → 전경 마스크(0~255)
  function subjectMask(d, w, h, { tol = 18, holes = true, keepAll = false } = {}) {
    const { bg } = floodBg(d, w, h, { x0: 0, y0: 0, x1: w, y1: h }, tol, holes);
    const fg = bg.map((v) => 1 - v), { label, sizes } = components(fg, w, h), max = Math.max(0, ...sizes);
    const m = new Uint8Array(w * h); for (let p = 0; p < m.length; p++) if (label[p] && sizes[label[p]] >= (keepAll ? 40 : max * 0.02)) m[p] = 255;
    return m;
  }
  // 드래그한 상자 안에서 물체만 고르기
  function smartBox(d, w, h, box, tol = 12) {
    const b = { x0: Math.max(0, Math.round(box.x0)), y0: Math.max(0, Math.round(box.y0)), x1: Math.min(w, Math.round(box.x1)), y1: Math.min(h, Math.round(box.y1)) };
    const out = new Uint8Array(w * h); if (b.x1 - b.x0 < 6 || b.y1 - b.y0 < 6) return out;
    const { bg, bw, bh } = floodBg(d, w, h, b, tol, false), fg = bg.map((v) => 1 - v), { label, sizes } = components(fg, bw, bh);
    const max = Math.max(0, ...sizes); let cnt = 0;
    // 줄무늬처럼 배경색과 비슷한 띠로 끊긴 물체: 서로 다른 큰 조각 사이의 짧은 틈을 잇는다
    const big = (p) => label[p] && sizes[label[p]] >= max * 0.18, fill = [];
    const scan = (len, at, lim) => { let last = -1; for (let k = 0; k < len; k++) { const p = at(k); if (!big(p)) continue; if (last >= 0 && k - last > 1 && k - last < lim && label[at(last)] !== label[p]) for (let j = last + 1; j < k; j++) fill.push(at(j)); last = k; } };
    for (let x = 0; x < bw; x++) scan(bh, (k) => k * bw + x, bh * 0.3); for (let y = 0; y < bh; y++) scan(bw, (k) => y * bw + k, bw * 0.3);
    for (const p of fill) { out[(Math.floor(p / bw) + b.y0) * w + (p % bw) + b.x0] = 255; cnt++; }
    for (let p = 0; p < fg.length; p++) if (label[p] && sizes[label[p]] >= max * 0.18) { out[(Math.floor(p / bw) + b.y0) * w + (p % bw) + b.x0] = 255; cnt++; }
    if (cnt < bw * bh * 0.02) for (let y = b.y0; y < b.y1; y++) out.fill(255, y * w + b.x0, y * w + b.x1); // 못 찾으면 상자 전체
    return out;
  }
  function wand(d, w, h, x, y, tol, contiguous) {
    const lab = toLab(d), s = (y * w + x), c = [lab[s * 3], lab[s * 3 + 1], lab[s * 3 + 2]], out = new Uint8Array(w * h);
    const ok = (p) => { const a = lab[p * 3] - c[0], b = lab[p * 3 + 1] - c[1], e = lab[p * 3 + 2] - c[2]; return a * a + b * b + e * e < tol * tol && d[p * 4 + 3] > 20; };
    if (!contiguous) { for (let p = 0; p < out.length; p++) if (ok(p)) out[p] = 255; return out; }
    const st = [s]; out[s] = 255;
    while (st.length) { const p = st.pop(), px = p % w; for (const q of [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < out.length && !out[q] && ok(q)) { out[q] = 255; st.push(q); } }
    return out;
  }
  /* ---- 오려내기: 경계를 부드럽게 + 가장자리에 묻은 배경색 제거 ---- */
  function cutout(d, w, h, fgMask, { feather = 1, shrink = 1 } = {}) {
    const core = grow(fgMask, w, h, -shrink), soft = boxBlur(core, w, h, feather), inner = grow(core, w, h, -2), out = new Uint8ClampedArray(d);
    for (let p = 0; p < w * h; p++) {
      const a = soft[p]; out[p * 4 + 3] = Math.round(d[p * 4 + 3] * a / 255);
      if (a > 0 && !inner[p]) { // 안쪽의 깨끗한 색을 가져와 테두리 번짐 제거
        const x = p % w, y = (p / w) | 0; let r = 0, g = 0, b = 0, n = 0;
        for (let R = 2; R <= 5 && !n; R++) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (inner[q]) { r += d[q * 4]; g += d[q * 4 + 1]; b += d[q * 4 + 2]; n++; } }
        if (n) { out[p * 4] = r / n; out[p * 4 + 1] = g / n; out[p * 4 + 2] = b / n; }
      }
    }
    return out;
  }
  /* ---- 부분 효과 ---- */
  function applyMasked(d, w, h, mask, feather, fn) {
    const m = boxBlur(mask, w, h, feather), out = new Uint8ClampedArray(d);
    for (let p = 0; p < w * h; p++) { const a = m[p] / 255; if (a <= 0.003) continue; const c = fn(p); for (let k = 0; k < 3; k++) out[p * 4 + k] = d[p * 4 + k] * (1 - a) + c[k] * a; }
    return out;
  }
  function blurImg(d, w, h, r) {
    const ch = [0, 1, 2].map((k) => { const s = new Float32Array(w * h); for (let p = 0; p < s.length; p++) s[p] = d[p * 4 + k]; return boxBlur(s, w, h, r); });
    return (p) => [ch[0][p], ch[1][p], ch[2][p]];
  }
  function mosaicImg(d, w, h, s) {
    const cache = new Map();
    return (p) => {
      const bx = ((p % w) / s) | 0, by = (((p / w) | 0) / s) | 0, key = by * 10000 + bx; if (cache.has(key)) return cache.get(key);
      let r = 0, g = 0, b = 0, n = 0; for (let y = by * s; y < Math.min(h, by * s + s); y += 2) for (let x = bx * s; x < Math.min(w, bx * s + s); x += 2) { const q = (y * w + x) * 4; r += d[q]; g += d[q + 1]; b += d[q + 2]; n++; }
      const c = [r / n, g / n, b / n]; cache.set(key, c); return c;
    };
  }
  function recolorImg(d, w, h, mask, hex, k) { // 가장 많은 색(색상환 기준)만 교체하고 명암·흰 부분·다른 색은 남김
    const T = rgb2lab(...hex2rgb(hex)), hist = new Float32Array(36), hue = (c) => ((Math.atan2(c[2], c[1]) / Math.PI * 18) + 36) % 36, px = [];
    for (let p = 0; p < w * h; p += 3) if (mask[p] > 127) { const c = rgb2lab(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]), ch = Math.hypot(c[1], c[2]); if (ch > 14) { hist[hue(c) | 0] += ch; px.push(c); } }
    let H = 0, hb = -1; for (let i = 0; i < 36; i++) { const v = hist[(i + 35) % 36] + hist[i] * 1.5 + hist[(i + 1) % 36]; if (v > hb) { hb = v; H = i + 0.5; } }
    const off = (c) => { const a = Math.abs(hue(c) - H) % 36; return Math.min(a, 36 - a) * 10; }; let L = 0, C = 0, n = 0; for (const c of px) if (off(c) < 30) { L += c[0]; C += Math.hypot(c[1], c[2]); n++; }
    const mL = n ? L / n : 60, mC = n ? C / n : 1, flat = n === 0;
    return (p) => {
      const o = [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]], c = rgb2lab(...o), ch = Math.hypot(c[1], c[2]);
      const wgt = (flat ? 1 : Math.min(1, Math.max(0, (ch - 6) / 16)) * Math.min(1, Math.max(0, (52 - off(c)) / 16))) * k, sc = flat ? 1 : Math.min(1.35, ch / mC);
      const r = lab2rgb(Math.max(2, Math.min(99, c[0] + (T[0] - mL) * 0.75)), T[1] * sc, T[2] * sc);
      return [0, 1, 2].map((i) => o[i] * (1 - wgt) + r[i] * wgt);
    };
  }
  function toneImg(d, amount) { // amount -1..1
    return (p) => { const c = rgb2lab(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); return lab2rgb(Math.max(0, Math.min(100, c[0] + amount * (amount > 0 ? (100 - c[0]) * 0.75 : c[0] * 0.75))), c[1] * (1 + amount * 0.15), c[2] * (1 + amount * 0.15)); };
  }
  const grayImg = (d) => (p) => { const v = d[p * 4] * 0.3 + d[p * 4 + 1] * 0.59 + d[p * 4 + 2] * 0.11; return [v, v, v]; };

  /* ---- 지우고 메우기: 다중 해상도 PatchMatch 인페인팅 ---- */
  function shrinkBy2(I) {
    const w = Math.max(1, I.w >> 1), h = Math.max(1, I.h >> 1), c = new Float32Array(w * h * 3), hole = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0, a = 0, b = 0, e = 0, hs = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = Math.min(I.h - 1, y * 2 + j) * I.w + Math.min(I.w - 1, x * 2 + i); if (I.hole[q]) hs++; else { a += I.c[q * 3]; b += I.c[q * 3 + 1]; e += I.c[q * 3 + 2]; n++; } }
      const p = y * w + x; hole[p] = hs ? 1 : 0; if (n) { c[p * 3] = a / n; c[p * 3 + 1] = b / n; c[p * 3 + 2] = e / n; }
    }
    return { w, h, c, hole };
  }
  function diffuse(I) { // 구멍을 주변색으로 부드럽게 채움(초깃값)
    const { w, h, c, hole } = I, idx = []; const known = new Uint8Array(w * h); for (let p = 0; p < hole.length; p++) hole[p] ? idx.push(p) : (known[p] = 1);
    let todo = idx.slice();
    while (todo.length) { const next = [], add = []; for (const p of todo) { const x = p % w; let n = 0, s = [0, 0, 0]; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < known.length && known[q]) { for (let k = 0; k < 3; k++) s[k] += c[q * 3 + k]; n++; } if (n) { for (let k = 0; k < 3; k++) c[p * 3 + k] = s[k] / n; add.push(p); } else next.push(p); } if (!add.length) break; add.forEach((p) => { known[p] = 1; }); todo = next; }
    for (let it = 0; it < 80; it++) for (const p of idx) { const x = p % w; let n = 0, s = [0, 0, 0]; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < hole.length) { for (let k = 0; k < 3; k++) s[k] += c[q * 3 + k]; n++; } for (let k = 0; k < 3; k++) c[p * 3 + k] = s[k] / n; }
  }
  async function inpaint(d, w, h, mask, onProgress) {
    const holeFull = grow(mask.map((v) => (v > 40 ? 255 : 0)), w, h, 3);
    let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let p = 0; p < holeFull.length; p++) if (holeFull[p]) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return new Uint8ClampedArray(d);
    const mg = Math.max(70, Math.round(Math.max(x1 - x0, y1 - y0) * 0.9)); x0 = Math.max(0, x0 - mg); y0 = Math.max(0, y0 - mg); x1 = Math.min(w, x1 + mg); y1 = Math.min(h, y1 + mg);
    const cw = x1 - x0, ch = y1 - y0; let L0 = { w: cw, h: ch, c: new Float32Array(cw * ch * 3), hole: new Uint8Array(cw * ch) };
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const q = (y + y0) * w + x + x0, p = y * cw + x; L0.hole[p] = holeFull[q] || d[q * 4 + 3] < 128 ? 1 : 0; for (let k = 0; k < 3; k++) L0.c[p * 3 + k] = d[q * 4 + k]; }
    const pyr = [L0]; while (Math.min(pyr[pyr.length - 1].w, pyr[pyr.length - 1].h) > 36 && pyr.length < 6) pyr.push(shrinkBy2(pyr[pyr.length - 1]));
    const R = 2; let s = 12345; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647); let prev = null;
    for (let lv = pyr.length - 1; lv >= 0; lv--) {
      const I = pyr[lv], { w: W, h: H, c, hole } = I, N = W * H;
      if (!prev) diffuse(I);
      const good = new Uint8Array(N), src = []; // 온전한(구멍 없는) 패치의 중심
      for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { let ok = 1; for (let j = -R; j <= R && ok; j++) for (let i = -R; i <= R; i++) if (hole[(y + j) * W + x + i]) { ok = 0; break; } if (ok) { good[y * W + x] = 1; src.push(y * W + x); } }
      if (!src.length) { diffuse(I); prev = null; continue; }
      const tgt = []; for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) if (!good[y * W + x]) tgt.push(y * W + x);
      const nn = new Int32Array(N).fill(-1), cost = new Float32Array(N).fill(1e12);
      for (const p of tgt) { let q = -1; if (prev) { const x = p % W, y = (p / W) | 0, a = prev.nn[Math.min(prev.h - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1)]; if (a >= 0) { const X = Math.min(W - 1, (a % prev.w) * 2 + (x & 1)), Y = Math.min(H - 1, ((a / prev.w) | 0) * 2 + (y & 1)); q = Y * W + X; } } nn[p] = q >= 0 && good[q] ? q : src[(rnd() * src.length) | 0]; }
      const dist = (p, q, best) => { let e = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = (p + j * W + i) * 3, b = (q + j * W + i) * 3, u = c[a] - c[b], v = c[a + 1] - c[b + 1], t = c[a + 2] - c[b + 2]; e += u * u + v * v + t * t; if (e > best) return e; } return e; };
      const vote = () => {
        const mean = tgt.reduce((a, p) => a + cost[p], 0) / tgt.length + 30, acc = new Float32Array(N * 4);
        for (const p of tgt) { const q = nn[p], g = Math.exp(-cost[p] / (2 * mean)) + 1e-4; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = p + j * W + i; if (!hole[a]) continue; const b = (q + j * W + i) * 3; acc[a * 4] += c[b] * g; acc[a * 4 + 1] += c[b + 1] * g; acc[a * 4 + 2] += c[b + 2] * g; acc[a * 4 + 3] += g; } }
        for (let p = 0; p < N; p++) if (acc[p * 4 + 3] > 0) for (let k = 0; k < 3; k++) c[p * 3 + k] = acc[p * 4 + k] / acc[p * 4 + 3];
      };
      if (prev) { for (const p of tgt) cost[p] = 100; vote(); }
      const EM = lv === 0 ? 2 : lv === 1 ? 3 : 6;
      for (let em = 0; em < EM; em++) {
        for (const p of tgt) cost[p] = dist(p, nn[p], 1e12);
        for (let it = 0; it < 2; it++) {
          const fwd = (it + em) % 2 === 0, st = fwd ? 1 : -1;
          for (let k = fwd ? 0 : tgt.length - 1; k >= 0 && k < tgt.length; k += st) {
            const p = tgt[k];
            for (const o of [st, st * W]) { const u = p - o; if (u < 0 || u >= N || nn[u] < 0) continue; const q = nn[u] + o; if (q >= 0 && q < N && good[q]) { const e = dist(p, q, cost[p]); if (e < cost[p]) { cost[p] = e; nn[p] = q; } } }
            for (let r = Math.max(W, H) >> 1; r >= 1; r >>= 1) { const X = ((nn[p] % W) + (rnd() * 2 - 1) * r) | 0, Y = (((nn[p] / W) | 0) + (rnd() * 2 - 1) * r) | 0; if (X < R || Y < R || X >= W - R || Y >= H - R) continue; const q = Y * W + X; if (!good[q]) continue; const e = dist(p, q, cost[p]); if (e < cost[p]) { cost[p] = e; nn[p] = q; } }
          }
        }
        vote();
      }
      prev = { nn, w: W, h: H };
      onProgress?.(1 - lv / pyr.length); await new Promise((r) => setTimeout(r));
    }
    const out = new Uint8ClampedArray(d), m = boxBlur(holeFull, w, h, 1);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const q = (y + y0) * w + x + x0, p = y * cw + x; if (!holeFull[q]) continue; const a = Math.min(1, m[q] / 255 * 1.2); for (let k = 0; k < 3; k++) out[q * 4 + k] = d[q * 4 + k] * (1 - a) + L0.c[p * 3 + k] * a; }
    return out;
  }
  return { rgb2lab, lab2rgb, hex2rgb, rgb2hex, toLab, kmeans, boxBlur, grow, components, subjectMask, smartBox, wand, cutout, applyMasked, blurImg, mosaicImg, recolorImg, toneImg, grayImg, inpaint };
})();
