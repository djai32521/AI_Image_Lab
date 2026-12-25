/* 레이어 SVG — 색 군집화(Lab k-means) → 잡티 정리 → 윤곽선 추적 → 곡선화 → 색별 <g> 레이어 */
const TRACE = (() => {
  function quantize(img, w, h, k, detail) {
    const lab = ENG.toLab(img), pts = [], step = Math.max(1, Math.floor((w * h) / 30000)) | 1;
    for (let p = 0; p < w * h; p += step) if (img[p * 4 + 3] > 128) pts.push(p);
    // 시작점을 바꿔 여러 번 군집화하고 오차가 가장 작은 결과를 사용
    const few = pts.filter((_, i) => i % 4 === 0); let cs = [], best = Infinity;
    for (let s = 1; s <= 8; s++) { const c = ENG.kmeans(lab, few, k, 8, s * 7919); let e = 0; for (const p of few) { let m = 1e9; for (const q of c) { const a = lab[p * 3] - q[0], b = lab[p * 3 + 1] - q[1], f = lab[p * 3 + 2] - q[2], v = a * a + b * b + f * f; if (v < m) m = v; } e += m; } if (e < best) { best = e; cs = c; } }
    const lbl = new Int16Array(w * h).fill(-1);
    for (let p = 0; p < w * h; p++) { if (img[p * 4 + 3] <= 128) continue; let b = 0, bd = 1e9; for (let j = 0; j < cs.length; j++) { const u = lab[p * 3] - cs[j][0], v = lab[p * 3 + 1] - cs[j][1], t = lab[p * 3 + 2] - cs[j][2], e = u * u + v * v + t * t; if (e < bd) { bd = e; b = j; } } lbl[p] = b; }
    let L = lbl; // 최빈값 필터: 안티앨리어싱 경계에 생기는 실 같은 색 띠 제거
    const R = detail === "high" ? 1 : 2, passes = detail === "low" ? 4 : detail === "high" ? 2 : 3, cnt = new Int32Array(cs.length);
    for (let it = 0; it < passes; it++) {
      const o = L.slice();
      for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const p = y * w + x; if (L[p] < 0 || (L[p] === L[p - 1] && L[p] === L[p + 1] && L[p] === L[p - w] && L[p] === L[p + w])) continue; cnt.fill(0); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const v = L[p + j * w + i]; if (v >= 0) cnt[v]++; } let b = L[p]; for (let c = 0; c < cnt.length; c++) if (cnt[c] > cnt[b]) b = c; o[p] = b; }
      L = o;
    }
    const min = w * h * (detail === "high" ? 0.00006 : detail === "low" ? 0.0008 : 0.0002); // 작은 조각은 이웃 색으로
    for (let c = 0; c < cs.length; c++) {
      const bin = new Uint8Array(w * h); for (let p = 0; p < bin.length; p++) bin[p] = L[p] === c ? 1 : 0;
      const { label, sizes } = ENG.components(bin, w, h), to = new Map();
      for (let p = 0; p < bin.length; p++) if (label[p] && sizes[label[p]] < min) { const m = to.get(label[p]) || {}; for (const q of [p - 1, p + 1, p - w, p + w]) if (q >= 0 && q < L.length && L[q] !== c && L[q] >= 0) m[L[q]] = (m[L[q]] || 0) + 1; to.set(label[p], m); }
      for (let p = 0; p < bin.length; p++) if (label[p] && to.has(label[p])) { const m = to.get(label[p]); let b = c, bv = 0; for (const key in m) if (m[key] > bv) { bv = m[key]; b = +key; } L[p] = b; }
    }
    const info = cs.map((c, i) => ({ i, rgb: ENG.lab2rgb(...c), n: 0 })); for (const v of L) if (v >= 0) info[v].n++;
    // 실제 화소 평균색으로 보정
    const acc = cs.map(() => [0, 0, 0, 0]); for (let p = 0; p < L.length; p += 2) if (L[p] >= 0) { const a = acc[L[p]]; a[0] += img[p * 4]; a[1] += img[p * 4 + 1]; a[2] += img[p * 4 + 2]; a[3]++; }
    info.forEach((v) => { const a = acc[v.i]; if (a[3]) v.rgb = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    return { L, info: info.filter((v) => v.n > 0).sort((a, b) => b.n - a.n) };
  }
  // 화소 격자 경계를 따라 닫힌 고리 추출
  function loops(bin, w, h) {
    const W = w + 1, next = new Map(), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : bin[y * w + x]);
    const add = (a, b) => { const l = next.get(a); l ? l.push(b) : next.set(a, [b]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (bin[y * w + x]) {
      if (!at(x, y - 1)) add(y * W + x, y * W + x + 1); if (!at(x + 1, y)) add(y * W + x + 1, (y + 1) * W + x + 1);
      if (!at(x, y + 1)) add((y + 1) * W + x + 1, (y + 1) * W + x); if (!at(x - 1, y)) add((y + 1) * W + x, y * W + x);
    }
    const out = [];
    for (const start of next.keys()) while (next.get(start)?.length) {
      const loop = []; let cur = start, pd = 0;
      for (;;) { const l = next.get(cur); if (!l || !l.length) break; let k = 0; if (l.length > 1 && pd) { const right = pd === 1 ? W : pd === W ? -1 : pd === -1 ? -W : 1; const f = l.findIndex((v) => v - cur === right); if (f >= 0) k = f; } const nx = l.splice(k, 1)[0]; loop.push([cur % W, (cur / W) | 0]); pd = nx - cur; cur = nx; if (cur === start) break; }
      if (loop.length > 3) out.push(loop);
    }
    return out;
  }
  function simplify(pts, eps) { // Douglas–Peucker (닫힌 곡선)
    const n = pts.length; if (n < 8) return pts; let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
    const rec = (a, b) => { const keep = [], st = [[a, b]], mark = new Set([a, b]); while (st.length) { const [i, j] = st.pop(), A = P(i), B = P(j), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1; let m = -1, md = eps; for (let k = i + 1; k < j; k++) { const q = P(k), d = Math.abs((q[0] - A[0]) * dy - (q[1] - A[1]) * dx) / L; if (d > md) { md = d; m = k; } } if (m > 0) { mark.add(m); st.push([i, m], [m, j]); } } [...mark].sort((x, y) => x - y).forEach((k) => keep.push(P(k))); return keep; };
    const P = (i) => pts[i % n]; const a = rec(0, far), b = rec(far, n); return [...a.slice(0, -1), ...b.slice(0, -1)];
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  function pathOf(loop, eps, W, H) {
    const mids = loop.map((p, i) => { const q = loop[(i + 1) % loop.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
    const v = simplify(mids, eps).map(([x, y]) => [x <= 1 ? 0 : x >= W - 1 ? W : x, y <= 1 ? 0 : y >= H - 1 ? H : y]), n = v.length; if (n < 3) return "";
    const edge = (p) => p[0] === 0 || p[1] === 0 || p[0] === W || p[1] === H;
    const corner = v.map((p, i) => { const a = v[(i + n - 1) % n], b = v[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], t = [b[0] - p[0], b[1] - p[1]], c = (u[0] * t[0] + u[1] * t[1]) / ((Math.hypot(...u) * Math.hypot(...t)) || 1); return edge(p) || c < 0.55 || (Math.min(Math.hypot(...u), Math.hypot(...t)) > 60 && c < 0.985); });
    const mid = (i) => { const a = v[i % n], b = v[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    let s0 = mid(n - 1), d = `M${r1(s0[0])} ${r1(s0[1])}`;
    for (let i = 0; i < n; i++) { const m = mid(i); d += corner[i] ? `L${r1(v[i][0])} ${r1(v[i][1])}L${r1(m[0])} ${r1(m[1])}` : `Q${r1(v[i][0])} ${r1(v[i][1])} ${r1(m[0])} ${r1(m[1])}`; }
    return d + "Z";
  }
  function build(img, w, h, { colors = 6, detail = "mid", stacked = true } = {}) {
    const { L, info } = quantize(img, w, h, colors, detail), eps = detail === "high" ? 0.6 : detail === "low" ? 1.8 : 1.0, rank = new Map(info.map((v, i) => [v.i, i]));
    const layers = info.map((v, i) => {
      const bin = new Uint8Array(w * h); for (let p = 0; p < bin.length; p++) { const r = L[p] < 0 ? -1 : rank.get(L[p]); bin[p] = stacked ? (r >= i ? 1 : 0) : r === i ? 1 : 0; }
      const trace = (b) => loops(b, w, h).filter((l) => l.length > 10), str = (ls) => ls.map((l) => pathOf(l, eps, w, h)).join(""), ls = trace(bin), d = str(ls);
      const only = stacked ? str(trace(bin.map((_, p) => (L[p] >= 0 && rank.get(L[p]) === i ? 1 : 0)))) : d; // 화면에서 그 색만 볼 때 쓰는 모양
      return { color: ENG.rgb2hex(...v.rgb), d, only, share: v.n, paths: ls.length, visible: true, name: "" };
    });
    const tot = layers.reduce((a, l) => a + l.share, 0); layers.forEach((l) => { l.share /= tot; });
    return { w, h, stacked, layers };
  }
  const xml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function toSvg(v, { all = false, title = "AI Image Lab" } = {}) {
    const g = v.layers.map((l, i) => (l.visible || all ? `  <g id="layer-${i + 1}" inkscape:groupmode="layer" inkscape:label="${xml(l.name || "Layer " + (i + 1))}" data-name="${xml(l.name || "Layer " + (i + 1))}">\n    <path fill="${l.color}" fill-rule="evenodd" d="${l.d}"/>\n  </g>` : "")).filter(Boolean).join("\n");
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 ${v.w} ${v.h}" width="${v.w}" height="${v.h}">\n  <title>${xml(title)}</title>\n${g}\n</svg>\n`;
  }
  return { build, toSvg };
})();
