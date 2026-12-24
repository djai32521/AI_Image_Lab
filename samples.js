/* 직접 그린 예제 그림 3장(코드로 그림, 외부 사진 없음) + 데모용으로 미리 준비한 Gemini 형식 응답 */
const SAMPLES = (() => {
  const W = 1120, H = 840;
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  const el = (g, x, y, rx, ry, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fill(); };
  const path = (g, f, d) => { g.fillStyle = f; g.fill(new Path2D(d)); };
  const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  function grain(g, amt) { const d = g.getImageData(0, 0, W, H); let s = 99; for (let i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; const n = (s / 2147483647 - 0.5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); }
  function lighthouse() {
    const [c, g] = mk();
    g.fillStyle = lin(g, 0, 0, 0, 560, [0, "#5aa9d6"], [0.6, "#a9d8e6"], [1, "#fbe6c4"]); g.fillRect(0, 0, W, 560);
    el(g, 220, 380, 54, 54, "#fff2cf");
    for (const [x, y, s] of [[180, 150, 1], [470, 240, 0.7], [560, 95, 0.55]]) { g.fillStyle = "#ffffffd8"; for (const [a, b, r] of [[0, 0, 44], [50, -18, 54], [108, 0, 42], [54, 14, 60]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s, r * s * 0.6, 0, 0, 7); g.fill(); } }
    g.fillStyle = lin(g, 0, 520, 0, 700, [0, "#3f93ab"], [1, "#2b7288"]); g.fillRect(0, 520, W, 320);
    g.strokeStyle = "#ffffff50"; g.lineWidth = 3; g.lineCap = "round"; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) { const x = r() * W, y = 535 + r() * 150, l = 14 + r() * 46; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4, x + l, y); g.stroke(); }
    path(g, lin(g, 0, 640, 0, 840, [0, "#f0d7a3"], [1, "#dcb877"]), "M0 700C180 650 330 690 520 712C760 740 900 660 1120 668L1120 840L0 840Z");
    path(g, "#6f7f57", "M690 690C730 610 800 590 880 596C980 602 1060 640 1120 640L1120 740C980 700 840 730 690 690Z");
    path(g, "#84956a", "M700 688C760 620 830 612 900 620C980 628 1060 660 1120 662L1120 700C980 690 860 716 700 688Z");
    // 등대
    const top = 250, bot = 640, xL = (y) => 846 - 14 - ((y - top) / (bot - top)) * 26, xR = (y) => 846 + 14 + 28 + ((y - top) / (bot - top)) * 26 - 0;
    for (let i = 0; i < 6; i++) { const a = top + (i * (bot - top)) / 6, b = top + ((i + 1) * (bot - top)) / 6; g.fillStyle = i % 2 ? "#fbf7ef" : "#d8433b"; g.beginPath(); g.moveTo(xL(a) - 8, a); g.lineTo(xR(a) + 8, a); g.lineTo(xR(b) + 8, b); g.lineTo(xL(b) - 8, b); g.fill(); }
    g.fillStyle = lin(g, 800, 0, 915, 0, [0, "#00000000"], [0.55, "#00000000"], [1, "#2a122a55"]); g.beginPath(); g.moveTo(824, top); g.lineTo(896, top); g.lineTo(922, bot); g.lineTo(798, bot); g.fill();
    g.fillStyle = "#2f3a4a"; g.fillRect(812, 238, 96, 14); g.fillStyle = "#ffe08a"; g.fillRect(830, 190, 60, 48); g.fillStyle = "#2f3a4a"; g.fillRect(857, 190, 6, 48); path(g, "#b8322c", "M818 192L860 146L902 192Z");
    g.fillStyle = "#3a4657"; g.beginPath(); g.roundRect(844, 580, 32, 58, 16); g.fill(); g.beginPath(); g.arc(860, 440, 11, 0, 7); g.fill();
    // 지우고 싶은 것들: 풍선, 양동이
    g.strokeStyle = "#7b5a63"; g.lineWidth = 3; g.beginPath(); g.moveTo(430, 432); g.bezierCurveTo(424, 470, 442, 490, 430, 520); g.stroke();
    el(g, 430, 380, 42, 52, "#8a4fd0"); el(g, 416, 360, 10, 15, "#ffffff80", 0.5); path(g, "#6f3bb0", "M422 430L438 430L430 440Z"); // 풍선 매듭
    g.save(); g.translate(280, 775); g.scale(0.72, 0.72); g.translate(-280, -730);
    path(g, "#e8772e", "M236 712L324 712L310 790L250 790Z"); el(g, 280, 712, 44, 11, "#b9561a"); g.strokeStyle = "#f5f1e8"; g.lineWidth = 5; g.beginPath(); g.arc(280, 706, 42, 3.4, 6.0); g.stroke();
    el(g, 285, 795, 56, 8, "#00000022"); g.restore(); grain(g, 7); return c;
  }
  function mug() {
    const [c, g] = mk();
    g.fillStyle = lin(g, 0, 0, 0, H, [0, "#efe6da"], [0.62, "#e7dccd"], [0.7, "#dfd2c0"], [1, "#e9dfd0"]); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) el(g, 610 + i, 672, 300 - i * 8, 44 - i * 1.4, "#6b523210");
    g.lineWidth = 40; g.strokeStyle = "#1f6f78"; g.beginPath(); g.ellipse(790, 480, 88, 104, 0, -1.65, 1.75); g.stroke(); g.lineWidth = 14; g.strokeStyle = "#3f97a0"; g.beginPath(); g.ellipse(786, 474, 92, 108, 0, -1.5, 0.2); g.stroke();
    path(g, lin(g, 380, 0, 800, 0, [0, "#1a5f68"], [0.22, "#3d98a1"], [0.5, "#2b828c"], [1, "#164f58"]), "M384 330C384 480 392 590 420 648C440 690 742 690 762 648C790 590 798 480 798 330Z");
    el(g, 591, 330, 207, 50, "#3f9ba4"); el(g, 591, 332, 190, 41, "#17474f"); el(g, 591, 344, 176, 31, "#6b3f22"); el(g, 545, 338, 70, 9, "#a26c42aa");
    path(g, "#f2c14e", "M560 470C590 430 640 430 660 470C684 520 620 570 590 590C560 570 500 520 524 470C534 450 552 452 560 470Z"); path(g, "#e07a5f", "M566 486C588 456 626 456 640 486C656 520 612 552 592 566C570 552 530 520 544 488C552 474 562 474 566 486Z");
    path(g, "#ffffff38", "M424 380C424 480 430 570 446 620C462 612 460 560 456 380Z"); // 유약 반사광
    // 잎가지
    g.strokeStyle = "#4d6b3c"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(170, 700); g.bezierCurveTo(230, 640, 270, 560, 292, 440); g.stroke();
    for (const [x, y, r, q] of [[208, 634, -0.4, 1], [262, 612, 0.9, 1], [226, 560, -0.7, 1.05], [298, 540, 0.8, 1.05], [250, 488, -0.6, 0.9], [312, 470, 0.7, 0.85], [292, 414, 0, 0.9]]) { g.save(); g.translate(x, y); g.rotate(r); path(g, q > 1 ? "#6f9a58" : "#5c8549", "M0 34C-34 8 -26 -34 0 -58C26 -34 34 8 0 34Z"); g.strokeStyle = "#8fb878"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 26); g.lineTo(0, -40); g.stroke(); g.restore(); }
    grain(g, 8); return c;
  }
  function bird() {
    const [c, g] = mk(); g.fillStyle = "#f7e3c1"; g.fillRect(0, 0, W, H); el(g, 580, 390, 320, 320, "#f4a65a");
    path(g, "#33425b", "M80 640C300 600 520 650 720 632C860 620 960 588 1060 600L1064 640C940 640 860 668 720 680C520 694 300 650 84 688Z");
    for (const [x, y, r] of [[170, 600, -0.6], [250, 700, 2.4], [900, 580, 0.4], [990, 668, 2.2], [360, 598, 0.2]]) { g.save(); g.translate(x, y); g.rotate(r); path(g, "#3f8f6b", "M0 36C-40 6 -30 -42 0 -74C30 -42 40 6 0 36Z"); g.restore(); }
    path(g, "#33425b", "M700 520L930 596L912 640L660 590Z"); path(g, "#2f6fb0", "M690 500L900 560L880 610L640 580Z");
    path(g, "#2f6fb0", "M360 330C370 220 470 190 550 220C640 250 760 370 740 500C726 600 610 640 510 616C400 590 350 470 360 330Z");
    path(g, "#f7e3c1", "M372 380C420 380 520 430 540 520C548 570 530 606 510 616C410 592 362 490 372 380Z");
    path(g, "#33425b", "M560 350C660 370 740 450 744 520C690 560 600 540 566 470C550 430 548 380 560 350Z"); path(g, "#6fb3dc", "M586 384C650 404 700 450 706 496C660 510 616 490 596 450C586 424 582 400 586 384Z");
    path(g, "#d8433b", "M372 300L268 336L374 366Z"); el(g, 446, 300, 34, 34, "#f7e3c1"); el(g, 440, 302, 18, 18, "#33425b"); el(g, 434, 295, 6, 6, "#ffffff"); path(g, "#d8433b", "M520 214C520 160 570 150 590 120C600 170 590 210 566 226Z");
    g.strokeStyle = "#d8433b"; g.lineWidth = 12; g.lineCap = "round"; for (const x of [500, 570]) { g.beginPath(); g.moveTo(x, 610); g.lineTo(x - 6, 652); g.stroke(); }
    return c;
  }
  const list = [{ id: "lighthouse", draw: lighthouse }, { id: "mug", draw: mug }, { id: "bird", draw: bird }];
  // 데모 모드용 사전 준비 응답 (실제 API 응답과 같은 스키마 · box = [ymin, xmin, ymax, xmax], 0~1000)
  const PLANS = {
    ko: {
      lighthouse: { prompt: "풍선이랑 양동이 지우고, 등대 줄무늬는 남색으로", summary: "방해되는 소품 두 개를 지우고 등대의 빨간색만 남색으로 바꿉니다.", steps: [
        { op: "heal", target: "보라색 풍선과 끈", box: [375, 335, 635, 435], color: "", strength: 100, reason: "하늘과 바다 배경으로 메우기" }, { op: "heal", target: "모래 위 주황 양동이", box: [848, 198, 992, 304], color: "", strength: 100, reason: "모래 질감으로 메우기" }, { op: "recolor", target: "등대의 빨간 줄무늬와 지붕", box: [160, 690, 775, 846], color: "#23428f", strength: 100, reason: "흰 줄·창문·명암은 유지" }] },
      mug: { prompt: "쇼핑몰용으로 배경 투명하게, 컵은 살구색으로", summary: "배경을 지워 투명 PNG로 만들고 컵 색을 살구색으로 바꿉니다.", steps: [
        { op: "recolor", target: "청록색 머그컵", box: [300, 322, 835, 822], color: "#e58a5f", strength: 100, reason: "유약의 명암은 그대로" }, { op: "remove_bg", target: "베이지 배경", box: [0, 0, 1000, 1000], color: "", strength: 40, reason: "손잡이 안쪽까지 투명하게" }] },
      bird: { prompt: "로고로 쓰게 색 7개짜리 벡터로 바꿔 줘", summary: "평면 색 그림이라 7색 레이어 SVG가 잘 맞습니다.", steps: [{ op: "vectorize", target: "그림 전체", box: [0, 0, 1000, 1000], color: "", strength: 7, reason: "색마다 레이어 하나" }] },
    },
    en: {
      lighthouse: { prompt: "Remove the balloon and bucket, make the lighthouse stripes navy", summary: "Clean up two distracting props, then turn only the red parts navy.", steps: [
        { op: "heal", target: "Purple balloon and string", box: [375, 335, 635, 435], color: "", strength: 100, reason: "Fill with sky and sea" }, { op: "heal", target: "Orange bucket on the sand", box: [848, 198, 992, 304], color: "", strength: 100, reason: "Fill with sand texture" }, { op: "recolor", target: "Red stripes and roof", box: [160, 690, 775, 846], color: "#23428f", strength: 100, reason: "Keep white bands, window and shading" }] },
      mug: { prompt: "Transparent background for a shop page, apricot cup", summary: "Recolor the cup, then cut the background for a transparent PNG.", steps: [
        { op: "recolor", target: "Teal mug", box: [300, 322, 835, 822], color: "#e58a5f", strength: 100, reason: "Keep the glaze shading" }, { op: "remove_bg", target: "Beige backdrop", box: [0, 0, 1000, 1000], color: "", strength: 40, reason: "Clear inside the handle too" }] },
      bird: { prompt: "Turn it into a 7-color vector for a logo", summary: "Flat colors suit a 7-layer SVG well.", steps: [{ op: "vectorize", target: "Whole picture", box: [0, 0, 1000, 1000], color: "", strength: 7, reason: "One layer per color" }] },
    },
  };
  // 레이어 이름(데모): 가까운 색으로 짝지음
  const NAMES = {
    ko: { bird: [["#f7e3c1", "종이 배경 · 배"], ["#f4a65a", "해"], ["#33425b", "가지 · 날개"], ["#2f6fb0", "몸통"], ["#3f8f6b", "잎"], ["#d8433b", "부리 · 볏"], ["#6fb3dc", "날개 하이라이트"]] },
    en: { bird: [["#f7e3c1", "Paper & belly"], ["#f4a65a", "Sun"], ["#33425b", "Branch & wing"], ["#2f6fb0", "Body"], ["#3f8f6b", "Leaves"], ["#d8433b", "Beak & crest"], ["#6fb3dc", "Wing highlight"]] },
  };
  return { list, PLANS, NAMES };
})();
