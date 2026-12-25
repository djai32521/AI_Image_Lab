/* AI 이미지 랩 — 화면·도구·Gemini 연동. 이미지 처리는 engine.js / trace.js */
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const API = "https://generativelanguage.googleapis.com/v1beta/models/", LS = "imagelab.", MAX = 1280;
const params = new URLSearchParams(location.search);
const st = {
  lang: params.get("lang") || localStorage.getItem(LS + "lang") || "ko", demo: params.has("demo"),
  key: localStorage.getItem(LS + "key") || "", model: localStorage.getItem(LS + "model") || "gemini-4-neon", imgModel: localStorage.getItem(LS + "imgModel") || "gemini-nano-banana-3",
  w: 0, h: 0, img: null, orig: null, mask: null, tool: "smart", tab: "edit", sample: "lighthouse", bg: "none", zoom: 1, compare: false, cmpX: 0.5, busy: false, svg: null, plan: null, undo: [], redo: [],
};
if (!I18N[st.lang]) st.lang = "ko";
const t = (k, v) => { let s = I18N[st.lang][k] ?? k; if (v) for (const a in v) s = s.replace(`{${a}}`, v[a]); return s; };
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cv = $("#cv"), cx = cv.getContext("2d", { willReadFrequently: true }), ov = $("#ov"), ox = ov.getContext("2d");
function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove("on"), 3200); }

/* ---------- 불러오기 ---------- */
function load(src, w, h, sample) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(src, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  Object.assign(st, { w, h, img: new Uint8ClampedArray(d), orig: new Uint8ClampedArray(d), mask: new Uint8Array(w * h), svg: null, plan: null, undo: [], redo: [], sample, zoom: 1, bg: "none", compare: false });
  cv.width = ov.width = w; cv.height = ov.height = h; fit(); render(); paint();
}
function loadSample(id) { const s = SAMPLES.list.find((x) => x.id === id), c = s.draw(); load(c, c.width, c.height, id); if (st.demo) $("#askIn").value = SAMPLES.PLANS[st.lang][id].prompt; else $("#askIn").value = ""; }
async function openFile(f) {
  if (!f || !f.type.startsWith("image/")) return toast(t("badImg"));
  try {
    const bm = await createImageBitmap(f), k = Math.min(1, MAX / Math.max(bm.width, bm.height));
    load(bm, Math.max(1, Math.round(bm.width * k)), Math.max(1, Math.round(bm.height * k)), null); $("#askIn").value = ""; if (k < 1) toast(t("resized", { n: MAX }));
  } catch { toast(t("badImg")); }
}
/* ---------- 그리기 ---------- */
function fit() {
  const v = $("#view"), mobile = innerWidth <= 900, W = v.clientWidth - (mobile ? 20 : 28), H = mobile ? innerHeight * 0.62 : v.clientHeight - 18, k = Math.min(W / st.w, H / st.h) * st.zoom;
  $("#sheet").style.width = Math.round(st.w * k) + "px"; $("#sheet").style.height = Math.round(st.h * k) + "px"; $("#zoomBtn").textContent = st.zoom * 100 + "%";
}
function paint() {
  cx.putImageData(new ImageData(st.img, st.w, st.h), 0, 0);
  if (st.bg !== "none") { cx.globalCompositeOperation = "destination-over"; cx.fillStyle = st.bg; cx.fillRect(0, 0, st.w, st.h); cx.globalCompositeOperation = "source-over"; }
  const vec = st.tab === "svg" && st.svg; cv.style.visibility = vec ? "hidden" : ""; $("#svgBox").hidden = !vec; if (vec) $("#svgBox").innerHTML = TRACE.toSvg(st.svg);
  overlay();
}
let film = null;
function overlay(extra) {
  ox.clearRect(0, 0, st.w, st.h); const vec = st.tab === "svg" && st.svg;
  if (st.compare) {
    const x = Math.round(st.w * st.cmpX), id = new ImageData(new Uint8ClampedArray(st.orig), st.w, st.h); if (x > 0) ox.putImageData(id, 0, 0, 0, 0, x, st.h);
    ox.fillStyle = "#fff"; ox.fillRect(x - 2, 0, 4, st.h); ox.beginPath(); ox.arc(x, st.h / 2, 20, 0, 7); ox.fill(); ox.fillStyle = "#16231f"; ox.font = "700 20px sans-serif"; ox.textAlign = "center"; ox.fillText("↔", x, st.h / 2 + 7); return;
  }
  if (!vec) { // 루비리스(빨간 마스킹 필름) + 테두리
    if (!film || film.width !== st.w || film.height !== st.h) film = new ImageData(st.w, st.h);
    const f = film.data, m = st.mask, w = st.w; let any = false;
    for (let p = 0; p < m.length; p++) { const a = m[p]; if (a) any = true; const e = a > 127 && (m[p - 1] < 128 || m[p + 1] < 128 || m[p - w] < 128 || m[p + w] < 128 || m[p - 2] < 128 || m[p + 2] < 128); f[p * 4] = e ? 255 : 229; f[p * 4 + 1] = e ? 255 : 40; f[p * 4 + 2] = e ? 255 : 50; f[p * 4 + 3] = e ? 235 : a * 0.55; }
    if (any) ox.putImageData(film, 0, 0);
  }
  if (st.plan && !vec) st.plan.steps.forEach((s, i) => { if (s.done || s.op === "remove_bg" || s.op === "vectorize") return; const b = boxOf(s); ox.lineWidth = 4; ox.strokeStyle = "#f2c94c"; ox.setLineDash([14, 8]); ox.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); ox.setLineDash([]); ox.fillStyle = "#f2c94c"; ox.beginPath(); ox.arc(b.x0, b.y0, 20, 0, 7); ox.fill(); ox.fillStyle = "#16231f"; ox.font = "800 23px sans-serif"; ox.textAlign = "center"; ox.fillText(i + 1, b.x0, b.y0 + 8); });
  extra?.(ox);
}
function info() { let n = 0; for (const v of st.mask) if (v > 127) n++; const pc = n / st.mask.length * 100; $("#selInfo").textContent = n ? t("selPct", { n: pc < 1 ? pc.toFixed(1) : Math.round(pc) }) : t("selNone"); return n; }
/* ---------- 되돌리기 ---------- */
const snap = () => ({ img: st.img, mask: st.mask.slice(), svg: st.svg });
function commit() { st.undo.push(snap()); if (st.undo.length > 14) st.undo.shift(); st.redo = []; }
function step(a, b) { if (!a.length || st.busy) return; b.push(snap()); Object.assign(st, a.pop()); render(); paint(); }
/* ---------- 효과 ---------- */
async function work(label, fn) {
  if (st.busy) return; st.busy = true; const B = $("#busy"); B.hidden = false; B.querySelector("b").textContent = label; B.querySelector("s").style.width = "12%"; document.body.classList.add("isbusy");
  await new Promise((r) => setTimeout(r, 40));
  try { return await fn((p) => { B.querySelector("s").style.width = Math.max(12, p * 100) + "%"; }); } catch (e) { toast(`${t("fail")}: ${e.message}`); } finally { st.busy = false; B.hidden = true; document.body.classList.remove("isbusy"); render(); paint(); }
}
async function effect(op, mask, { strength = 60, color = "#23428f" } = {}, prog) {
  const { img: d, w, h } = st, k = strength / 100;
  if (op === "heal") return ENG.inpaint(d, w, h, mask, prog);
  if (op === "blur") return ENG.applyMasked(d, w, h, mask, 2, ENG.blurImg(d, w, h, Math.round(3 + k * 22)));
  if (op === "pixelate") return ENG.applyMasked(d, w, h, mask, 0, ENG.mosaicImg(d, w, h, Math.round(8 + k * 40)));
  if (op === "recolor") return ENG.applyMasked(d, w, h, mask, 1, ENG.recolorImg(d, w, h, mask, color, k));
  if (op === "brighten" || op === "darken") return ENG.applyMasked(d, w, h, mask, 4, ENG.toneImg(d, op === "brighten" ? k : -k));
  if (op === "pop") return ENG.applyMasked(d, w, h, mask.map((v) => 255 - v), 1, ENG.grayImg(d));
  if (op === "erase") return ENG.cutout(d, w, h, mask.map((v) => 255 - v), { feather: 1, shrink: 0 });
  if (op === "keep") return ENG.cutout(d, w, h, mask, { feather: 1, shrink: 0 });
  throw new Error(op);
}
async function runFx(op) {
  if (st.busy) return; if (!info()) return toast(t("needSel"));
  await work(op === "heal" ? t("healing") : "…", async (p) => { const out = await effect(op, st.mask, { strength: op === "recolor" ? 100 : +$("#fxStr").value, color: $("#fxCol").value }, p); commit(); st.img = out; st.svg = null; if (op !== "recolor") st.mask = new Uint8Array(st.w * st.h); else st.mask.fill(0); });
}
const removeBg = () => work(t("cutting"), async () => { const m = ENG.subjectMask(st.img, st.w, st.h, { tol: +$("#cutTol").value, holes: $("#cutHoles").checked }), out = ENG.cutout(st.img, st.w, st.h, m, { feather: +$("#cutFe").value }); commit(); st.img = out; st.svg = null; });
const vectorize = () => work(t("tracing"), async () => {
  const v = TRACE.build(st.img, st.w, st.h, { colors: +$("#svgK").value, detail: $("#svgD").value, stacked: $("#svgM").value === "stack" }); commit(); v.layers.forEach((l, i) => { l.name = `${t("layer")} ${i + 1}`; }); st.svg = v; setTab("svg");
  toast(t("svgOk", { n: v.layers.length, k: Math.round(new Blob([TRACE.toSvg(v)]).size / 1024) }));
});
/* ---------- Gemini ---------- */
const lang = () => (st.lang === "ko" ? "Korean" : "English");
async function call(model, parts, cfg) {
  const r = await fetch(API + encodeURIComponent(model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": st.key }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: cfg }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.statusText); return j.candidates?.[0]?.content?.parts || [];
}
const askJson = async (parts, schema) => JSON.parse((await call(st.model, parts, { temperature: 0.3, responseMimeType: "application/json", responseSchema: schema })).map((p) => p.text || "").join(""));
function b64(data, type = "image/jpeg", max = 1024) {
  const a = document.createElement("canvas"); a.width = st.w; a.height = st.h; a.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), st.w, st.h), 0, 0);
  const k = Math.min(1, max / Math.max(st.w, st.h)), c = document.createElement("canvas"); c.width = Math.round(st.w * k); c.height = Math.round(st.h * k); const g = c.getContext("2d"); if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); } g.drawImage(a, 0, 0, c.width, c.height);
  return { inlineData: { mimeType: type, data: c.toDataURL(type, 0.9).split(",")[1] } };
}
const OPS = ["heal", "blur", "pixelate", "recolor", "brighten", "darken", "pop", "keep", "remove_bg", "vectorize"];
const PLAN_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    steps: { type: "ARRAY", minItems: 1, maxItems: 6, items: { type: "OBJECT", properties: {
      op: { type: "STRING", enum: OPS }, target: { type: "STRING" }, box: { type: "ARRAY", minItems: 4, maxItems: 4, items: { type: "INTEGER" }, description: "[ymin, xmin, ymax, xmax] normalized 0-1000" },
      color: { type: "STRING", description: "#rrggbb, recolor only" }, strength: { type: "INTEGER" }, reason: { type: "STRING" } }, required: ["op", "target", "box", "strength", "reason"] } },
  }, required: ["summary", "steps"],
};
const NAME_SCHEMA = { type: "OBJECT", properties: { title: { type: "STRING" }, names: { type: "ARRAY", items: { type: "OBJECT", properties: { index: { type: "INTEGER" }, name: { type: "STRING" } }, required: ["index", "name"] } } }, required: ["title", "names"] };
const clampPlan = (p) => ({ summary: String(p.summary || ""), steps: (p.steps || []).filter((s) => OPS.includes(s.op) && Array.isArray(s.box) && s.box.length === 4).slice(0, 6).map((s) => ({ ...s, box: s.box.map((v) => Math.max(0, Math.min(1000, +v || 0))), strength: Math.max(2, Math.min(100, +s.strength || 60)), color: /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#23428f" })) });
async function makePlan(e) {
  e?.preventDefault(); if (st.busy) return; const q = $("#askIn").value.trim();
  if (!st.key) { if (!st.demo) return toast(t("needKey")); if (!st.sample) return toast(t("demoOnlySample")); $("#askIn").value = SAMPLES.PLANS[st.lang][st.sample].prompt; st.plan = { ...clampPlan(structuredClone(SAMPLES.PLANS[st.lang][st.sample])), demo: true }; if (st.tab === "svg") setTab("edit"); renderPlan(); overlay(); return; }
  if (!q) return $("#askIn").focus();
  await work(t("thinking"), async () => {
    st.plan = clampPlan(await askJson([b64(st.img), { text: `You are a photo retoucher planning edits for a mask-based editor. User request: "${q}".
Break it into 1-6 steps. Each step has one op and one tight bounding box [ymin,xmin,ymax,xmax] (0-1000) around exactly one object, with a small margin so background is visible on all sides.
ops: heal=remove object and fill from surroundings, blur, pixelate (faces, plates), recolor (needs color #rrggbb; white areas and shading are preserved), brighten, darken, pop=keep color only there and gray elsewhere, keep=cut out only this object, remove_bg=make the whole background transparent (box = full image, strength = reach 10-90), vectorize=convert to layered SVG (box = full image, strength = number of colors 2-16).
Do edits that need the background before remove_bg, and vectorize last. Never invent objects that are not visible. Write summary, target and reason in ${lang()}, short.` }], PLAN_SCHEMA));
    if (st.tab === "svg") setTab("edit"); renderPlan();
  });
}
const boxOf = (s) => ({ y0: s.box[0] / 1000 * st.h, x0: s.box[1] / 1000 * st.w, y1: s.box[2] / 1000 * st.h, x1: s.box[3] / 1000 * st.w });
function boxMask(b) { const m = new Uint8Array(st.w * st.h), x0 = Math.max(0, b.x0 | 0), x1 = Math.min(st.w, b.x1 | 0); for (let y = Math.max(0, b.y0 | 0); y < Math.min(st.h, b.y1 | 0); y++) m.fill(255, y * st.w + x0, y * st.w + x1); return m; } // 지우기는 그림자까지 상자째
async function runStep(i) {
  const s = st.plan.steps[i]; if (s.done || st.busy) return;
  if (s.op === "remove_bg") { $("#cutTol").value = Math.round(5 + s.strength * 0.33); setTab("cut"); await removeBg(); }
  else if (s.op === "vectorize") { $("#svgK").value = Math.min(16, s.strength); await vectorize(); }
  else await work(t("stepping", { n: i + 1 }), async (p) => { const m = s.op === "heal" ? boxMask(boxOf(s)) : ENG.smartBox(st.img, st.w, st.h, boxOf(s), 12); st.mask = m; overlay(); await new Promise((r) => setTimeout(r, 500)); const out = await effect(s.op, m, s, p); st.mask = new Uint8Array(st.w * st.h); commit(); st.img = out; st.svg = null; });
  s.done = true; renderOuts(); renderPlan(); overlay();
}
async function runPlan() { for (let i = 0; i < (st.plan?.steps.length || 0); i++) await runStep(i); toast(t("planDone")); }
function renderPlan() {
  const P = $("#plan"), p = st.plan; P.hidden = !p; if (!p) { $("#mat").style.setProperty("--plan", "0px"); return fit(); }
  P.innerHTML = `<p>${esc(p.summary)}${p.demo ? `<br><small>${t("planDemo")}</small>` : ""}</p><ol>${p.steps.map((s, i) => `<li class="${s.done ? "done" : ""}"><b>${s.done ? "✓" : i + 1}</b><span><em>${I18N[st.lang].op[s.op]}</em> — ${esc(s.target)}${s.op === "recolor" ? ` <i style="display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;background:${s.color}"></i>` : ""}<small>${esc(s.reason)}</small></span><button class="btn sm" data-run="${i}" style="color:#16231f" ${s.done ? "disabled" : ""}>${t("runOne")}</button></li>`).join("")}</ol><div class="row"><button class="btn primary" id="runPlan">${t("runPlan")}</button><button class="btn" id="closePlan" style="color:#16231f">${t("close")}</button></div>`;
  $("#mat").style.setProperty("--plan", P.offsetHeight + "px"); fit();
}
async function nameLayers() {
  if (!st.svg || st.busy) return;
  if (!st.key) {
    if (!st.demo) return toast(t("needKey")); const ref = SAMPLES.NAMES[st.lang][st.sample]; if (!ref) return toast(t("demoOnlySample"));
    const used = new Set(); st.svg.layers.forEach((l) => { const a = ENG.rgb2lab(...ENG.hex2rgb(l.color)); let b = -1, bd = 30; ref.forEach((r, i) => { const c = ENG.rgb2lab(...ENG.hex2rgb(r[0])), d = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]); if (!used.has(i) && d < bd) { bd = d; b = i; } }); if (b >= 0) { used.add(b); l.name = ref[b][1]; } });
    renderOuts(); return toast(t("namesDemo"));
  }
  await work(t("thinking"), async () => {
    const r = await askJson([b64(st.img), { text: `This picture was split into color layers for an SVG. Layers (index, color, area share): ${st.svg.layers.map((l, i) => `${i}: ${l.color} ${(l.share * 100).toFixed(1)}%`).join("; ")}. Give each layer a short name (max 14 characters) in ${lang()} describing what that color depicts in the picture, and a title.` }], NAME_SCHEMA);
    r.names.forEach((n) => { if (st.svg.layers[n.index]) st.svg.layers[n.index].name = String(n.name).slice(0, 24); }); toast(t("named"));
  });
}
async function generate() {
  if (st.busy) return; if (!info()) return toast(t("needSel")); if (!st.key) return toast(t(st.demo ? "demoImg" : "needKey"));
  const q = $("#genIn").value.trim(); if (!q) return $("#genIn").focus();
  await work(t("drawing"), async () => {
    const m = new Uint8ClampedArray(st.w * st.h * 4); for (let p = 0; p < st.mask.length; p++) { m[p * 4] = m[p * 4 + 1] = m[p * 4 + 2] = st.mask[p]; m[p * 4 + 3] = 255; }
    const parts = await call(st.imgModel, [b64(st.img), b64(m, "image/png"), { text: `Edit the first image. The second image is a mask: change only the white area to: ${q}. Keep everything else, framing, lighting and aspect ratio identical. Return one image.` }], { responseModalities: ["TEXT", "IMAGE"] });
    const d = parts.map((p) => p.inlineData || p.inline_data).find(Boolean); if (!d) throw new Error("no image");
    const im = new Image(); im.src = `data:${d.mimeType || d.mime_type};base64,${d.data}`; await im.decode();
    const c = document.createElement("canvas"); c.width = st.w; c.height = st.h; const g = c.getContext("2d"); g.drawImage(im, 0, 0, st.w, st.h); const n = g.getImageData(0, 0, st.w, st.h).data;
    const out = ENG.applyMasked(st.img, st.w, st.h, st.mask, 3, (p) => [n[p * 4], n[p * 4 + 1], n[p * 4 + 2]]); commit(); st.img = out; st.mask = new Uint8Array(st.w * st.h); st.svg = null;
  });
}
/* ---------- 저장 ---------- */
function save(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t("saving", { f: name })); }
function pngCanvas() {
  const c = document.createElement("canvas"); c.width = st.w; c.height = st.h; const g = c.getContext("2d"); g.putImageData(new ImageData(new Uint8ClampedArray(st.img), st.w, st.h), 0, 0);
  if (st.bg !== "none") { g.globalCompositeOperation = "destination-over"; g.fillStyle = st.bg; g.fillRect(0, 0, st.w, st.h); }
  if (!$("#trim").checked) return c;
  let x0 = st.w, y0 = st.h, x1 = -1, y1 = -1; for (let p = 0; p < st.w * st.h; p++) if (st.img[p * 4 + 3] > 8) { const x = p % st.w, y = (p / st.w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return c;
  const pad = 12, o = document.createElement("canvas"); o.width = x1 - x0 + 1 + pad * 2; o.height = y1 - y0 + 1 + pad * 2; const q = o.getContext("2d"); if (st.bg !== "none") { q.fillStyle = st.bg; q.fillRect(0, 0, o.width, o.height); } q.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, pad, pad, x1 - x0 + 1, y1 - y0 + 1); return o;
}
const fname = () => "imagelab-" + (st.sample || "photo");
/* ---------- 화면 ---------- */
const EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function renderOuts() {
  $("#layers").innerHTML = st.svg ? st.svg.layers.map((l, i) => `<li data-i="${i}" class="${l.visible ? "" : "off"}"><button data-eye title="${t("layer")} ${i + 1}">${EYE}</button><input type="color" value="${l.color}" aria-label="color"><input type="text" value="${esc(l.name)}" aria-label="name"><small>${(l.share * 100).toFixed(l.share < 0.01 ? 1 : 0)}%</small></li>`).join("") : "";
  $("#nameBtn").hidden = !st.svg; $("#dlSvg").disabled = !st.svg;
}
const COLS = ["none", "#ffffff", "#16231f", "#f2c94c", "#8ecae6"];
function setTab(k) { st.tab = k; $$(".tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === k); b.setAttribute("aria-selected", b.dataset.tab === k); }); $$(".pane").forEach((p) => { p.hidden = p.dataset.pane !== k; }); hint(); paint(); }
function setTool(k) { st.tool = k; if (st.compare) { st.compare = false; $("#cmpBtn").setAttribute("aria-pressed", false); } if (st.tab === "svg") setTab("edit"); $$("#rail button").forEach((b) => b.classList.toggle("on", b.dataset.tool === k)); hint(); overlay(); }
function hint() { const vec = st.tab === "svg" && st.svg; $("#hint").textContent = t(vec ? "h_svg" : "h_" + st.tool); $("#oSize").hidden = vec || !["brush", "eraser", "restore"].includes(st.tool); $("#oTol").hidden = vec || !["smart", "wand"].includes(st.tool); }
function render() {
  document.documentElement.lang = st.lang; $("#demoBadge").hidden = !st.demo; $("#langBtn").textContent = st.lang === "ko" ? "EN" : "한국어";
  $$("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); }); $$("[data-i18n-ph]").forEach((e) => { e.placeholder = t(e.dataset.i18nPh); }); $$("#rail button").forEach((b) => { b.querySelector("span").textContent = t(b.dataset.t); b.title = t(b.dataset.t); });
  $$("#samples button").forEach((b) => { b.classList.toggle("on", b.dataset.s === st.sample); b.querySelector("span").textContent = t("s_" + b.dataset.s); b.title = t("s_" + b.dataset.s); });
  $("#undoBtn").disabled = !st.undo.length; $("#redoBtn").disabled = !st.redo.length; $("#cmpBtn").setAttribute("aria-pressed", st.compare);
  $("#bgRow").innerHTML = COLS.map((c) => `<button data-bg="${c}" class="${st.bg === c ? "on" : ""}" style="${c === "none" ? "" : "background:" + c}" aria-label="${c}"></button>`).join("") + `<input type="color" id="bgCol" value="${st.bg.startsWith("#") ? st.bg : "#ff8fa3"}" aria-label="custom">`;
  $$("input[type=range]").forEach((r) => { const o = r.parentElement.querySelector("output"); if (o) o.textContent = r.value; });
  info(); renderOuts(); renderPlan(); hint();
}
/* ---------- 입력 ---------- */
const pos = (e) => { const r = ov.getBoundingClientRect(); return [(e.clientX - r.left) * st.w / r.width, (e.clientY - r.top) * st.h / r.height]; };
let drag = null;
function dab(a, b) {
  const R = +$("#size").value / 2 * Math.max(1, st.w / 1120), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (R * 0.4)));
  for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; for (let Y = Math.max(0, Math.floor(y - R)); Y <= Math.min(st.h - 1, y + R); Y++) for (let X = Math.max(0, Math.floor(x - R)); X <= Math.min(st.w - 1, x + R); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= R * R) { const p = Y * st.w + X; if (st.tool === "brush") st.mask[p] = 255; else if (st.tool === "eraser") st.mask[p] = 0; else { const q = p * 4; for (let k = 0; k < 4; k++) st.img[q + k] = st.orig[q + k]; } } }
}
ov.addEventListener("pointerdown", (e) => {
  if (st.busy || (e.button && e.button !== 0)) return; const p = pos(e); try { ov.setPointerCapture(e.pointerId); } catch {}
  if (st.compare) { drag = { cmp: 1 }; st.cmpX = p[0] / st.w; return overlay(); } if (st.tab === "svg" && st.svg) return;
  commit(); if (st.tool === "restore") st.img = new Uint8ClampedArray(st.img); drag = { a: p, b: p, pts: [p] };
  if (st.tool === "wand") { const m = ENG.wand(st.img, st.w, st.h, Math.max(0, Math.min(st.w - 1, p[0] | 0)), Math.max(0, Math.min(st.h - 1, p[1] | 0)), +$("#tol").value, !e.altKey); for (let i = 0; i < m.length; i++) if (m[i]) st.mask[i] = 255; drag = null; render(); overlay(); }
  else if (["brush", "eraser", "restore"].includes(st.tool)) { dab(p, p); st.tool === "restore" ? paint() : overlay(); }
});
let mv = null;
ov.addEventListener("pointermove", (e) => {
  const p = pos(e);
  if (!drag) { mv = p; if (["brush", "eraser", "restore"].includes(st.tool) && !st.compare && !(st.tab === "svg" && st.svg) && e.pointerType === "mouse" && !st.busy) overlay((g) => { g.lineWidth = 2.5; g.strokeStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], +$("#size").value / 2 * Math.max(1, st.w / 1120), 0, 7); g.stroke(); }); return; }
  if (drag.cmp) { st.cmpX = Math.max(0, Math.min(1, p[0] / st.w)); return overlay(); }
  if (["brush", "eraser", "restore"].includes(st.tool)) { dab(drag.b, p); drag.b = p; st.tool === "restore" ? paint() : overlay(); }
  else { drag.b = p; drag.pts.push(p); overlay((g) => { g.lineWidth = 3; g.strokeStyle = "#fff"; g.setLineDash([12, 7]); if (st.tool === "smart") g.strokeRect(drag.a[0], drag.a[1], p[0] - drag.a[0], p[1] - drag.a[1]); else { g.beginPath(); drag.pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); } g.setLineDash([]); }); }
});
ov.addEventListener("pointerup", () => {
  if (!drag) return; const d = drag; drag = null; if (d.cmp) return;
  if (st.tool === "smart") { const b = { x0: Math.min(d.a[0], d.b[0]), y0: Math.min(d.a[1], d.b[1]), x1: Math.max(d.a[0], d.b[0]), y1: Math.max(d.a[1], d.b[1]) }, m = ENG.smartBox(st.img, st.w, st.h, b, +$("#tol").value); for (let i = 0; i < m.length; i++) if (m[i]) st.mask[i] = 255; }
  if (st.tool === "lasso" && d.pts.length > 3) { const c = document.createElement("canvas"); c.width = st.w; c.height = st.h; const g = c.getContext("2d"); g.beginPath(); d.pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill(); const a = g.getImageData(0, 0, st.w, st.h).data; for (let i = 0; i < st.mask.length; i++) if (a[i * 4 + 3] > 127) st.mask[i] = 255; }
  if (st.tool === "restore") st.svg = null; render(); overlay();
});
ov.addEventListener("pointercancel", () => { drag = null; overlay(); });
ov.addEventListener("pointerleave", () => { if (!drag) overlay(); });
$("#rail").onclick = (e) => { const b = e.target.closest("button"); if (b) setTool(b.dataset.tool); };
$(".tabs").onclick = (e) => { if (e.target.dataset.tab) setTab(e.target.dataset.tab); };
$(".panel").addEventListener("click", (e) => { const f = e.target.closest("[data-fx]"); if (f) runFx(f.dataset.fx); const b = e.target.closest("[data-bg]"); if (b) { st.bg = b.dataset.bg; render(); paint(); } });
$("#bgRow").addEventListener("input", (e) => { if (e.target.id === "bgCol") { st.bg = e.target.value; paint(); } }); $("#bgRow").addEventListener("change", () => render());
document.addEventListener("input", (e) => { if (e.target.type === "range") { const o = e.target.parentElement.querySelector("output"); if (o) o.textContent = e.target.value; } });
const morph = (fn) => { if (st.busy) return; commit(); st.mask = fn(st.mask); render(); overlay(); };
$("#selInv").onclick = () => morph((m) => m.map((v) => 255 - v)); $("#selClr").onclick = () => morph(() => new Uint8Array(st.w * st.h)); $("#selGrow").onclick = () => morph((m) => ENG.grow(m, st.w, st.h, 4)); $("#selShrink").onclick = () => morph((m) => ENG.grow(m, st.w, st.h, -4));
$("#undoBtn").onclick = () => step(st.undo, st.redo); $("#redoBtn").onclick = () => step(st.redo, st.undo);
$("#cmpBtn").onclick = () => { st.compare = !st.compare; if (st.compare && st.tab === "svg") setTab("edit"); render(); overlay(); };
$("#zoomBtn").onclick = () => { st.zoom = st.zoom >= 3 ? 1 : st.zoom + 1; fit(); };
$("#cutBtn").onclick = removeBg; $("#keepBtn").onclick = () => runFx("keep"); $("#svgBtn").onclick = vectorize; $("#nameBtn").onclick = nameLayers; $("#genBtn").onclick = generate; $("#ask").onsubmit = makePlan;
$("#plan").onclick = (e) => { if (e.target.id === "runPlan") runPlan(); else if (e.target.id === "closePlan") { st.plan = null; renderPlan(); overlay(); } else if (e.target.dataset.run) runStep(+e.target.dataset.run); };
const L = $("#layers");
function isolate(i) { // 한 색만 보기: 겹쳐 쌓은 모양 대신 실제로 보이는 모양으로 잠깐 바꿔 보여 줌
  $("#svgBox").classList.toggle("iso", i >= 0 && st.svg?.layers[i].visible); $$("#svgBox g").forEach((g) => { const k = +g.id.slice(6) - 1, l = st.svg.layers[k]; g.classList.toggle("hot", k === i); g.firstElementChild.setAttribute("d", k === i ? l.only : l.d); });
}
L.onclick = (e) => { const li = e.target.closest("li"); if (li && e.target.closest("[data-eye]")) { const l = st.svg.layers[li.dataset.i]; l.visible = !l.visible; renderOuts(); paint(); } };
L.addEventListener("input", (e) => { const l = st.svg.layers[e.target.closest("li").dataset.i]; if (e.target.type === "color") { l.color = e.target.value; paint(); } else l.name = e.target.value; });
L.addEventListener("pointerover", (e) => { const li = e.target.closest("li"); if (!li) return; isolate(+li.dataset.i); });
L.addEventListener("pointerleave", () => isolate(-1));
$("#pngBtn").onclick = () => pngCanvas().toBlob((b) => save(fname() + ".png", b), "image/png");
$("#dlSvg").onclick = () => (st.svg ? save(fname() + "-layers.svg", new Blob([TRACE.toSvg(st.svg, { title: fname() })], { type: "image/svg+xml" })) : toast(t("needSvg")));
$("#fileIn").onchange = (e) => { openFile(e.target.files[0]); e.target.value = ""; };
addEventListener("dragover", (e) => { e.preventDefault(); $("#mat").classList.add("drop"); }); addEventListener("dragleave", () => $("#mat").classList.remove("drop")); addEventListener("drop", (e) => { e.preventDefault(); $("#mat").classList.remove("drop"); if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]); });
addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/")); if (f) openFile(f); });
addEventListener("resize", () => st.w && fit());
addEventListener("keydown", (e) => {
  if (e.target.closest("input:not([type=range]),textarea,select,dialog")) return; const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); return e.shiftKey ? step(st.redo, st.undo) : step(st.undo, st.redo); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  const m = { s: "smart", b: "brush", e: "eraser", l: "lasso", w: "wand", r: "restore" }[k]; if (m) setTool(m);
  if (k === "[" || k === "]") { const s = $("#size"); s.value = +s.value + (k === "]" ? 8 : -8); render(); } if (k === "escape") morph(() => new Uint8Array(st.w * st.h)); if (k === "delete") runFx("heal");
});
$("#keyBtn").onclick = () => { $("#keyIn").value = st.key; const known = ["gemini-4-neon", "gemini-4-carbon", "gemini-helium"].includes(st.model); $("#modelSel").value = known ? st.model : "custom"; $("#modelIn").hidden = known; $("#modelIn").value = known ? "" : st.model; $("#imgModelIn").value = st.imgModel; $("#keyDlg").showModal(); };
$("#modelSel").onchange = (e) => { $("#modelIn").hidden = e.target.value !== "custom"; };
$("#keySave").onclick = () => { st.key = $("#keyIn").value.trim(); const v = $("#modelSel").value; st.model = v === "custom" ? $("#modelIn").value.trim() || "gemini-4-neon" : v; st.imgModel = $("#imgModelIn").value.trim() || "gemini-nano-banana-3"; for (const k of ["key", "model", "imgModel"]) localStorage.setItem(LS + k, st[k]); toast(t("saved")); };
$("#langBtn").onclick = () => { st.lang = st.lang === "ko" ? "en" : "ko"; localStorage.setItem(LS + "lang", st.lang); if (st.demo && st.sample) $("#askIn").value = SAMPLES.PLANS[st.lang][st.sample].prompt; if (st.plan?.demo) { const done = st.plan.steps.map((s) => s.done); st.plan = { ...clampPlan(structuredClone(SAMPLES.PLANS[st.lang][st.sample])), demo: true }; st.plan.steps.forEach((s, i) => { s.done = done[i]; }); } render(); };

SAMPLES.list.forEach((s) => { const b = document.createElement("button"); b.dataset.s = s.id; const c = document.createElement("canvas"); c.width = 102; c.height = 72; c.getContext("2d").drawImage(s.draw(), 0, 0, 102, 76); b.append(c, document.createElement("span")); b.onclick = () => !st.busy && loadSample(s.id); $("#samples").append(b); });
$("#rail button").classList.add("on"); loadSample(SAMPLES.list.some((s) => s.id === params.get("sample")) ? params.get("sample") : "lighthouse"); setTab(["edit", "cut", "svg"].includes(params.get("tab")) ? params.get("tab") : "edit");
window.__lab = { st, isolate, runPlan, makePlan, setTool, setTab, removeBg, vectorize, effect, pngCanvas };
