/* NABLA simulators — vanilla JS + canvas. Each <figure class="sim" data-sim="..."> gets one. */
(function () {
  'use strict';
  var C = { bg: '#05080B', grid: '#16212B', axis: '#3A4A58', text: '#C3CBD4', muted: '#8A95A2', white: '#E8ECF0',
            blue: '#3FB0DC', cyan: '#22D3EE', yellow: '#F4B860', pink: '#F08AB0', green: '#7EE0A8', red: '#FF7A6E', metal: '#4A5662' };
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FONT = "13px 'Zen Kaku Gothic New', 'Hiragino Sans', sans-serif";
  var MATH = "italic 15px 'STIX Two Text', 'Times New Roman', serif";

  /* ---------- helpers ---------- */
  function el(tag, attrs, parent) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(e);
    return e;
  }
  var uid = 0;
  function Stage(root, aspect, label) {
    var wrap = root.querySelector('.sim-stage');
    var cv = el('canvas', { role: 'img', 'aria-label': label }, wrap);
    var ctx = cv.getContext('2d');
    var s = { cv: cv, ctx: ctx, w: 0, h: 0, onresize: null };
    function fit() {
      var w = wrap.clientWidth || 600, h = Math.round(w * aspect);
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.w = w; s.h = h;
      if (s.onresize) s.onresize();
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap); else window.addEventListener('resize', fit);
    fit();
    return s;
  }
  function Controls(root) { return root.querySelector('.sim-controls'); }
  function slider(parent, label, min, max, step, value, fmt, onInput) {
    var id = 'sim' + (++uid);
    var box = el('div', { class: 'sim-field' }, parent);
    var lab = el('label', { for: id }, box);
    var name = el('span', { text: label }, lab);
    var out = el('output', { for: id }, lab);
    var inp = el('input', { type: 'range', id: id, min: min, max: max, step: step, value: value }, box);
    function upd() { out.textContent = fmt(parseFloat(inp.value)); onInput(parseFloat(inp.value)); }
    inp.addEventListener('input', upd); upd();
    return inp;
  }
  function choice(parent, label, options, value, onChange) {
    var box = el('div', { class: 'sim-field sim-choice', role: 'group', 'aria-label': label }, parent);
    el('span', { class: 'sim-choice-label', text: label }, box);
    var btns = [];
    options.forEach(function (o) {
      var b = el('button', { type: 'button', 'aria-pressed': String(o[0] === value), text: o[1] }, box);
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true'); onChange(o[0]);
      });
      btns.push(b);
    });
    onChange(value);
  }
  function toggle(parent, label, value, onChange) {
    var id = 'sim' + (++uid);
    var box = el('div', { class: 'sim-field sim-check' }, parent);
    var inp = el('input', { type: 'checkbox', id: id }, box); inp.checked = value;
    el('label', { for: id, text: label }, box);
    inp.addEventListener('change', function () { onChange(inp.checked); }); onChange(value);
  }
  function button(parent, label, onClick) {
    var b = el('button', { type: 'button', class: 'sim-btn', text: label }, parent);
    b.addEventListener('click', function () { onClick(b); });
    return b;
  }
  /* animation loop with play/pause; starts paused if the reader prefers less motion */
  function Loop(root, step, draw) {
    var running = !REDUCE, last = null, visible = true;
    var bar = root.querySelector('.sim-controls');
    var pb = button(bar, running ? '一時停止' : '再生', function () { running = !running; pb.textContent = running ? '一時停止' : '再生'; last = null; if (running) req(); });
    pb.classList.add('sim-play');
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && running) req(); }).observe(root);
    var pending = false;
    function req() { if (!pending) { pending = true; requestAnimationFrame(frame); } }
    function frame(t) {
      pending = false;
      var dt = last === null ? 0 : Math.min((t - last) / 1000, 0.05); last = t;
      if (running && visible) step(dt);
      draw();
      if (running && visible) req(); else last = null;
    }
    req();
    return { redraw: function () { if (!running) draw(); }, isRunning: function () { return running; } };
  }
  function arrow(ctx, x1, y1, x2, y2, color, w, head) {
    var a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); head = Math.min(head || 9, L * 0.6);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w || 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - head * 0.8 * Math.cos(a), y2 - head * 0.8 * Math.sin(a)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a) + head * 0.5 * Math.sin(a), y2 - head * Math.sin(a) - head * 0.5 * Math.cos(a));
    ctx.lineTo(x2 - head * Math.cos(a) - head * 0.5 * Math.sin(a), y2 - head * Math.sin(a) + head * 0.5 * Math.cos(a));
    ctx.closePath(); ctx.fill();
  }
  function text(ctx, s, x, y, color, font, align) { ctx.fillStyle = color || C.text; ctx.font = font || FONT; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
  function clear(s) { s.ctx.fillStyle = C.bg; s.ctx.fillRect(0, 0, s.w, s.h); }
  /* scrolling plot of several series in a box */
  function plot(ctx, box, series, ymax, labels) {
    var x = box.x, y = box.y, w = box.w, h = box.h, mid = y + h / 2;
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(x, mid); ctx.lineTo(x + w, mid); ctx.stroke();
    series.forEach(function (sr) {
      var d = sr.data; if (!d.length) return;
      ctx.strokeStyle = sr.color; ctx.lineWidth = 2; ctx.beginPath();
      for (var i = 0; i < d.length; i++) { var px = x + w * i / (sr.n - 1), py = mid - (d[i] / ymax) * (h / 2 - 6); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    });
    (labels || []).forEach(function (l, i) { text(ctx, l[0], x + 10 + i * 70, y + 14, l[1], MATH); });
  }

  var SIMS = {};

  /* ---------- 7.1 Faraday: changing B through a loop ---------- */
  SIMS.faraday = function (root) {
    var s = Stage(root, 0.48, '変化する磁束密度がコイルを貫く様子と、磁束と誘導起電力のグラフ');
    var ctl = Controls(root), B0 = 1, w = 1.5, N = 1, t = 0, N_HIST = 240, hp = [], hv = [];
    slider(ctl, '磁束密度の振幅 B₀', 0.2, 1, 0.05, 1, function (v) { return v.toFixed(2); }, function (v) { B0 = v; L && L.redraw(); });
    slider(ctl, '変化の速さ ω', 0.5, 4, 0.1, 1.5, function (v) { return v.toFixed(1); }, function (v) { w = v; L && L.redraw(); });
    slider(ctl, '巻き数 N', 1, 5, 1, 1, function (v) { return v + ' 巻き'; }, function (v) { N = v; L && L.redraw(); });
    var L = Loop(root, function (dt) { t += dt; }, draw);
    function draw() {
      var ctx = s.ctx; clear(s);
      var Phi = N * B0 * Math.sin(w * t), V = -N * B0 * w * Math.cos(w * t);
      hp.push(Phi); hv.push(V); if (hp.length > N_HIST) { hp.shift(); hv.shift(); }
      var cx = s.w * 0.24, cy = s.h * 0.55, rx = Math.min(s.w * 0.16, 130), ry = rx * 0.32;
      var B = B0 * Math.sin(w * t);
      // field arrows through the loop
      for (var i = -2; i <= 2; i++) {
        var x = cx + i * rx * 0.38, len = Math.abs(B) * s.h * 0.32;
        if (len > 4) arrow(ctx, x, cy + (B > 0 ? len / 2 : -len / 2), x, cy + (B > 0 ? -len / 2 : len / 2), C.blue, 2, 10);
      }
      // coil (N turns drawn as stacked ellipses)
      for (var k = 0; k < N; k++) { ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy + (k - (N - 1) / 2) * 6, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); }
      // induced current direction (Lenz): marks moving along the loop
      var dir = V > 0 ? 1 : -1, mag = Math.min(Math.abs(V) / 4, 1);
      if (mag > 0.05) for (var j = 0; j < 4; j++) {
        var a = j * Math.PI / 2 + t * 2 * dir * mag, px = cx + rx * Math.cos(a), py = cy + ry * Math.sin(a);
        var tx = -rx * Math.sin(a) * dir, ty = ry * Math.cos(a) * dir, tl = Math.hypot(tx, ty);
        arrow(ctx, px - tx / tl * 8, py - ty / tl * 8, px + tx / tl * 8, py + ty / tl * 8, C.pink, 2.5, 9);
      }
      text(ctx, 'B', cx + rx + 14, cy - s.h * 0.2, C.blue, MATH);
      text(ctx, '誘導電流（変化を妨げる向き）', cx, s.h - 16, C.pink, FONT, 'center');
      plot(ctx, { x: s.w * 0.5, y: 14, w: s.w * 0.48, h: s.h - 28 }, [{ data: hp, color: C.blue, n: N_HIST }, { data: hv, color: C.pink, n: N_HIST }], N * B0 * Math.max(w, 1) * 1.1, [['Φ', C.blue], ['V = −dΦ/dt', C.pink]]);
      // (plot range follows the current settings)
    }
  };

  /* ---------- 7.2 / 7.3 RL circuit: inertia of current and stored energy ---------- */
  SIMS.rl = function (root) {
    var s = Stage(root, 0.46, 'RL回路の電流の時間変化と、コイルに蓄えられたエネルギーが熱に変わる様子');
    var ctl = Controls(root), Lh = 1, R = 4, E = 10, mode = 'on', t = 0, I = 0, heat = 0, hist = [], N = 300;
    choice(ctl, 'スイッチ', [['on', '電池につなぐ'], ['off', '抵抗だけにつなぐ']], root.getAttribute('data-mode') || 'on', function (v) { mode = v; t = 0; hist = []; heat = 0; if (v === 'on') I = 0; else I = E / R; if (L) L.redraw(); });
    slider(ctl, 'インダクタンス L', 0.2, 3, 0.1, 1, function (v) { return v.toFixed(1) + ' H'; }, function (v) { Lh = v; });
    slider(ctl, '抵抗 R', 1, 10, 0.5, 4, function (v) { return v.toFixed(1) + ' Ω'; }, function (v) { R = v; });
    button(ctl, 'もう一度', function () { t = 0; hist = []; heat = 0; I = mode === 'on' ? 0 : E / R; L.redraw(); });
    var L = Loop(root, function (dt) {
      var sub = 8; for (var i = 0; i < sub; i++) { var h = dt / sub, src = mode === 'on' ? E : 0; var dI = (src - R * I) / Lh * h; heat += I * I * R * h; I += dI; }
      t += dt; if (t <= 6) hist.push([t, I]); else if (t > 7) { t = 0; hist = []; heat = 0; I = mode === 'on' ? 0 : E / R; }
    }, draw);
    function draw() {
      var ctx = s.ctx; clear(s);
      var Imax = E / R * 1.08;
      // graph
      var g = { x: 16, y: 14, w: s.w * 0.6, h: s.h - 40 };
      ctx.strokeStyle = C.grid; ctx.strokeRect(g.x, g.y, g.w, g.h);
      var tau = Lh / R;
      var xt = g.x + g.w * Math.min(tau / 6, 1);
      ctx.setLineDash([4, 5]); ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(xt, g.y); ctx.lineTo(xt, g.y + g.h); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'τ = L/R', xt + 4, g.y + g.h - 10, C.muted, MATH);
      ctx.strokeStyle = C.yellow; ctx.lineWidth = 2.5; ctx.beginPath();
      hist.forEach(function (v, i) { var px = g.x + g.w * v[0] / 6, py = g.y + g.h - (v[1] / Imax) * (g.h - 10); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.stroke();
      text(ctx, 'I(t)　（横軸：0〜6 秒）', g.x + 10, g.y + 14, C.yellow, MATH);
      text(ctx, mode === 'on' ? 'L が大きいほど、電流はゆっくり立ち上がる（電気の慣性）' : '電流が減る間、コイルの起電力が電流を流し続ける', g.x, s.h - 12, C.muted);
      // energy bars
      var bx = s.w * 0.68, bw = s.w * 0.12, by = 26, bh = s.h - 70;
      var Ustore = 0.5 * Lh * I * I, Umax = 0.5 * Lh * (E / R) * (E / R);
      var Uheat = heat;
      function bar(x, val, color, label) {
        var hh = Math.min(val / Umax, 1) * bh;
        ctx.fillStyle = C.grid; ctx.fillRect(x, by, bw, bh);
        ctx.fillStyle = color; ctx.fillRect(x, by + bh - hh, bw, hh);
        text(ctx, label, x + bw / 2, by + bh + 16, color, FONT, 'center');
      }
      bar(bx, Ustore, C.blue, 'コイル ½LI²');
      if (mode === 'off') bar(bx + bw + 14, Uheat, C.red, 'ジュール熱');
    }
  };

  /* ---------- 7.4 LC circuit next to a mass on a spring ---------- */
  SIMS.lc = function (root) {
    var s = Stage(root, 0.5, 'LC回路の電荷と電流の振動と、対応するばね振動、エネルギーのやりとり');
    var ctl = Controls(root), Lh = 1, Cf = 1, t = 0;
    slider(ctl, 'コイル L（おもりの質量）', 0.3, 3, 0.1, 1, function (v) { return v.toFixed(1); }, function (v) { Lh = v; L && L.redraw(); });
    slider(ctl, 'コンデンサー C（ばねのやわらかさ）', 0.3, 3, 0.1, 1, function (v) { return v.toFixed(1); }, function (v) { Cf = v; L && L.redraw(); });
    var L = Loop(root, function (dt) { t += dt * 2.5; }, draw);
    function draw() {
      var ctx = s.ctx; clear(s);
      var w = 1 / Math.sqrt(Lh * Cf), q = Math.cos(w * t), I = w * Math.sin(w * t); // q/q0, I/(q0)
      var W = s.w, H = s.h;
      // --- circuit (left third)
      var x0 = W * 0.04, x1 = W * 0.3, y0 = H * 0.18, y1 = H * 0.78;
      ctx.strokeStyle = C.axis; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      // capacitor on left side
      var cy = (y0 + y1) / 2; ctx.fillStyle = C.bg; ctx.fillRect(x0 - 4, cy - 10, 8, 20);
      ctx.strokeStyle = C.white; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 22, cy - 9); ctx.lineTo(x0 + 22, cy - 9); ctx.moveTo(x0 - 22, cy + 9); ctx.lineTo(x0 + 22, cy + 9); ctx.stroke();
      var nq = Math.round(Math.abs(q) * 4);
      for (var i = 0; i < nq; i++) { var px = x0 - 15 + i * 10; text(ctx, q > 0 ? '+' : '−', px, cy - 20, C.pink, '13px sans-serif', 'center'); text(ctx, q > 0 ? '−' : '+', px, cy + 21, C.blue, '13px sans-serif', 'center'); }
      // coil on right side
      ctx.fillStyle = C.bg; ctx.fillRect(x1 - 6, cy - 34, 12, 68);
      ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath();
      for (var k = 0; k < 5; k++) { ctx.moveTo(x1, cy - 34 + k * 13.6); ctx.arc(x1, cy - 27.2 + k * 13.6, 6.8, -Math.PI / 2, Math.PI / 2, false); }
      ctx.stroke();
      if (Math.abs(I) > 0.05) { var ay = I > 0 ? y0 : y0; var mid = (x0 + x1) / 2; var d = (I > 0 ? 1 : -1) * Math.min(Math.abs(I) / w, 1) * 22; arrow(ctx, mid - d, y0, mid + d, y0, C.yellow, 3, 10); }
      text(ctx, 'q', x0 + 30, cy, C.pink, MATH); text(ctx, 'I', (x0 + x1) / 2, y0 - 14, C.yellow, MATH, 'center');
      text(ctx, 'LC回路', (x0 + x1) / 2, H - 14, C.muted, FONT, 'center');
      // --- spring (middle)
      var sx0 = W * 0.38, sx1 = W * 0.66, sy = H * 0.5, eq = (sx0 + sx1) / 2 + 10, amp = (sx1 - sx0) * 0.3;
      var mx = eq + amp * q;
      ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(sx0, sy - 40); ctx.lineTo(sx0, sy + 40); ctx.moveTo(sx0, sy + 22); ctx.lineTo(sx1 + 10, sy + 22); ctx.stroke();
      ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx0, sy);
      var coils = 10; for (var c = 1; c <= coils; c++) { ctx.lineTo(sx0 + (mx - 16 - sx0) * c / coils, sy + (c % 2 ? -10 : 10)); } ctx.lineTo(mx - 16, sy); ctx.stroke();
      ctx.fillStyle = C.yellow; ctx.fillRect(mx - 16, sy - 16, 32, 32);
      ctx.setLineDash([3, 4]); ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(eq, sy - 34); ctx.lineTo(eq, sy + 30); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'x ↔ q,  v ↔ I', (sx0 + sx1) / 2, H * 0.18, C.text, MATH, 'center');
      text(ctx, 'ばね振動', (sx0 + sx1) / 2, H - 14, C.muted, FONT, 'center');
      // --- energy bars (right)
      var UC = q * q / 2, UL = (I / w) * (I / w) / 2; // both normalized to total 1/2
      var bx = W * 0.74, bw = W * 0.09, by = H * 0.14, bh = H * 0.6;
      [[UC, C.pink, 'q²/2C'], [UL, C.yellow, '½LI²']].forEach(function (b, i) {
        var x = bx + i * (bw + 12), hh = b[0] / 0.5 * bh;
        ctx.fillStyle = C.grid; ctx.fillRect(x, by, bw, bh); ctx.fillStyle = b[1]; ctx.fillRect(x, by + bh - hh, bw, hh);
        text(ctx, b[2], x + bw / 2, by + bh + 16, b[1], MATH, 'center');
      });
      text(ctx, '合計は一定', bx + bw + 6, H - 14, C.muted, FONT, 'center');
      text(ctx, 'ω = 1/√(LC) = ' + w.toFixed(2), W * 0.52, H * 0.82, C.white, MATH, 'center');
    }
  };

  /* ---------- 8.1 rot: drag a small loop through a vector field ---------- */
  SIMS.rot = function (root) {
    var s = Stage(root, 0.6, 'ベクトル場の中に置いた小さな正方形のループと、その一周積分（回転の強さ）');
    var ctl = Controls(root), field = 'swirl', lx = 0.3, ly = 0.2, size = 0.3;
    var F = {
      swirl: function (x, y) { return [-y, x]; },
      uniform: function (x, y) { return [0.8, 0.3]; },
      shear: function (x, y) { return [y, 0]; },
      source: function (x, y) { return [x, y]; }
    };
    choice(ctl, '場', [['swirl', '渦 (−y, x)'], ['shear', 'せん断 (y, 0)'], ['uniform', '一様'], ['source', '湧き出し (x, y)']], 'swirl', function (v) { field = v; draw(); });
    slider(ctl, 'ループの大きさ', 0.1, 0.6, 0.05, 0.3, function (v) { return v.toFixed(2); }, function (v) { size = v; draw(); });
    var hint = el('p', { class: 'sim-hint', text: 'ループをドラッグ（矢印キーでも移動）して、場所ごとの「一周したときの寄与」を比べてみよう。' }, ctl);
    var range = 1.6;
    function toPx(x, y) { var sc = Math.min(s.w, s.h) / (2 * range) * 0.95; return [s.w / 2 + x * sc, s.h / 2 - y * sc, sc]; }
    function fromPx(px, py) { var sc = Math.min(s.w, s.h) / (2 * range) * 0.95; return [(px - s.w / 2) / sc, -(py - s.h / 2) / sc]; }
    function circulation() {
      var f = F[field], h = size, n = 40, sum = 0;
      var pts = [[lx - h / 2, ly - h / 2, 1, 0], [lx + h / 2, ly - h / 2, 0, 1], [lx + h / 2, ly + h / 2, -1, 0], [lx - h / 2, ly + h / 2, 0, -1]];
      pts.forEach(function (p) { for (var i = 0; i < n; i++) { var u = (i + 0.5) / n, x = p[0] + p[2] * h * u, y = p[1] + p[3] * h * u, v = f(x, y); sum += (v[0] * p[2] + v[1] * p[3]) * h / n; } });
      return sum;
    }
    function draw() {
      var ctx = s.ctx; clear(s); var f = F[field];
      for (var gx = -range; gx <= range + 1e-9; gx += 0.25) for (var gy = -range; gy <= range + 1e-9; gy += 0.25) {
        var v = f(gx, gy), m = Math.hypot(v[0], v[1]); if (m < 1e-6) continue;
        var p = toPx(gx, gy), L = Math.min(m, 1.2) * 0.2, q = toPx(gx + v[0] / m * L, gy + v[1] / m * L);
        arrow(ctx, p[0], p[1], q[0], q[1], 'rgba(63,176,220,0.55)', 1.4, 6);
      }
      // loop with per-edge contribution colors
      var h = size, c = [[lx - h / 2, ly - h / 2], [lx + h / 2, ly - h / 2], [lx + h / 2, ly + h / 2], [lx - h / 2, ly + h / 2]];
      for (var e = 0; e < 4; e++) {
        var a = c[e], b = c[(e + 1) % 4], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, v = f(mx, my), tx = b[0] - a[0], ty = b[1] - a[1];
        var contrib = (v[0] * tx + v[1] * ty);
        var col = contrib > 1e-4 ? C.green : contrib < -1e-4 ? C.red : C.muted;
        var pa = toPx(a[0], a[1]), pb = toPx(b[0], b[1]);
        arrow(ctx, pa[0], pa[1], pb[0], pb[1], col, 3, 10);
      }
      var circ = circulation(), rot = circ / (size * size);
      var bx = 14, by = 14;
      ctx.fillStyle = 'rgba(5,8,11,0.85)'; ctx.fillRect(bx - 6, by - 6, 250, 64);
      text(ctx, '一周積分 ∮B·ds = ' + circ.toFixed(3), bx, by + 8, C.white, MATH);
      text(ctx, '面積あたり（rot B の z 成分） = ' + rot.toFixed(2), bx, by + 30, C.yellow, MATH);
      text(ctx, '緑：回る向きに沿う　赤：逆らう', bx, by + 50, C.muted);
    }
    s.onresize = draw;
    var dragging = false;
    s.cv.style.touchAction = 'none'; s.cv.tabIndex = 0;
    s.cv.addEventListener('pointerdown', function (e) { dragging = true; s.cv.setPointerCapture(e.pointerId); move(e); });
    s.cv.addEventListener('pointermove', function (e) { if (dragging) move(e); });
    s.cv.addEventListener('pointerup', function () { dragging = false; });
    function move(e) { var r = s.cv.getBoundingClientRect(), p = fromPx(e.clientX - r.left, e.clientY - r.top); lx = Math.max(-range + size / 2, Math.min(range - size / 2, p[0])); ly = Math.max(-range + size / 2, Math.min(range - size / 2, p[1])); draw(); }
    s.cv.addEventListener('keydown', function (e) { var d = 0.05, k = e.key; if (k === 'ArrowLeft') lx -= d; else if (k === 'ArrowRight') lx += d; else if (k === 'ArrowUp') ly += d; else if (k === 'ArrowDown') ly -= d; else return; e.preventDefault(); draw(); });
    draw();
  };

  /* ---------- 8.2 displacement current between capacitor plates ---------- */
  SIMS.displacement = function (root) {
    var s = Stage(root, 0.52, 'コンデンサーの充電と極板間の変位電流、および中心軸からの距離による磁束密度の変化');
    var ctl = Controls(root), I = 1, rProbe = 0.5, t = 0;
    slider(ctl, '流れ込む電流 I', 0.2, 1, 0.05, 1, function (v) { return v.toFixed(2); }, function (v) { I = v; L && L.redraw(); });
    slider(ctl, '中心軸からの距離 r / a', 0, 2.5, 0.05, 0.5, function (v) { return v.toFixed(2); }, function (v) { rProbe = v; L && L.redraw(); });
    var L = Loop(root, function (dt) { t += dt; if (t > 6) t = 0; }, draw);
    function Bof(r) { return r < 1 ? I * r : I / r; } // in units of μ0 I/(2π a)
    function draw() {
      var ctx = s.ctx; clear(s); var W = s.w, H = s.h;
      // side view on the left
      var cx = W * 0.27, cy = H * 0.5, gap = H * 0.18, a = H * 0.3;
      // wires
      ctx.strokeStyle = C.white; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, 8); ctx.lineTo(cx, cy - gap / 2); ctx.moveTo(cx, cy + gap / 2); ctx.lineTo(cx, H - 8); ctx.stroke();
      arrow(ctx, cx + 14, 30, cx + 14, 30 + 26 * I + 6, C.yellow, 2.5, 9); arrow(ctx, cx + 14, H - 30 - 26 * I - 6, cx + 14, H - 30, C.yellow, 2.5, 9);
      text(ctx, 'I', cx + 24, 46, C.yellow, MATH);
      // plates
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - a, cy - gap / 2); ctx.lineTo(cx + a, cy - gap / 2); ctx.moveTo(cx - a, cy + gap / 2); ctx.lineTo(cx + a, cy + gap / 2); ctx.stroke();
      // growing E between plates
      var Q = t / 6, nE = 9;
      for (var i = 0; i < nE; i++) { var x = cx - a + (i + 0.5) * 2 * a / nE; ctx.globalAlpha = 0.25 + 0.75 * Q; arrow(ctx, x, cy - gap / 2 + 5, x, cy + gap / 2 - 5, C.cyan, 1.5 + 2 * Q, 8); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.bg; ctx.fillRect(cx - 120, cy + gap / 2 + 10, 240, 22);
      text(ctx, 'E が増える = 変位電流 ε₀∂E/∂t', cx, cy + gap / 2 + 21, C.cyan, FONT, 'center');
      // B loop around gap at probe radius (ellipse)
      var rp = Math.min(rProbe, 2.5) * a; ctx.strokeStyle = C.pink; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(rp, 2), Math.max(rp * 0.22, 1), 0, 0, Math.PI * 2); ctx.stroke();
      arrow(ctx, cx - 6, cy + rp * 0.22, cx + 6, cy + rp * 0.22, C.pink, 2, 8);
      text(ctx, 'B', cx + rp + 8, cy, C.pink, MATH);
      // B(r) graph on the right
      var g = { x: W * 0.58, y: 18, w: W * 0.39, h: H - 60 };
      ctx.strokeStyle = C.grid; ctx.strokeRect(g.x, g.y, g.w, g.h);
      var rmax = 2.5, bmax = 1.1;
      ctx.setLineDash([4, 5]); ctx.strokeStyle = C.axis; var xa = g.x + g.w / rmax; ctx.beginPath(); ctx.moveTo(xa, g.y); ctx.lineTo(xa, g.y + g.h); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'r = a（極板の縁）', xa + 4, g.y + 12, C.muted);
      ctx.strokeStyle = C.pink; ctx.lineWidth = 2.5; ctx.beginPath();
      for (var k = 0; k <= 200; k++) { var r = rmax * k / 200, px = g.x + g.w * r / rmax, py = g.y + g.h - Bof(r) / bmax * g.h; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
      var pr = g.x + g.w * rProbe / rmax, pb = g.y + g.h - Bof(rProbe) / bmax * g.h;
      ctx.fillStyle = C.pink; ctx.beginPath(); ctx.arc(pr, pb, 5, 0, Math.PI * 2); ctx.fill();
      text(ctx, 'B(r)', g.x + 8, g.y + 30, C.pink, MATH);
      text(ctx, rProbe < 1 ? '内側：囲む変位電流が r² に比例 → B ∝ r' : '外側：導線と同じ → B ∝ 1/r', g.x, H - 18, C.text);
    }
  };

  /* ---------- 9.1 d'Alembert: shapes that travel without changing ---------- */
  SIMS.dalembert = function (root) {
    var s = Stage(root, 0.42, '波動方程式の解 f(z−ct)+g(z+ct)：形を保って進む波と固定端での反射');
    var ctl = Controls(root), shape = 'gauss', right = true, left = false, wall = false, t = 0, c = 1;
    choice(ctl, '波の形', [['gauss', '山'], ['tri', '三角'], ['wave', '波束']], 'gauss', function (v) { shape = v; L && L.redraw(); });
    toggle(ctl, '右向き f(z−ct)', true, function (v) { right = v; L && L.redraw(); });
    toggle(ctl, '左向き g(z+ct)', false, function (v) { left = v; L && L.redraw(); });
    toggle(ctl, '右端を固定端にする（例題 9-1）', false, function (v) { wall = v; t = 0; L && L.redraw(); });
    slider(ctl, '速さ c', 0.3, 2, 0.1, 1, function (v) { return v.toFixed(1); }, function (v) { c = v; });
    button(ctl, '最初から', function () { t = 0; L.redraw(); });
    var L = Loop(root, function (dt) { t += dt * c; if (t > 16) t = 0; }, draw);
    function f(x) {
      if (shape === 'gauss') return Math.exp(-x * x * 2);
      if (shape === 'tri') return Math.max(0, 1 - Math.abs(x));
      return Math.exp(-x * x * 0.6) * Math.cos(5 * x);
    }
    function draw() {
      var ctx = s.ctx; clear(s); var W = s.w, H = s.h, mid = H * 0.55, amp = H * 0.32;
      var zmin = -8, zmax = wall ? 0 : 8, X = function (z) { return 16 + (W - 32) * (z - (-8)) / ((wall ? 0 : 8) - (-8)); };
      ctx.strokeStyle = C.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(zmin), mid); ctx.lineTo(X(zmax), mid); ctx.stroke();
      if (wall) { ctx.fillStyle = C.metal; ctx.fillRect(X(0) - 2, 10, W - X(0) + 2, H - 20); text(ctx, '固定端 z = 0', X(0) - 8, 22, C.white, FONT, 'right'); }
      var z0 = -6;
      function comp(z) {
        var a = right ? f(z - z0 - t) : 0, b = (!wall && left) ? f(z + z0 + t) : 0;
        var r = wall ? -f(-z - z0 - t) : 0; return [a, b, r];
      }
      var N = 400, sets = [[], [], [], []];
      for (var i = 0; i <= N; i++) { var z = zmin + (zmax - zmin) * i / N, v = comp(z); sets[0].push([z, v[0]]); sets[1].push([z, v[1]]); sets[2].push([z, v[2]]); sets[3].push([z, v[0] + v[1] + v[2]]); }
      function line(pts, col, w, dash) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { var px = X(p[0]), py = mid - p[1] * amp; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke(); ctx.setLineDash([]); }
      if (right) line(sets[0], 'rgba(244,184,96,0.55)', 1.5, [5, 5]);
      if (!wall && left) line(sets[1], 'rgba(63,176,220,0.65)', 1.5, [5, 5]);
      if (wall) line(sets[2], 'rgba(240,138,176,0.65)', 1.5, [5, 5]);
      line(sets[3], C.white, 2.5);
      var lg = [['点線：', C.muted]];
      text(ctx, wall ? '入射波（黄）と反射波（桃）を足すと、壁では常に 0' : '白：足し合わせ　点線：それぞれの波（形を変えずに速さ c で進む）', 16, H - 14, C.muted);
    }
  };

  /* ---------- 9.2 / 9.3 plane electromagnetic wave ---------- */
  SIMS.emwave = function (root) {
    var s = Stage(root, 0.5, '進む平面電磁波の電界と磁束密度、およびポインティング・ベクトル');
    var ctl = Controls(root), pol = 'x', t = 0, showS = true;
    choice(ctl, '電界の向き（偏光）', [['x', 'E ∥ x'], ['y', 'E ∥ y']], 'x', function (v) { pol = v; L && L.redraw(); });
    toggle(ctl, 'エネルギーの流れ S を表示', root.getAttribute('data-s') !== 'off', function (v) { showS = v; L && L.redraw(); });
    var L = Loop(root, function (dt) { t += dt * 1.2; }, draw);
    function draw() {
      var ctx = s.ctx; clear(s); var W = s.w, H = s.h;
      var ox = W * 0.08, oy = H * 0.55, len = W * 0.82;
      // oblique axes: z to the right, x up, y toward the viewer (down-left)
      function P(z, x, y) { return [ox + z * len - y * H * 0.09, oy - x * H * 0.3 + y * H * 0.2]; }
      ctx.strokeStyle = C.axis; ctx.lineWidth = 1.5; var a0 = P(0, 0, 0), a1 = P(1.02, 0, 0); arrow(ctx, a0[0], a0[1], a1[0], a1[1], C.axis, 1.5, 9);
      text(ctx, '→ z（進む向き）', W - 14, 22, C.muted, FONT, 'right');
      var k = 2 * Math.PI * 2, N = 160;
      var Ecol = C.yellow, Bcol = C.blue;
      var stems = 34;
      for (var i = 0; i <= stems; i++) {
        var z = i / stems, ph = Math.sin(k * z - t * 3), e = ph, b = ph;
        var Ex = pol === 'x' ? e : 0, Ey = pol === 'y' ? e : 0, Bx = pol === 'y' ? -b : 0, By = pol === 'x' ? b : 0;
        var o = P(z, 0, 0), pe = P(z, Ex, Ey), pb = P(z, Bx * 0.8, By * 0.8);
        ctx.strokeStyle = 'rgba(244,184,96,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(pe[0], pe[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(63,176,220,0.45)'; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
      }
      function curve(isE) {
        ctx.strokeStyle = isE ? Ecol : Bcol; ctx.lineWidth = 2.5; ctx.beginPath();
        for (var j = 0; j <= N; j++) { var z = j / N, ph = Math.sin(k * z - t * 3); var v = isE ? (pol === 'x' ? P(z, ph, 0) : P(z, 0, ph)) : (pol === 'x' ? P(z, 0, ph * 0.8) : P(z, -ph * 0.8, 0)); if (j) ctx.lineTo(v[0], v[1]); else ctx.moveTo(v[0], v[1]); }
        ctx.stroke();
      }
      curve(false); curve(true);
      if (showS) for (var m = 0; m < 6; m++) {
        var zz = (m + 0.5) / 6, ph2 = Math.sin(k * zz - t * 3), mag = ph2 * ph2, p0 = P(zz, 0, 0);
        if (mag > 0.05) arrow(ctx, p0[0], p0[1] + H * 0.33, p0[0] + 34 * mag, p0[1] + H * 0.33, C.green, 3, 8);
      }
      text(ctx, 'E', 14, 22, Ecol, MATH); text(ctx, 'B = (1/c) k̂ × E', 34, 22, Bcol, MATH);
      if (showS) text(ctx, 'S = (1/μ₀) E × B ：E² に比例して、いつも進む向き', 14, H - 14, C.green);
    }
  };

  /* ---------- 9.4 reflection at a perfect conductor ---------- */
  SIMS.conductor = function (root) {
    var s = Stage(root, 0.45, '完全導体の表面での電磁波の反射：入射波・反射波・合成した電界と磁束密度、表面電流');
    var ctl = Controls(root), t = 0, showParts = false, showB = true;
    toggle(ctl, '入射波と反射波を別々に表示', false, function (v) { showParts = v; L && L.redraw(); });
    toggle(ctl, '磁束密度 B も表示', true, function (v) { showB = v; L && L.redraw(); });
    var L = Loop(root, function (dt) { t += dt * 2; }, draw);
    function draw() {
      var ctx = s.ctx; clear(s); var W = s.w, H = s.h, mid = H * 0.5, amp = H * 0.18, xw = W * 0.8;
      var Z = function (z) { return 16 + (xw - 16) * (z + 2) / 2; }; // z in [-2, 0]
      ctx.fillStyle = C.metal; ctx.fillRect(xw, 10, W - xw - 10, H - 20); text(ctx, '完全導体', (xw + W - 10) / 2, 26, C.white, FONT, 'center');
      ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(16, mid); ctx.lineTo(xw, mid); ctx.stroke();
      var k = 2 * Math.PI * 1.25, N = 300;
      function line(fn, col, w, dash) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); for (var i = 0; i <= N; i++) { var z = -2 + 2 * i / N, px = Z(z), py = mid - fn(z) * amp; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); ctx.setLineDash([]); }
      var inc = function (z) { return Math.sin(k * z - t); }, ref = function (z) { return -Math.sin(-k * z - t); };
      if (showParts) { line(inc, 'rgba(244,184,96,0.6)', 1.5, [5, 5]); line(ref, 'rgba(240,138,176,0.7)', 1.5, [5, 5]); }
      line(function (z) { return inc(z) + ref(z); }, C.yellow, 2.5);
      if (showB) line(function (z) { return Math.sin(k * z - t) + Math.sin(-k * z - t); }, C.blue, 2, [2, 0]);
      // surface current at the wall, ∝ incident E at z = 0
      var iS = Math.sin(-t); arrow(ctx, xw + 16, mid, xw + 16, mid - iS * amp * 1.2, C.green, 3, 9);
      text(ctx, 'i_S', xw + 24, mid - iS * amp * 1.2, C.green, MATH);
      text(ctx, '黄：電界（壁で常に 0）', 16, H - 30, C.yellow);
      if (showB) text(ctx, '青：磁束密度（壁で 2 倍）', 16, H - 12, C.blue);
      text(ctx, '緑：表面電流（入射電界と同じ向きに振動）', W * 0.42, H - 12, C.green);
    }
  };


  function playAt(v, t) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + v.getAttribute('data-id') + '?autoplay=1&rel=0' + (t ? '&start=' + t : '');
    f.title = v.getAttribute('data-title');
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    f.allowFullscreen = true;
    f.setAttribute('style', 'position: absolute; inset: 0; width: 100%; height: 100%; border: 0');
    v.replaceChildren(f);
    return f;
  }
  function mountJumps() {
    var js = document.querySelectorAll('.yt-jump[data-id]');
    for (var i = 0; i < js.length; i++) js[i].addEventListener('click', function (e) {
      var b = e.currentTarget, v = document.querySelector('.yt[data-id="' + b.getAttribute('data-id') + '"]');
      if (!v) return;
      playAt(v, +b.getAttribute('data-t'));
      v.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });
  }
  function mountVideos() {
    var vs = document.querySelectorAll('.yt[data-id]');
    for (var i = 0; i < vs.length; i++) (function (v) {
      var b = v.querySelector('button'); if (!b || v.dataset.ready) return; v.dataset.ready = '1';
      b.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + v.getAttribute('data-id') + '?autoplay=1&rel=0';
        f.title = v.getAttribute('data-title');
        f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        f.allowFullscreen = true;
        f.setAttribute('style', 'position: absolute; inset: 0; width: 100%; height: 100%; border: 0');
        v.replaceChildren(f); f.focus();
      });
    })(vs[i]);
  }
  /* ---------- mount ---------- */
  function mount() {
    var figs = document.querySelectorAll('figure.sim[data-sim]');
    for (var i = 0; i < figs.length; i++) {
      var f = figs[i], name = f.getAttribute('data-sim');
      if (SIMS[name] && !f.dataset.ready) { f.dataset.ready = '1'; try { SIMS[name](f); } catch (e) { f.querySelector('.sim-stage').textContent = 'シミュレーターを表示できませんでした。'; if (window.console) console.error(e); } }
    }
  }
  // 再生マークはサムネイルの文字にかぶらないよう、右下に小さく置く
  (function () {
    var st = document.createElement('style');
    st.textContent = '.yt-play{left:auto!important;top:auto!important;right:12px;bottom:12px;transform:none!important;width:40px!important;height:40px!important;background:rgba(232,236,240,0.88)!important}.yt-play svg{width:17px!important;height:17px!important}';
    document.head.appendChild(st);
  })();
  function start() { mount(); mountVideos(); mountJumps(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
