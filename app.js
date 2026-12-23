/* QR CODE العمال — التوحيد إيجيبت */
(function () {
  'use strict';

  var LS = 'twh_labels_v1';
  var DEMO = /[?&]demo=1/.test(location.search);

  /* ورقة A4 ومقاساتها بالمليمتر */
  var A4W = 210, A4H = 297, GAP = 3, MX = 8, MY = 9, PXMM = 11.811;
  var REF_W = 46.25, REF_H = 53.4;          /* مقاس اللزقة في شبكة 4×5 */
  var COLS_MIN = 1, COLS_MAX = 6, ROWS_MIN = 1, ROWS_MAX = 8;
  function pad2(n) { return String(n).length < 2 ? '0' + n : String(n); }
  var DATE_FMTS = ['dd/mm/yyyy', 'dd-mm-yyyy', 'yyyy-mm-dd', 'dd/mm/yy'];
  function todayStr(fmt) {
    var d = new Date();
    var dd = pad2(d.getDate()), mm = pad2(d.getMonth() + 1), yy = String(d.getFullYear());
    if (fmt === 'dd-mm-yyyy') return dd + '-' + mm + '-' + yy;
    if (fmt === 'yyyy-mm-dd') return yy + '-' + mm + '-' + dd;
    if (fmt === 'dd/mm/yy') return dd + '/' + mm + '/' + yy.slice(2);
    return dd + '/' + mm + '/' + yy;
  }
  function mmNum(v, min, max, dflt) {
    var n = parseFloat(v);
    if (!isFinite(n)) return dflt;
    return Math.max(min, Math.min(max, n));
  }
  function pageIsCustom() { return S.page === 'custom'; }
  function countTxt(n) { return n === 1 ? 'لزقة واحدة' : n + ' لزقة'; }

  function clampInt(v, min, max, dflt) {
    v = parseInt(v, 10);
    if (isNaN(v)) return dflt;
    return Math.max(min, Math.min(max, v));
  }
  /* مقاس اللزقة والفجوة والخطوط بتتحسب من الشبكة المختارة عشان الورقة تتملي بالظبط */
  function pageDims() {
    if (S.page === 'custom') {
      return { w: mmNum(S.pw_mm, 20, 104, 50), h: mmNum(S.ph_mm, 10, 200, 30), custom: true };
    }
    return { w: A4W, h: A4H, custom: false };
  }
  function fmtMode() {
    if (S.showQr && S.showC128) return 'both';
    return S.showC128 ? 'c128' : 'qr';
  }
  function fmtName() {
    var m = fmtMode();
    return m === 'both' ? 'QR + باركود' : m === 'c128' ? 'باركود خطي' : 'QR';
  }

  /* محرك واحد: مقاس الورقة + عدد اللزقات ← أكبر خلية ممكنة، والمحتوى يتملي */
  function chooseGrid(per, usableW, usableH, g) {
    function scan(exactOnly) {
      var best = null;
      for (var c = 1; c <= per; c++) {
        var r = Math.ceil(per / c);
        if (exactOnly ? c * r !== per : c * r < per) continue;
        var cw = (usableW - (c - 1) * g) / c;
        var ch = (usableH - (r - 1) * g) / r;
        if (cw < 4 || ch < 4) continue;
        var score = Math.min(cw, ch) * (per / (c * r));
        if (!best || score > best.score) best = { c: c, r: r, score: score };
      }
      return best;
    }
    var best = scan(true) || scan(false) || { c: 1, r: per };
    return { c: best.c, r: best.r };
  }

  /* ستايل الكود المزخرف: بيستخدم اللوجو جوه الكود، فبياخد مكان سطر اللوجو */
  function ornOn() { return !!S.showQr && (S.qrStyle === 'orn1' || S.qrStyle === 'orn2'); }

  function layout() {
    var p = pageDims();
    var per = clampInt(S.per, 1, 200, p.custom ? 1 : 20);
    var m = S.mx_mm != null ? mmNum(S.mx_mm, 0, 20, 3) : (p.custom ? 1 : 3);
    var g = S.gap_mm != null ? mmNum(S.gap_mm, 0, 12, 2) : (p.custom ? 1 : 2);
    var usableW = Math.max(6, p.w - 2 * m), usableH = Math.max(6, p.h - 2 * m);
    var grid = chooseGrid(per, usableW, usableH, g);
    var cols = grid.c, rows = grid.r;
    var cellW = (usableW - (cols - 1) * g) / cols;
    var cellH = (usableH - (rows - 1) * g) / rows;
    var f = Math.min(cellW / REF_W, cellH / REF_H);
    var both = S.showQr && S.showC128;
    /* الستايل المزخرف: نسيب فراغ أبيض حوالين البلاطة عشان الإطار يبان كامل ومايلامسش اللزقة اللي جنبه */
    var gut = (S.showQr && (S.qrStyle === 'orn1' || S.qrStyle === 'orn2'))
      ? Math.min(2.6, Math.max(1.2, 0.055 * Math.min(cellW, cellH))) : 0;
    var wcap = gut ? cellW - 2 * gut : cellW - 1.2;
    var hcap = gut ? cellH - 2 * gut : cellH - 1.2;
    var qr0 = Math.min(29 * f, wcap, hcap);
    var barsH0 = Math.min(10 * f, cellH / 3);
    var L = {
      both: both, per: per,
      custom: p.custom, pageW: p.w, pageH: p.h, cols: cols, rows: rows,
      mx: m, my: m, gap: g, cellW: cellW, cellH: cellH, f: f,
      qr: both ? Math.min(qr0, cellH * 0.45) : qr0,
      barsW: Math.min(36 * f, cellW - 1),
      barsH: both ? Math.min(barsH0, cellH * 0.16) : barsH0,
      logo: Math.min(14.82 * f, cellW - 2, cellH / 4),
      logoH: Math.min(11 * f, cellW * 0.62),
      codeFs: Math.max(1.8, 3.2 * f),
      nameFs: Math.max(1.8, 3.8 * f),
      dateFs: Math.max(1.7, 2.9 * f),
      gapLbl: 1.6 * f, padY: 0.6 * f, padX: 0.4 * f, gut: gut
    };

    var logoRow = !!S.showLogo && !ornOn();
    L.logoRow = logoRow;
    function contentH() {
      var t = 0, n = 0;
      if (logoRow) { t += L.logoH; n++; }
      if (S.showQr) { t += L.qr; n++; }
      if (S.showC128) { t += L.barsH; n++; }
      if (S.showC128 && S.showCode) { t += L.codeFs * 1.2; n++; }
      if (S.showName) { t += L.nameFs * 1.25; n++; }
      if (S.showDate) { t += L.dateFs * 1.15; n++; }
      t += Math.max(0, n - 1) * L.gapLbl;
      return t;
    }
    function scaleAll(k, fontCap) {
      L.qr *= k; L.barsH *= k; L.barsW *= k; L.logoH *= k; L.gapLbl *= k;
      var fk = fontCap ? Math.min(k, fontCap) : k;
      L.codeFs *= fk; L.nameFs *= fk; L.dateFs *= fk;
    }
    var room = Math.max(2, cellH - 0.4 - 2 * L.gut);
    var need = contentH();
    if (need > room) {
      scaleAll(room / need, 1);
      if (L.codeFs < 1.6) L.codeFs = 1.6;
      if (L.nameFs < 1.6) L.nameFs = 1.6;
      if (L.dateFs < 1.5) L.dateFs = 1.5;
      L.fit = room / need;
    } else if (need > 0) {
      var kg = room / need;
      if (S.showQr) kg = Math.min(kg, (L.gut ? cellW - 2 * L.gut : cellW - 1) / L.qr);
      if (S.showC128) kg = Math.min(kg, (cellW - 1) / L.barsW);
      if (logoRow) kg = Math.min(kg, (cellW * 0.66) / L.logoH);
      kg = Math.min(kg, 2.8);
      if (kg > 1.001) scaleAll(kg, 1.45);
      L.fit = kg > 1.001 ? kg : 1;
    } else L.fit = 1;
    return L;
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function demoState() {
    var names = [
      ['محمد فودة', 'قسم التجهيز'],
      ['أحمد سيد', 'قسم التجهيز'],
      ['محمود عبد الله', 'قسم الصباغة'],
      ['كريم مصطفى', 'قسم التجهيز'],
      ['عمرو حسن', 'قسم المخزن']
    ];
    return names.map(function (n, i) {
      return { id: uid() + i, name: n[0], code: 'W-' + String(i + 1).padStart(3, '0'), dept: n[1], photo: null };
    });
  }

  function blankState() {
    return { workers: [], selected: null, fmt: 'qr', showName: true, hist: [], pages: {}, per: 20, cols: 4, rows: 5, lcols: 1, lrows: 1,
      page: 'a4', pw_mm: 50, ph_mm: 30, dpi: 203, showDate: true, dateFmt: 'dd/mm/yyyy',
      showQr: true, showC128: false, showCode: true, showLogo: true, qrStyle: 'classic', mx_mm: null, gap_mm: null };
  }

  function load() {
    var st = null;
    try {
      var raw = localStorage.getItem(LS);
      if (raw) st = JSON.parse(raw);
    } catch (e) { st = null; }
    if (!st) {
      st = blankState();
      if (DEMO) { st.workers = demoState(); st.selected = st.workers[0].id; }
    }
    st.workers = (st.workers || []).map(function (w) {
      return {
        id: w.id || uid(),
        name: w.name || '',
        code: w.code || '',
        dept: w.dept || '',
        photo: w.photo || null
      };
    });
    st.fmt = st.fmt === 'c128' ? 'c128' : 'qr';
    st.pages = (st.pages && typeof st.pages === 'object') ? st.pages : {};
    if (!st.nameOnV2) { st.showName = true; st.nameOnV2 = true; } else { st.showName = !!st.showName; }
    st.cols = clampInt(st.cols, COLS_MIN, COLS_MAX, 4);
    st.rows = clampInt(st.rows, ROWS_MIN, ROWS_MAX, 5);
    st.lcols = clampInt(st.lcols, COLS_MIN, COLS_MAX, 1);
    st.lrows = clampInt(st.lrows, ROWS_MIN, ROWS_MAX, 1);
    st.page = st.page === 'custom' || st.mode === 'label' ? 'custom' : 'a4';
    st.per = clampInt(st.per != null ? st.per : (st.page === 'custom' ? (st.lcols * st.lrows) : (st.cols * st.rows)), 1, 200, st.page === 'custom' ? 1 : 20);
    st.pw_mm = mmNum(st.pw_mm != null ? st.pw_mm : st.lw_mm, 20, 104, 50);
    st.ph_mm = mmNum(st.ph_mm != null ? st.ph_mm : st.lh_mm, 10, 200, 30);
    st.dpi = st.dpi === 300 ? 300 : 203;
    st.showDate = st.showDate === undefined ? true : !!st.showDate;
    st.dateFmt = DATE_FMTS.indexOf(st.dateFmt) >= 0 ? st.dateFmt : 'dd/mm/yyyy';
    if (st.showQr === undefined && st.showC128 === undefined && st.fmt) {
      st.showQr = st.fmt !== 'c128';
      st.showC128 = st.fmt === 'c128' || st.fmt === 'both';
    }
    st.showQr = st.showQr === undefined ? true : !!st.showQr;
    st.showC128 = !!st.showC128;
    if (!st.showQr && !st.showC128) st.showQr = true;
    st.showCode = st.showCode === undefined ? true : !!st.showCode;
    st.showLogo = st.showLogo === undefined ? true : !!st.showLogo;
    st.qrStyle = ['classic', 'orn1', 'orn2'].indexOf(st.qrStyle) >= 0 ? st.qrStyle : 'classic';
    st.mx_mm = st.mx_mm == null ? null : mmNum(st.mx_mm, 0, 20, 8);
    st.gap_mm = st.gap_mm == null ? null : mmNum(st.gap_mm, 0, 12, 3);
    st.hist = Array.isArray(st.hist) ? st.hist.slice(0, 12) : [];
    if (!st.selected || !st.workers.some(function (w) { return w.id === st.selected; })) {
      st.selected = st.workers.length ? st.workers[0].id : null;
    }
    return st;
  }

  var S = load();

  function save() {
    if (DEMO) return;
    try {
      localStorage.setItem(LS, JSON.stringify({
        workers: S.workers, selected: S.selected, fmt: S.fmt, showName: S.showName, hist: S.hist, pages: S.pages,
        cols: S.cols, rows: S.rows, lcols: S.lcols, lrows: S.lrows,
        page: S.page, pw_mm: S.pw_mm, ph_mm: S.ph_mm, dpi: S.dpi, showDate: S.showDate, dateFmt: S.dateFmt,
        per: S.per, perA4: S.perA4, perL: S.perL,
        showQr: S.showQr, showC128: S.showC128, showCode: S.showCode, showLogo: S.showLogo, nameOnV2: S.nameOnV2,
        mx_mm: S.mx_mm, gap_mm: S.gap_mm, qrStyle: S.qrStyle
      }));
    } catch (e) {
      alert('المساحة في المتصفح امتلت — قلّل عدد الصور أو خد نسخة احتياطية.');
    }
  }

  function selectedWorker() {
    return S.workers.filter(function (w) { return w.id === S.selected; })[0] || null;
  }

  function nextCode() {
    var max = 0;
    S.workers.forEach(function (w) {
      var m = /^W-(\d+)$/i.exec(norm(w.code));
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'W-' + String(max + 1).padStart(3, '0');
  }

  /* ---------- codes ---------- */
  function qrData(text) { return qrDataAt(text, 'Q'); }

  function qrDataAt(text, ec) {
    var qr = qrcode(0, ec || 'Q');
    if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    }
    qr.addData(text, 'Byte');
    qr.make();
    return qr;
  }

  function qrSvg(text) {
    if (ornOn()) return ornSvg(text);
    var qr = qrData(text);
    var n = qr.getModuleCount(), q = 4, total = n + q * 2, d = '';
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          var c0 = c;
          while (c < n && qr.isDark(r, c)) c++;
          d += 'M' + (c0 + q) + ' ' + (r + q) + 'h' + (c - c0) + 'v1h-' + (c - c0) + 'z';
        } else c++;
      }
    }
    return '<svg viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" ' +
      'xmlns="http://www.w3.org/2000/svg"><rect width="' + total + '" height="' + total +
      '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }

  function sheetVars(L) {
    return '--qr:' + L.qr.toFixed(2) + 'mm;--logo:' + L.logoH.toFixed(2) + 'mm;' +
      '--barsw:' + L.barsW.toFixed(2) + 'mm;--barsh:' + L.barsH.toFixed(2) + 'mm;' +
      '--codefs:' + L.codeFs.toFixed(2) + 'mm;--nmfs:' + L.nameFs.toFixed(2) + 'mm;' +
      '--datefs:' + L.dateFs.toFixed(2) + 'mm;' +
      '--lgap:' + L.gapLbl.toFixed(2) + 'mm;--lpad:' +
      (L.custom ? '0.6mm 0.4mm' : L.padY.toFixed(2) + 'mm ' + L.padX.toFixed(2) + 'mm');
  }


  /* ---------- الستايل المزخرف (فسيفسا) ---------- */
  var ORN_GOLD = '#B08048', ORN_BROWN = '#785030';

  function ornPal() {
    return S.qrStyle === 'orn2'
      ? { plate: '#4A2200', ink: '#FBF6EE', logo: 'assets/logo-emblem-light.png', halo: 'assets/logo-halo-dark.png' }
      : { plate: '#F7EFE1', ink: '#3F1E00', logo: 'assets/logo-emblem-orn.png', halo: 'assets/logo-halo-light.png' };
  }
  function ornGeom(n) {
    var S0 = 1000, plateR = 0.466 * S0, quiet = 2, span = n + quiet * 2;
    var m = (plateR * 1.02 * 2) / (span * Math.SQRT2);
    return { S: S0, cx: S0 / 2, cy: S0 / 2, plateR: plateR, quiet: quiet, m: m, w: span * m };
  }
  function ornLobePath(cx, cy, R, steps) {
    var pts = [], i, t, r;
    for (i = 0; i < steps; i++) {
      t = 2 * Math.PI * i / steps;
      r = R * (1 + 0.055 * Math.cos(8 * t));
      pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
    return pts;
  }
  function ornRuns(qr) {
    var n = qr.getModuleCount(), out = [], r, c, c0;
    for (r = 0; r < n; r++) {
      c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          c0 = c;
          while (c < n && qr.isDark(r, c)) c++;
          out.push([r, c0, c - c0]);
        } else c++;
      }
    }
    return out;
  }
  function ornSvg(text) {
    var qr = qrDataAt(text, 'H'), n = qr.getModuleCount();
    var G = ornGeom(n), pal = ornPal(), runs = ornRuns(qr);
    var e = 0.014 * G.m, rx = 0.25 * G.m;
    var p = ornLobePath(G.cx, G.cy, G.plateR, 240), d = 'M' + p[0][0].toFixed(2) + ' ' + p[0][1].toFixed(2);
    for (var i = 1; i < p.length; i++) d += 'L' + p[i][0].toFixed(2) + ' ' + p[i][1].toFixed(2);
    d += 'Z';
    var p2 = ornLobePath(G.cx, G.cy, G.plateR * 0.955, 240), d2 = 'M' + p2[0][0].toFixed(2) + ' ' + p2[0][1].toFixed(2);
    for (var j = 1; j < p2.length; j++) d2 += 'L' + p2[j][0].toFixed(2) + ' ' + p2[j][1].toFixed(2);
    d2 += 'Z';
    var rects = '';
    runs.forEach(function (r) {
      var x = (r[1] + G.quiet) * G.m, y = (r[0] + G.quiet) * G.m, ww = r[2] * G.m, hh = G.m;
      rects += '<rect x="' + (x - e).toFixed(3) + '" y="' + (y - e).toFixed(3) + '" width="' + (ww + 2 * e).toFixed(3) +
        '" height="' + (hh + 2 * e).toFixed(3) + '" rx="' + rx.toFixed(3) + '" fill="' + pal.ink + '"/>';
    });
    var pr = 0.25 * G.w * 0.68, lw = 1.90 * pr, lh = lw * 326 / 440, hw = lw * 476 / 440, hh = lh * 362 / 326;
    return '<svg viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="' + d + '" fill="' + pal.plate + '" stroke="' + ORN_BROWN + '" stroke-width="6"/>' +
      '<path d="' + d2 + '" fill="none" stroke="' + ORN_GOLD + '" stroke-width="3"/>' +
      '<g transform="translate(' + G.cx + ' ' + G.cy + ') rotate(45) translate(' + (-G.w / 2).toFixed(3) + ' ' + (-G.w / 2).toFixed(3) + ')">' + rects + '</g>' +
      '<image href="' + pal.halo + '" x="' + (G.cx - hw / 2).toFixed(2) + '" y="' + (G.cy - hh / 2).toFixed(2) + '" width="' + hw.toFixed(2) + '" height="' + hh.toFixed(2) + '"/>' +
      '<image href="' + pal.logo + '" x="' + (G.cx - lw / 2).toFixed(2) + '" y="' + (G.cy - lh / 2).toFixed(2) +
      '" width="' + lw.toFixed(2) + '" height="' + lh.toFixed(2) + '" preserveAspectRatio="xMidYMid meet"/>' +
      '</svg>';
  }
  function ornRoundRect(ctx, x, y, w, h, r) {
    if (r < 0.001) { ctx.rect(x, y, w, h); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /* بيرسم في مربع 1000×1000 — اللي بينده يعمل transform للمقاس المطلوب */
  function ornCanvas(ctx, text, logo) {
    var qr = qrDataAt(text, 'H'), n = qr.getModuleCount();
    var G = ornGeom(n), pal = ornPal(), runs = ornRuns(qr);
    var e = 0.014 * G.m, rx = 0.25 * G.m;
    ctx.save();
    ctx.beginPath();
    ornLobePath(G.cx, G.cy, G.plateR, 160).forEach(function (pt, i) {
      if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.closePath();
    ctx.fillStyle = pal.plate; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = ORN_BROWN; ctx.stroke();
    ctx.beginPath();
    ornLobePath(G.cx, G.cy, G.plateR * 0.955, 160).forEach(function (pt, i) {
      if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]);
    });
    ctx.closePath();
    ctx.lineWidth = 3; ctx.strokeStyle = ORN_GOLD; ctx.stroke();

    ctx.translate(G.cx, G.cy);
    ctx.rotate(Math.PI / 4);
    ctx.translate(-G.w / 2, -G.w / 2);
    ctx.fillStyle = pal.ink;
    runs.forEach(function (r) {
      var x = (r[1] + G.quiet) * G.m, y = (r[0] + G.quiet) * G.m, ww = r[2] * G.m, hh = G.m;
      ctx.beginPath();
      ornRoundRect(ctx, x - e, y - e, ww + 2 * e, hh + 2 * e, rx);
      ctx.fill();
    });
    ctx.restore();

    var pr = 0.25 * G.w * 0.68, lw = 1.90 * pr, lh = lw * 326 / 440, hw = lw * 476 / 440, hh = lh * 362 / 326;
    var dark = S.qrStyle === 'orn2';
    var lg = (dark && logoLightImg) ? logoLightImg : logo;
    var hg = dark ? haloDarkImg : haloLightImg;
    if (hg) ctx.drawImage(hg, G.cx - hw / 2, G.cy - hh / 2, hw, hh);
    if (lg) ctx.drawImage(lg, G.cx - lw / 2, G.cy - lh / 2, lw, lh);
  }

  function labelHTML(w) {
    var art = '';
    if (S.showQr) art += '<div class="qr">' + qrSvg(w.name) + '</div>';
    if (S.showC128) art += '<div class="bars">' + Code128.svg(w.code || 'W-000') + '</div>';
    return '<div class="label">' +
      (S.showLogo && !ornOn() ? '<img class="lg" src="assets/logo-emblem.png" alt="">' : '') +
      art +
      (S.showC128 && S.showCode ? '<div class="code">' + esc(w.code) + '</div>' : '') +
      (S.showName ? '<div class="nm">' + esc(w.name) + '</div>' : '') +
      (S.showDate ? '<div class="dt">' + esc(todayStr(S.dateFmt)) + '</div>' : '') +
      '</div>';
  }

  function sheetHTML(w) {
    var L = layout();
    var style = 'width:' + L.pageW + 'mm;height:' + L.pageH + 'mm;padding:' + L.my.toFixed(2) + 'mm ' + L.mx.toFixed(2) + 'mm;' +
      'grid-template-columns:repeat(' + L.cols + ',' + L.cellW.toFixed(3) + 'mm);' +
      'grid-template-rows:repeat(' + L.rows + ',' + L.cellH.toFixed(3) + 'mm);' +
      'gap:' + L.gap.toFixed(2) + 'mm;' + sheetVars(L);
    var html = '<div class="sheet' + (L.custom ? ' sticker' : '') + '" style="' + style + '">';
    for (var i = 0; i < L.per; i++) html += labelHTML(w);
    if (L.per > 1) {
      for (var c = 1; c < L.cols; c++) {
        var x = L.mx + c * L.cellW + (c - 1) * L.gap + L.gap / 2;
        html += '<i class="cut v" style="left:' + x.toFixed(2) + 'mm"></i>';
      }
      for (var r = 1; r < L.rows; r++) {
        var y = L.my + r * L.cellH + (r - 1) * L.gap + L.gap / 2;
        html += '<i class="cut h" style="top:' + y.toFixed(2) + 'mm"></i>';
      }
    }
    return html + '</div>';
  }

  /* ---------- home ---------- */
  function renderChips() {
    var box = $('chips');
    if (!S.workers.length) {
      box.innerHTML = '<div class="empty">مفيش عمال لسه — افتح «الإعدادات» وضيف الأسماء.</div>';
    } else {
      box.innerHTML = S.workers.map(function (w) {
        return '<button class="chip' + (w.id === S.selected ? ' is-on' : '') + '" data-id="' + w.id + '">' +
          (w.photo ? '<img src="' + w.photo + '" alt="">' : '') +
          '<span class="nm">' + esc(w.name) + '</span><span class="cd">' + esc(w.code) + '</span></button>';
      }).join('');
    }
    $('workerCount').textContent = S.workers.length ? S.workers.length + ' عامل' : '';
    $('settingsCount').textContent = $('workerCount').textContent;
  }

  /* ---------- settings ---------- */
  function renderWorkers() {
    var box = $('workerList');
    if (!S.workers.length) {
      box.innerHTML = '<div class="empty">مفيش عمال لسه — اكتب أول اسم تحت واضغط إضافة</div>';
      return;
    }
    box.innerHTML = S.workers.map(function (w) {
      return '<div class="wrow" data-id="' + w.id + '">' +
        '<div class="line1">' +
        '<button class="photo-btn" data-act="photo" title="صورة العامل">' +
        (w.photo ? '<img src="' + w.photo + '" alt="">' : '&#128247;') + '</button>' +
        '<input class="name-in" value="' + esc(w.name) + '" placeholder="اسم العامل">' +
        '<input class="code-in" value="' + esc(w.code) + '" placeholder="W-001">' +
        '</div>' +
        '<div class="line2">' +
        '<input class="dept-in" value="' + esc(w.dept) + '" placeholder="القسم">' +
        '<button class="del" data-act="del">حذف</button>' +
        '</div></div>';
    }).join('');
  }

  function renderCodes() {
    var body = $('codeBody');
    body.innerHTML = S.workers.length ? S.workers.map(function (w) {
      return '<tr><td>' + esc(w.code) + '</td><td>' + esc(w.name) +
        (w.dept ? ' <span class="muted">— ' + esc(w.dept) + '</span>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="2"><div class="empty">مفيش عمال لسه</div></td></tr>';
  }

  function syncToggles() {
    if ($('optQr')) $('optQr').checked = !!S.showQr;
    if ($('optC128')) $('optC128').checked = !!S.showC128;
    if ($('optCode')) { $('optCode').checked = !!S.showCode; $('optCode').disabled = !S.showC128; }
    if ($('optLogo')) $('optLogo').checked = !!S.showLogo;
    if ($('optShowName')) $('optShowName').checked = !!S.showName;
    if ($('optShowName2')) $('optShowName2').checked = !!S.showName;
    if ($('optDate')) $('optDate').checked = !!S.showDate;
    if ($('optDate2')) $('optDate2').checked = !!S.showDate;
    if ($('dateFmt')) $('dateFmt').value = S.dateFmt;
    if ($('dateFmt2')) $('dateFmt2').value = S.dateFmt;
    if ($('qrStyle')) $('qrStyle').value = S.qrStyle;
    if ($('dateFmtRow')) $('dateFmtRow').hidden = !S.showDate;
    if ($('dateFmtRow2')) $('dateFmtRow2').hidden = !S.showDate;
    if ($('inMargin')) $('inMargin').value = S.mx_mm == null ? '' : S.mx_mm;
    if ($('inGap')) $('inGap').value = S.gap_mm == null ? '' : S.gap_mm;
  }

  function fitPrintSheet() {
    var holder = $('printSheetHolder'), sc = $('printSheetScroll');
    if (!holder || !sc) return;
    var sheet = holder.querySelector('.sheet');
    if (!sheet) return;
    var avail = sc.clientWidth - 16;
    var wpx = sheet.offsetWidth || 794;
    var scale = Math.min(1, avail / wpx);
    holder.style.width = wpx + 'px';
    holder.style.transform = 'scale(' + scale + ')';
    holder.style.height = Math.round(sheet.offsetHeight * scale) + 'px';
  }

  function renderPreview() {
    var w = selectedWorker() || S.workers[0] || null;
    var L = layout();
    if ($('previewMeta')) {
      $('previewMeta').textContent = (L.custom ? L.pageW + ' × ' + L.pageH + ' مم' : 'ورق A4') +
        ' — ' + L.cols + ' × ' + L.rows + ' — ' + fmtName();
    }
    var box = $('prevLabelBox');
    if (box) {
      if (!w) box.innerHTML = '<div class="empty">ضيف عامل الأول</div>';
      else {
        box.innerHTML = '<div class="prev-lbl" style="width:' + L.cellW.toFixed(2) + 'mm;height:' + L.cellH.toFixed(2) +
          'mm;' + sheetVars(L) + '">' + labelHTML(w) + '</div>';
        var el = box.querySelector('.prev-lbl');
        var card = box.closest('.card');
        var availW = Math.max(120, (card ? card.clientWidth : 360) - 40);
        var availH = 200;
        var wpx = el.offsetWidth || 180, hpx = el.offsetHeight || 110;
        var s = Math.min(availW / wpx, availH / hpx, 3);
        el.style.transform = 'scale(' + s.toFixed(3) + ')';
        box.style.height = Math.round(hpx * s + 4) + 'px';
      }
    }
    var holder = $('printSheetHolder');
    if (holder) {
      if (!w) holder.innerHTML = '<div class="empty">ضيف عامل الأول</div>';
      else { holder.innerHTML = sheetHTML(w); fitPrintSheet(); }
    }
  }

  function refreshAll() {
    syncToggles();
    renderChips();
    renderWorkers(); renderCodes(); renderHist(); renderPages(); renderGrid();
    renderPreview();
  }

  /* ---------- print & pdf ---------- */
  function pageCount(id) { return Math.max(0, Math.min(50, parseInt(S.pages[id], 10) || 0)); }

  function setPageCount(id, n) {
    n = Math.max(0, Math.min(50, n | 0));
    if (n) S.pages[id] = n; else delete S.pages[id];
    save(); renderPages();
  }

  function jobs() {
    return S.workers
      .map(function (w) { return { w: w, pages: pageCount(w.id) }; })
      .filter(function (j) { return j.pages > 0; });
  }

  function totalPages() {
    return jobs().reduce(function (a, j) { return a + j.pages; }, 0);
  }

  function renderPages() {
    var box = $('printRows');
    if ($('printFmtLabel')) $('printFmtLabel').textContent = fmtName();
    if (!S.workers.length) {
      box.innerHTML = '<div class="empty">ضيف عمال الأول من الإعدادات</div>';
      $('pagesTotal').textContent = '';
      return;
    }
    box.innerHTML = S.workers.map(function (w) {
      return '<div class="prow" data-id="' + w.id + '">' +
        (w.photo ? '<img class="pav" src="' + w.photo + '" alt="">' : '') +
        '<div class="pname">' + esc(w.name) + '<span class="pcode">' + esc(w.code) + '</span></div>' +
        '<div class="step"><button data-act="plus">+</button>' +
        '<input class="pg" type="number" min="0" max="50" inputmode="numeric" value="' + pageCount(w.id) + '">' +
        '<button data-act="minus">&minus;</button></div></div>';
    }).join('');
    var t = totalPages();
    var unit = pageIsCustom() ? 'لزقة' : 'صفحة';
    $('pagesTotal').textContent = t ? t + ' ' + unit : (pageIsCustom() ? 'مفيش لزقات' : 'مفيش صفحات');
  }

  function renderGrid() {
    var L = layout();
    var seg = $('segMode');
    if (seg) {
      Array.prototype.forEach.call(seg.children, function (b) {
        b.classList.toggle('is-on', b.getAttribute('data-page') === S.page);
      });
    }
    if ($('pageSizeBox')) $('pageSizeBox').hidden = !L.custom;
    if ($('btnZpl')) $('btnZpl').hidden = !L.custom;
    if ($('zplNote')) $('zplNote').hidden = !L.custom;
    if ($('inW')) $('inW').value = L.pageW;
    if ($('inH')) $('inH').value = L.pageH;
    var sd = $('segDpi');
    if (sd) {
      Array.prototype.forEach.call(sd.children, function (b) {
        b.classList.toggle('is-on', b.getAttribute('data-dpi') === String(S.dpi));
      });
    }

    var sp = $('segPer');
    if (sp) {
      var hasChip = false;
      Array.prototype.forEach.call(sp.children, function (b) {
        var on = parseInt(b.getAttribute('data-per'), 10) === L.per;
        b.classList.toggle('is-on', on);
        if (on) hasChip = true;
      });
      if (!hasChip && $('perVal')) $('perVal').textContent = L.per;
    }

    $('gridHint').textContent = (L.custom ? 'صفحة ' + L.pageW + ' × ' + L.pageH + ' مم' : 'ورق A4') +
      ' — ' + countTxt(L.per) + ' في الصفحة (' + L.cols + ' × ' + L.rows + ')، مقاس اللزقة ' +
      L.cellW.toFixed(1) + ' × ' + L.cellH.toFixed(1) + ' مم';
    var ph = $('printHint');
    if (ph) {
      ph.textContent = L.custom
        ? 'في نافذة الطباعة اختار مقاس الورق ' + L.pageW + ' × ' + L.pageH + ' مم، الهوامش «بدون»، والمقياس 100% — أو استخدم ملف ZPL.'
        : 'في نافذة الطباعة: المقاس A4، الهوامش «بدون»، والمقياس 100%.';
    }
    if ($('printGridNote')) $('printGridNote').textContent = L.per;
    var warn = $('gridWarn');
    if (warn) {
      var w0 = selectedWorker() || S.workers[0] || null;
      var small = false;
      if (w0 && L.custom) {
        var P = dotsPlan(w0);
        var qrBad = P.hasQr && P.module < (P.hasBars ? 2 : 3);
        var barBad = P.hasBars && P.barMod < 2;
        small = qrBad || barBad || Math.min(L.cellW, L.cellH) < 20;
      } else if (w0) {
        small = Math.min(L.cellW, L.cellH) < 25;
      }
      warn.hidden = !small;
      warn.textContent = small ? 'اللزقة صغيرة أوي — الـQR أو الباركود ممكن ميتقراش. قلّل عدد اللزقات في الورقة أو كبّر مقاس اللزقة.' : '';
    }
    var unit = $('unitWord');
    if (unit) unit.textContent = L.custom ? 'لزقة' : 'صفحة';
    syncPageSize();
    renderPages();
  }

  function setPage(page) {
    var to = page === 'custom' ? 'custom' : 'a4';
    if (to !== S.page) {
      if (to === 'custom') { S.perA4 = S.per; S.per = S.perL || 1; }
      else { S.perL = S.per; S.per = S.perA4 || 20; }
    }
    S.page = to;
    save();
    renderGrid();
    renderPreview();
  }

  function setPageSize(w, h) {
    S.pw_mm = mmNum(w, 20, 104, S.pw_mm);
    S.ph_mm = mmNum(h, 10, 200, S.ph_mm);
    save();
    renderGrid();
    renderPreview();
  }

  function setPer(n) {
    S.per = clampInt(n, 1, 200, S.per);
    save();
    renderGrid();
    renderPreview();
  }

  function fillPrintSheets(list) {
    var html = '';
    list.forEach(function (j) {
      for (var p = 0; p < j.pages; p++) html += sheetHTML(j.w);
    });
    $('printArea').innerHTML = html;
    return !!html;
  }

  function syncPageSize() {
    var L = layout();
    var st = $('printPageStyle');
    if (!st) {
      st = document.createElement('style');
      st.id = 'printPageStyle';
      document.head.appendChild(st);
    }
    st.textContent = '@page{size:' + L.pageW + 'mm ' + L.pageH + 'mm;margin:0}';
  }

  function printList(list) {
    if (!list.length) { alert('حدّد عدد اللزقات أو الصفحات المطلوبة للعامل'); return; }
    syncPageSize();
    fillPrintSheets(list);
    window.print();
  }

  /* ---- ZPL (Zebra) ---- */
  function zplEscape(s) {
    return String(s == null ? '' : s).replace(/[\^~]/g, '').replace(/[\r\n]+/g, ' ').trim();
  }

  function logoGfa(logo, tw, th) {
    var cv = document.createElement('canvas');
    cv.width = tw; cv.height = th;
    var cx2 = cv.getContext('2d');
    cx2.fillStyle = '#fff';
    cx2.fillRect(0, 0, tw, th);
    cx2.imageSmoothingEnabled = true;
    cx2.drawImage(logo, 0, 0, tw, th);
    var px = cx2.getImageData(0, 0, tw, th).data;
    var bpr = Math.ceil(tw / 8);
    var hex = '';
    for (var yy = 0; yy < th; yy++) {
      for (var b = 0; b < bpr; b++) {
        var val = 0;
        for (var bit = 0; bit < 8; bit++) {
          var x = b * 8 + bit;
          if (x < tw) {
            var i = (yy * tw + x) * 4;
            var lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
            if (lum < 150) val |= (0x80 >> bit);
          }
        }
        hex += (val < 16 ? '0' : '') + val.toString(16).toUpperCase();
      }
    }
    return { bpr: bpr, total: bpr * th, hex: hex };
  }

  function zplCell(w, logo, P, ox, oy, out) {
    var y = P.y0 + oy;
    if (S.showLogo && logo) {
      var lw = Math.min(Math.round(P.availW * 0.42), Math.round(logo.width * (P.logoH / logo.height)));
      var lh = Math.round(lw * logo.height / logo.width);
      if (lh > P.logoH) { lh = P.logoH; lw = Math.round(lh * logo.width / logo.height); }
      var g = logoGfa(logo, lw, lh);
      out.push('^FO' + (ox + P.cx - Math.round(lw / 2)) + ',' + (y + Math.round((P.logoH - lh) / 2)) +
        '^GFA,' + g.total + ',' + g.total + ',' + g.bpr + ',' + g.hex + '^FS');
    }
    if (S.showLogo) y += P.logoH + P.gap;

    if (P.hasQr) {
      var mag = Math.max(1, Math.min(10, P.module));
      var side = mag * (P.qr.getModuleCount() + 8);
      var x0 = ox + P.cx - Math.round(side / 2);
      out.push('^FO' + (x0 + mag * 4) + ',' + (y + mag * 4) + '^BQN,2,' + mag +
        '^FDQA,' + zplEscape(w.name) + '^FS');
      y += P.symH + P.gap;
    }

    if (P.hasBars) {
      var bx = ox + P.cx - Math.round(P.barMod * P.bits.length / 2);
      var bw = Math.max(1, Math.min(10, P.barMod));
      out.push('^FO' + bx + ',' + y + '^BCN,' + P.barsH + ',' + bw + ',N,N,N^FD' + zplEscape(w.code || '') + '^FS');
      y += P.barsH + P.gap;
    }

    P.lines.forEach(function (l) {
      var txt = l.kind === 'code' ? (w.code || '') : l.kind === 'name' ? (w.name || '') : todayStr(S.dateFmt);
      var fs = Math.max(10, l.size);
      out.push('^FO' + ox + ',' + y + '^A0N,' + fs + ',' + fs + '^FB' + P.W + ',1,0,C^FD' + zplEscape(txt) + '^FS');
      y += l.size + 2;
    });
  }

  function zplForWorker(w, logo) {
    var P = dotsPlan(w);
    var L = layout();
    var out = ['^XA', '^CI28', '^PW' + Math.round(L.pageW * DPM), '^LL' + Math.round(L.pageH * DPM), '^LH0,0'];
    for (var i = 0; i < L.per; i++) {
      var c = i % L.cols, r = Math.floor(i / L.cols);
      var ox = Math.round((L.mx + c * (L.cellW + L.gap)) * DPM);
      var oy = Math.round((L.my + r * (L.cellH + L.gap)) * DPM);
      zplCell(w, logo, P, ox, oy, out);
    }
    out.push('^XZ');
    return out.join('\n');
  }

  function downloadZpl() {
    var list = jobs();
    if (!list.length) { alert('حدّد عدد اللزقات المطلوبة للعامل'); return; }
    if (!logoImg) { loadLogo().then(downloadZpl); return; }
    var parts = [];
    list.forEach(function (j) {
      for (var p = 0; p < j.pages; p++) parts.push(zplForWorker(j.w, logoImg));
    });
    var blob = new Blob([parts.join('\n')], { type: 'text/plain;charset=utf-8' });
    var d = new Date();
    var stamp = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'qrcode-workers-' + stamp + '.zpl';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---- label image for the PDF (300 dpi, drawn in mm) ---- */
  var logoImg = null, logoLightImg = null, haloLightImg = null, haloDarkImg = null;

  function loadLogo() {
    if (logoImg) return Promise.resolve(logoImg);
    return new Promise(function (res) {
      var img = new Image(), lite = new Image(), hl = new Image(), hd = new Image(), left = 4;
      function fin() {
        left--;
        if (left > 0) return;
        logoImg = img;
        logoLightImg = lite.naturalWidth ? lite : null;
        haloLightImg = hl.naturalWidth ? hl : null;
        haloDarkImg = hd.naturalWidth ? hd : null;
        res(img);
      }
      img.onload = fin; img.onerror = fin;
      lite.onload = fin; lite.onerror = fin;
      hl.onload = fin; hl.onerror = fin;
      hd.onload = fin; hd.onerror = fin;
      img.src = 'assets/logo-emblem.png';
      lite.src = 'assets/logo-emblem-light.png';
      hl.src = 'assets/logo-halo-light.png';
      hd.src = 'assets/logo-halo-dark.png';
    });
  }

  /* ---- طابعة Zebra ZD220: 203 dpi = 8 نقط في المليمتر ---- */
  var DPM = 8;

  function dotsPlan(w) {
    var L = layout();
    var W = Math.round(L.cellW * DPM), H = Math.round(L.cellH * DPM);
    var padX = Math.max(4, Math.round(W * 0.04));
    var padY = Math.max(3, Math.round(H * 0.03));
    var gap = Math.max(2, Math.round(H * 0.025));
    var availW = W - 2 * padX;
    var hasQr = !!S.showQr, hasBars = !!S.showC128;

    var lines = [];
    if (hasBars && S.showCode) lines.push({ kind: 'code', size: Math.max(12, Math.round(H * 0.10)) });
    if (S.showName) lines.push({ kind: 'name', size: Math.max(12, Math.round(H * 0.11)) });
    if (S.showDate) lines.push({ kind: 'date', size: Math.max(11, Math.round(H * 0.085)) });
    var textH = lines.reduce(function (acc, l) { return acc + l.size + 2; }, 0) + (lines.length ? gap : 0);

    var logoH = (S.showLogo && !ornOn()) ? Math.max(6, Math.round(H * 0.15)) : 0;
    var nSym = (hasQr ? 1 : 0) + (hasBars ? 1 : 0);
    var availSym = H - 2 * padY - textH - (logoH ? logoH + gap : 0) - nSym * gap;

    var qr = null, module = 0, bits = null, barMod = 0, symH = 0, barsH = 0, symW = 0;
    var qrSide = 0, barsWant = 0;
    if (hasQr && hasBars) { qrSide = Math.floor(availSym * 0.58); barsWant = Math.max(18, Math.floor(availSym * 0.32)); }
    else if (hasQr) qrSide = availSym;
    else if (hasBars) barsWant = Math.max(20, Math.min(availSym, Math.round(H * 0.30)));

    if (hasQr) {
      qr = qrData(w.name || '');
      var qrModules = qr.getModuleCount() + 8;
      module = Math.max(2, Math.floor(Math.min(availW, qrSide) / qrModules));
      while (module > 2 && module * qrModules > qrSide) module--;
      symW = Math.max(symW, module * qrModules);
      symH = module * qrModules;
    }
    if (hasBars) {
      bits = Code128.bits(w.code || 'W-000');
      barMod = Math.max(2, Math.floor(availW / bits.length));
      while (barMod > 2 && barMod * bits.length > availW) barMod--;
      symW = Math.max(symW, barMod * bits.length);
      barsH = barsWant;
    }

    function total() {
      var t = textH + (logoH ? logoH + gap : 0) + nSym * gap;
      if (hasQr) t += symH;
      if (hasBars) t += barsH;
      return t;
    }
    var maxH = H - 2 * padY;
    var guard = 0;
    while (total() > maxH && guard++ < 400) {
      if (hasBars && barsH > 14) barsH -= 2;
      else if (hasQr && module > 2) { module--; symH = module * (qr.getModuleCount() + 8); }
      else if (S.showLogo && logoH > 6) logoH -= 2;
      else if (lines.length > 1 && lines[lines.length - 1].size > 10) lines[lines.length - 1].size -= 1;
      else break;
      textH = lines.reduce(function (acc, l) { return acc + l.size + 2; }, 0) + (lines.length ? gap : 0);
    }

    return {
      W: W, H: H, padX: padX, padY: padY, gap: gap, availW: availW,
      lines: lines, textH: textH, logoH: logoH,
      hasQr: hasQr, hasBars: hasBars,
      symW: symW, symH: symH, barsH: barsH, module: module, barMod: barMod, bits: bits, qr: qr,
      total: total(), y0: Math.max(padY, Math.round((H - total()) / 2)), cx: Math.round(W / 2)
    };
  }

  function labelDots(w, logo) {
    var P = dotsPlan(w);
    var c = document.createElement('canvas');
    c.width = P.W; c.height = P.H;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, P.W, P.H);
    ctx.imageSmoothingEnabled = false;
    var y = P.y0;

    if (P.logoH > 0 && logo) {
      var lw = Math.min(Math.round(P.availW * 0.42), Math.round(logo.width * (P.logoH / logo.height)));
      var lh = Math.round(lw * logo.height / logo.width);
      if (lh > P.logoH) { lh = P.logoH; lw = Math.round(lh * logo.width / logo.height); }
      ctx.drawImage(logo, P.cx - Math.round(lw / 2), y + Math.round((P.logoH - lh) / 2), lw, lh);
    }
    if (P.logoH > 0) y += P.logoH + P.gap;

    if (P.hasQr && ornOn()) {
      var side = Math.min(P.symH, P.availW);
      ctx.save();
      ctx.translate(P.cx - side / 2, y);
      ctx.scale(side / 1000, side / 1000);
      ornCanvas(ctx, w.name, logo);
      ctx.restore();
      y += P.symH + P.gap;
    } else if (P.hasQr) {
      var n = P.qr.getModuleCount(), quiet = 4;
      var x0 = P.cx - Math.round(P.symH / 2);
      ctx.fillStyle = '#000';
      for (var r = 0; r < n; r++) {
        for (var c2 = 0; c2 < n; c2++) {
          if (P.qr.isDark(r, c2)) {
            ctx.fillRect(x0 + (c2 + quiet) * P.module, y + (r + quiet) * P.module, P.module, P.module);
          }
        }
      }
      y += P.symH + P.gap;
    }

    if (P.hasBars) {
      var bx = P.cx - Math.round(P.barMod * P.bits.length / 2);
      ctx.fillStyle = '#000';
      for (var i = 0; i < P.bits.length; i++) {
        if (P.bits[i] === '1') ctx.fillRect(bx + i * P.barMod, y, P.barMod, P.barsH);
      }
      y += P.barsH + P.gap;
    }

    P.lines.forEach(function (l) {
      ctx.fillStyle = l.kind === 'date' ? '#333' : '#111';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var txt = l.kind === 'code' ? (w.code || '') : l.kind === 'name' ? (w.name || '') : todayStr(S.dateFmt);
      var size = l.size;
      var weight = l.kind === 'date' ? '500' : '700';
      ctx.font = weight + ' ' + size + 'px Tajawal, sans-serif';
      while (ctx.measureText(txt).width > P.availW && size > 10) {
        size -= 1;
        ctx.font = weight + ' ' + size + 'px Tajawal, sans-serif';
      }
      while (ctx.measureText(txt).width > P.availW && txt.length > 2) txt = txt.slice(0, -1);
      ctx.fillText(txt, P.cx, y + l.size / 2);
      y += l.size + 2;
    });
    return c;
  }

  /* ---- A4: رسم بالمليمتر على 300 dpi ---- */
  function labelCanvas(w, logo) {
    if (pageIsCustom()) return labelDots(w, logo);
    var L = layout();
    var c = document.createElement('canvas');
    c.width = Math.max(80, Math.round(L.cellW * PXMM));
    c.height = Math.max(80, Math.round(L.cellH * PXMM));
    var ctx = c.getContext('2d');
    ctx.setTransform(PXMM, 0, 0, PXMM, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.cellW, L.cellH);
    var cx = L.cellW / 2;

    var blocks = [];
    if (L.logoRow) blocks.push(['logo', L.logoH]);
    if (S.showQr) blocks.push(['gap', L.gapLbl], ['qr', L.qr]);
    if (S.showC128) blocks.push(['gap', L.gapLbl], ['bars', L.barsH]);
    if (S.showC128 && S.showCode) blocks.push(['gap', L.gapLbl * 0.8], ['code', L.codeFs * 1.2]);
    if (S.showName) blocks.push(['gap', L.gapLbl * 0.8], ['name', L.nameFs * 1.25]);
    if (S.showDate) blocks.push(['gap', L.gapLbl * 0.7], ['date', L.dateFs * 1.15]);

    var total = blocks.reduce(function (acc, b) { return acc + b[1]; }, 0);
    var avail = Math.max(2, L.cellH - 0.6 - 2 * (L.gut || 0));
    var k = total > avail ? avail / total : 1;
    if (k < 1) {
      blocks = blocks.map(function (b) { return [b[0], b[1] * k]; });
      total = blocks.reduce(function (acc, b) { return acc + b[1]; }, 0);
    }
    var y = Math.max(0.4, (L.cellH - total) / 2);

    blocks.forEach(function (b) {
      var kind = b[0], h = b[1];
      if (kind === 'logo') {
        if (logo) {
          var lw = Math.min(L.cellW - 1.6, L.logo * logo.width / logo.height);
          var lh = lw * logo.height / logo.width;
          if (lh > h) { lh = h; lw = lh * logo.width / logo.height; }
          ctx.drawImage(logo, cx - lw / 2, y + (h - lh) / 2, lw, lh);
        }
      } else if (kind === 'qr' && ornOn()) {
        ctx.save();
        ctx.translate(cx - h / 2, y);
        ctx.scale(h / 1000, h / 1000);
        ornCanvas(ctx, w.name, logo);
        ctx.restore();
      } else if (kind === 'qr') {
        var qr = qrData(w.name), n = qr.getModuleCount(), quiet = 3;
        var tot = n + quiet * 2, m = h / tot;
        var x0 = cx - h / 2;
        ctx.fillStyle = '#000';
        for (var r = 0; r < n; r++) {
          for (var c2 = 0; c2 < n; c2++) {
            if (qr.isDark(r, c2)) {
              ctx.fillRect(x0 + (c2 + quiet) * m, y + (r + quiet) * m, m + 0.02, m + 0.02);
            }
          }
        }
      } else if (kind === 'bars') {
        var bits = Code128.bits(w.code || 'W-000');
        var bwAll = Math.min(L.barsW, L.cellW - 1.2);
        var bw = bwAll / bits.length, bx = cx - bwAll / 2;
        ctx.fillStyle = '#000';
        for (var i = 0; i < bits.length; i++) {
          if (bits[i] === '1') ctx.fillRect(bx + i * bw, y, bw + 0.02, h);
        }
      } else if (kind === 'code') {
        ctx.fillStyle = '#111';
        ctx.font = '700 ' + (L.codeFs * k).toFixed(2) + 'px Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(w.code || '', cx, y + h / 2);
      } else if (kind === 'name') {
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var maxW = L.cellW - 2, size = L.nameFs * k, txt = w.name || '';
        ctx.font = '700 ' + size.toFixed(2) + 'px Tajawal, sans-serif';
        while (ctx.measureText(txt).width > maxW && size > 1.7) {
          size -= 0.1;
          ctx.font = '700 ' + size.toFixed(2) + 'px Tajawal, sans-serif';
        }
        while (ctx.measureText(txt).width > maxW && txt.length > 2) txt = txt.slice(0, -1);
        ctx.fillText(txt, cx, y + h / 2);
      } else if (kind === 'date') {
        ctx.fillStyle = '#333';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 ' + (L.dateFs * k).toFixed(2) + 'px Tajawal, sans-serif';
        ctx.fillText(todayStr(S.dateFmt), cx, y + h / 2);
      }
      y += h;
    });
    return c;
  }

  function drawPage(doc, w, data) {
    var L = layout();
    for (var i = 0; i < L.per; i++) {
      var c = i % L.cols, r = Math.floor(i / L.cols);
      var x = L.mx + c * (L.cellW + L.gap), y = L.my + r * (L.cellH + L.gap);
      doc.addImage(data, 'PNG', x, y, L.cellW, L.cellH, 'lab-' + w.id, 'FAST');
    }
    if (L.per > 1) {
      doc.setDrawColor(200);
      doc.setLineWidth(0.15);
      doc.setLineDashPattern([1, 1], 0);
      for (var k = 1; k < L.cols; k++) {
        var gx = L.mx + k * L.cellW + (k - 1) * L.gap + L.gap / 2;
        doc.line(gx, 0, gx, L.pageH);
      }
      for (var m2 = 1; m2 < L.rows; m2++) {
        var gy = L.my + m2 * L.cellH + (m2 - 1) * L.gap + L.gap / 2;
        doc.line(0, gy, L.pageW, gy);
      }
      doc.setLineDashPattern([], 0);
    }
  }

  function buildPdf(list) {
    var Ctor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    var L = layout();
    var fmt = L.custom ? [L.pageW, L.pageH] : 'a4';
    var ori = L.custom ? (L.pageW > L.pageH ? 'landscape' : 'portrait') : 'portrait';
    var doc = new Ctor({ unit: 'mm', format: fmt, orientation: ori, compress: true });
    var first = true;
    list.forEach(function (j) {
      var data = labelCanvas(j.w, logoImg).toDataURL('image/png');
      for (var p = 0; p < j.pages; p++) {
        if (!first) doc.addPage(fmt, ori);
        first = false;
        drawPage(doc, j.w, data);
      }
    });
    return doc;
  }

  function pdfName(list) {
    var d = new Date();
    var stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var who = list.length === 1 ? (list[0].w.code || 'worker').replace(/[^A-Za-z0-9-]/g, '') : 'workers-' + list.length;
    return 'lazqat-' + who + '-' + stamp + '.pdf';
  }

  function sharePdf() {
    var list = jobs();
    if (!list.length) { alert('حدّد صفحة واحدة على الأقل للعامل'); return; }
    if (!logoImg) { loadLogo().then(sharePdf); return; }
    var doc = buildPdf(list);
    var name = pdfName(list);
    try {
      var blob = doc.output('blob');
      var file = new File([blob], name, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'QR CODE العمال', text: name }).catch(function (e) {
          if (!e || e.name !== 'AbortError') doc.save(name);
        });
        return;
      }
    } catch (e) { /* fall through to download */ }
    doc.save(name);
  }

  function downloadPdf() {
    var list = jobs();
    if (!list.length) { alert('حدّد صفحة واحدة على الأقل للعامل'); return; }
    loadLogo().then(function () {
      var doc = buildPdf(list);
      doc.save(pdfName(list));
    });
  }

  function printCodes() {
    var rows = S.workers.map(function (w) {
      return '<tr><td>' + esc(w.code) + '</td><td>' + esc(w.name) + '</td><td>' + esc(w.dept) + '</td></tr>';
    }).join('');
    $('printArea').innerHTML = '<div class="codes-print"><h3>أكواد العمال — التوحيد إيجيبت</h3>' +
      '<table><thead><tr><th>الكود</th><th>اسم العامل</th><th>القسم</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>';
    window.print();
  }

  /* ---------- scan ---------- */
  var stream = null, detector = null, scanTimer = null, lastVal = '', lastAt = 0;

  function scanMsg(t) { $('scanMsg').textContent = t; }

  function findWorker(v) {
    var t = norm(v).toLowerCase();
    var byCode = S.workers.filter(function (w) { return norm(w.code).toLowerCase() === t; })[0];
    if (byCode) return byCode;
    return S.workers.filter(function (w) { return norm(w.name) === norm(v); })[0] || null;
  }

  function showResult(w, raw) {
    var el = $('resultCard');
    el.hidden = false;
    if (w) {
      el.innerHTML =
        (w.photo ? '<img class="ava" src="' + w.photo + '" alt="">'
                 : '<div class="ava">' + esc((w.name || '؟').slice(0, 1)) + '</div>') +
        '<div class="who"><div class="nm">' + esc(w.name) + '</div>' +
        '<div class="sub">' + esc(w.dept || 'من غير قسم') + '</div>' +
        '<span class="badge">' + esc(w.code) + '</span></div>';
    } else {
      el.innerHTML = '<div class="ava">؟</div><div class="who">' +
        '<div class="nm">كود مش في القائمة</div>' +
        '<div class="sub">' + esc(raw) + '</div>' +
        '<span class="badge warn">مش معروف</span></div>';
    }
  }

  function addHist(w, raw) {
    S.hist.unshift({ id: w ? w.id : null, name: w ? w.name : raw, code: w ? w.code : '', ts: Date.now() });
    S.hist = S.hist.slice(0, 12);
    save();
    renderHist();
  }

  function timeAgo(ts) {
    var d = Math.floor((Date.now() - ts) / 1000);
    if (d < 60) return 'دلوقتي';
    if (d < 3600) return 'من ' + Math.floor(d / 60) + ' دقيقة';
    if (d < 86400) return 'من ' + Math.floor(d / 3600) + ' ساعة';
    return Math.floor(d / 86400) + ' يوم';
  }

  function renderHist() {
    var box = $('histList');
    if (!S.hist.length) { box.innerHTML = '<div class="empty">مفيش سكانات لسه</div>'; return; }
    box.innerHTML = S.hist.map(function (h) {
      var w = S.workers.filter(function (x) { return x.id === h.id; })[0];
      return '<div class="hitem">' +
        (w && w.photo ? '<img src="' + w.photo + '" alt="">' : '') +
        '<span class="h-name">' + esc(h.name) + (h.code ? ' <span class="muted">' + esc(h.code) + '</span>' : '') + '</span>' +
        '<span class="h-time">' + timeAgo(h.ts) + '</span></div>';
    }).join('');
  }

  function handleScan(raw) {
    var val = norm(raw);
    if (!val) return;
    var now = Date.now();
    if (val === lastVal && now - lastAt < 2500) return;
    lastVal = val; lastAt = now;
    var w = findWorker(val);
    showResult(w, val);
    addHist(w, val);
    if (navigator.vibrate) navigator.vibrate(w ? 50 : [40, 60, 40]);
  }

  function scanLoop() {
    if (!detector || !stream) return;
    scanTimer = setTimeout(function () {
      var video = $('video');
      if (!video || video.readyState < 2) { scanLoop(); return; }
      detector.detect(video).then(function (codes) {
        if (codes && codes.length) handleScan(codes[0].rawValue);
      }).catch(function () {}).then(scanLoop);
    }, 320);
  }

  function stopScan() {
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
    if (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    var v = $('video');
    if (v) v.srcObject = null;
    $('scannerBox').classList.remove('on');
    $('btnScan').textContent = 'ابدأ السكان';
  }

  function startScan() {
    if (!('BarcodeDetector' in window)) {
      scanMsg('المتصفح ده مش بيدعم السكان المباشر. افتح التطبيق في Chrome على أندرويد.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      scanMsg('محتاج تفتح التطبيق على لينك https عشان الكاميرا تشتغل.');
      return;
    }
    var wanted = ['qr_code', 'code_128'];
    var ready = (BarcodeDetector.getSupportedFormats ? BarcodeDetector.getSupportedFormats() : Promise.resolve(wanted));
    Promise.resolve(ready).then(function (fmts) {
      var formats = wanted.filter(function (f) { return fmts.indexOf(f) >= 0; });
      if (!formats.length) throw new Error('مفيش قراءة QR أو باركود خطي في المتصفح ده');
      detector = new BarcodeDetector({ formats: formats });
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } }, audio: false
      });
    }).then(function (s) {
      stream = s;
      var v = $('video');
      v.srcObject = s;
      return v.play();
    }).then(function () {
      $('scannerBox').classList.add('on');
      $('btnScan').textContent = 'وقف السكان';
      scanMsg('حط اللزقة جوه المربع — الاسم هيظهر على طول.');
      scanLoop();
    }).catch(function (e) {
      scanMsg('مش قادر أفتح الكاميرا: ' + (e && e.message ? e.message : e));
      stopScan();
    });
  }

  /* ---------- backup ---------- */
  function backup() {
    var d = new Date();
    var name = 'lazqat-workers-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0') + '.json';
    var blob = new Blob([JSON.stringify({ app: 'twh-labels', version: 1, workers: S.workers }, null, 2)],
      { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function restore(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(fr.result);
        var list = Array.isArray(data) ? data : data.workers;
        if (!Array.isArray(list)) throw new Error('الملف مش نسخة من التطبيق ده');
        S.workers = list.map(function (w) {
          return { id: w.id || uid(), name: w.name || '', code: w.code || '', dept: w.dept || '', photo: w.photo || null };
        });
        S.selected = S.workers.length ? S.workers[0].id : null;
        save(); refreshAll();
        alert('تم استرجاع ' + S.workers.length + ' عامل');
      } catch (e) {
        alert('مش عارف أقرا الملف: ' + e.message);
      }
    };
    fr.readAsText(file);
  }

  /* ---------- photo ---------- */
  function pickPhoto(w) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var size = 240 / Math.max(img.width, img.height);
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * size));
          c.height = Math.max(1, Math.round(img.height * size));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          w.photo = c.toDataURL('image/jpeg', 0.82);
          save(); refreshAll();
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    inp.click();
  }

  /* ---------- events ---------- */
  $('chips').addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    S.selected = b.getAttribute('data-id');
    save(); renderChips(); renderPreview();
  });

  $('btnPdf').addEventListener('click', downloadPdf);
  $('btnShare').addEventListener('click', sharePdf);
  $('btnBrowserPrint').addEventListener('click', function () { printList(jobs()); });
  $('btnPagesOne').addEventListener('click', function () {
    S.workers.forEach(function (w) { S.pages[w.id] = 1; });
    save(); renderPages();
  });
  $('btnPagesZero').addEventListener('click', function () {
    S.pages = {}; save(); renderPages();
  });
  $('printRows').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var row = b.closest('.prow');
    var id = row.getAttribute('data-id');
    setPageCount(id, pageCount(id) + (b.getAttribute('data-act') === 'plus' ? 1 : -1));
  });
  $('printRows').addEventListener('change', function (e) {
    if (!e.target.classList.contains('pg')) return;
    var row = e.target.closest('.prow');
    setPageCount(row.getAttribute('data-id'), parseInt(e.target.value, 10) || 0);
  });
  $('btnPrintCodes').addEventListener('click', printCodes);

  if ($('segPer')) $('segPer').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-per]');
    if (b) setPer(parseInt(b.getAttribute('data-per'), 10));
  });
  $('segMode').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-page]');
    if (b) setPage(b.getAttribute('data-page'));
  });
  $('inW').addEventListener('input', function () { setPageSize(this.value, S.ph_mm); });
  $('inH').addEventListener('input', function () { setPageSize(S.pw_mm, this.value); });
  $('segDpi').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-dpi]');
    if (!b) return;
    S.dpi = b.getAttribute('data-dpi') === '300' ? 300 : 203;
    save();
    renderGrid();
  });
  $('btnZpl').addEventListener('click', downloadZpl);


  $('btnScan').addEventListener('click', function () {
    if (stream) stopScan(); else startScan();
  });

  $('btnClearHist').addEventListener('click', function () {
    S.hist = []; save(); renderHist(); $('resultCard').hidden = true;
  });

  $('btnAdd').addEventListener('click', addWorker);
  $('newName').addEventListener('keydown', function (e) { if (e.key === 'Enter') addWorker(); });

  function addWorker() {
    var inp = $('newName'), name = norm(inp.value);
    if (!name) { inp.focus(); return; }
    var w = { id: uid(), name: name, code: nextCode(), dept: '', photo: null };
    S.workers.push(w);
    S.selected = w.id;
    inp.value = '';
    save(); refreshAll();
  }

  $('workerList').addEventListener('input', function (e) {
    var row = e.target.closest('.wrow');
    if (!row) return;
    var w = S.workers.filter(function (x) { return x.id === row.getAttribute('data-id'); })[0];
    if (!w) return;
    if (e.target.classList.contains('name-in')) w.name = e.target.value;
    else if (e.target.classList.contains('code-in')) w.code = e.target.value.toUpperCase();
    else if (e.target.classList.contains('dept-in')) w.dept = e.target.value;
    save();
    renderChips(); renderCodes(); renderHist();
    if (w.id === S.selected) { renderPreview(); }
  });

  $('workerList').addEventListener('change', function (e) {
    var row = e.target.closest('.wrow');
    if (row && e.target.classList.contains('code-in')) {
      var w = S.workers.filter(function (x) { return x.id === row.getAttribute('data-id'); })[0];
      if (w) { w.code = norm(w.code).toUpperCase() || nextCode(); e.target.value = w.code; save(); refreshAll(); }
    }
  });

  $('workerList').addEventListener('click', function (e) {
    var row = e.target.closest('.wrow');
    if (!row) return;
    var w = S.workers.filter(function (x) { return x.id === row.getAttribute('data-id'); })[0];
    if (!w) return;
    var act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.getAttribute('data-act') === 'photo') pickPhoto(w);
    if (act.getAttribute('data-act') === 'del') {
      if (!confirm('أحذف ' + w.name + '؟')) return;
      S.workers = S.workers.filter(function (x) { return x.id !== w.id; });
      if (S.selected === w.id) S.selected = S.workers.length ? S.workers[0].id : null;
      save(); refreshAll();
    }
  });

  /* ---------- خيارات اللي يظهر على اللزقة ---------- */
  function bindToggle(id, key) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('change', function () {
      S[key] = this.checked;
      if (!S.showQr && !S.showC128) { S.showQr = true; }
      save();
      refreshAll();
    });
  }
  bindToggle('optQr', 'showQr');
  bindToggle('optC128', 'showC128');
  bindToggle('optCode', 'showCode');
  bindToggle('optLogo', 'showLogo');
  bindToggle('optShowName', 'showName');
  bindToggle('optShowName2', 'showName');
  bindToggle('optDate', 'showDate');
  bindToggle('optDate2', 'showDate');

  if ($('qrStyle')) $('qrStyle').addEventListener('change', function () {
    S.qrStyle = ['classic', 'orn1', 'orn2'].indexOf(this.value) >= 0 ? this.value : 'classic';
    save();
    refreshAll();
  });

  ['dateFmt', 'dateFmt2'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('change', function () {
      S.dateFmt = DATE_FMTS.indexOf(this.value) >= 0 ? this.value : 'dd/mm/yyyy';
      save();
      refreshAll();
    });
  });

  function bindSpacing(id, key) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('input', function () {
      var v = this.value === '' ? null : mmNum(this.value, 0, key === 'gap_mm' ? 12 : 20, 0);
      S[key] = v;
      save();
      renderGrid();
      renderPreview();
    });
  }
  bindSpacing('inMargin', 'mx_mm');
  bindSpacing('inGap', 'gap_mm');

  $('btnBackup').addEventListener('click', backup);
  $('btnRestore').addEventListener('click', function () { $('fileRestore').click(); });
  $('fileRestore').addEventListener('change', function () {
    if (this.files && this.files[0]) restore(this.files[0]);
    this.value = '';
  });

  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
    t.addEventListener('click', function () {
      var id = t.getAttribute('data-screen');
      Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) {
        s.classList.toggle('is-active', s.id === id);
      });
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) {
        x.classList.toggle('is-on', x === t);
      });
      if (id !== 'scScan') stopScan();
      if (id === 'scHome') renderPages();
      if (id === 'scPrint') renderPreview();
      window.scrollTo(0, 0);
    });
  });

  window.addEventListener('resize', fitPrintSheet);
  window.addEventListener('beforeprint', function () { /* printArea already filled */ });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopScan(); });

  if (DEMO) {
    window.__demoScan = handleScan;
    window.__demoState = S;
    window.__demoPdf = function (list) {
      return loadLogo().then(function () { return buildPdf(list || jobs()).output('datauristring'); });
    };
    window.__demoPrint = function (list) { fillPrintSheets(list || jobs()); };
    window.__demoJobs = function () { return jobs(); };
    window.__demoPages = function (obj) { S.pages = obj; save(); renderPages(); };
    window.__demoPer = function (n) { setPer(n); };
    window.__demoMode = function (m) { setPage(m === 'label' || m === 'custom' ? 'custom' : 'a4'); };
    window.__demoLabelSize = function (w, h) { setPage('custom'); setPageSize(w, h); };
    window.__demoZpl = function () { return loadLogo().then(function (lg) {
      var out = [];
      jobs().forEach(function (j) {
        for (var p = 0; p < j.pages; p++) out.push(zplForWorker(j.w, lg));
      });
      return out.join('\n');
    }); };
    window.__demoDate = function (on, fmt) { S.showDate = !!on; if (fmt) S.dateFmt = fmt; refreshAll(); };
    window.__demoShow = function (opts) {
      ['showQr', 'showC128', 'showCode', 'showLogo', 'showName', 'showDate'].forEach(function (k) {
        if (opts && opts[k] !== undefined) S[k] = !!opts[k];
      });
      if (!S.showQr && !S.showC128) S.showQr = true;
      refreshAll();
    };
    window.__demoSpacing = function (m, g) { S.mx_mm = m; S.gap_mm = g; refreshAll(); };
    window.__demoLayout = layout;
    window.__demoTab = function (id) {
      Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) {
        s.classList.toggle('is-active', s.id === id);
      });
      Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) {
        x.classList.toggle('is-on', x.getAttribute('data-screen') === id);
      });
      if (id === 'scPrint') renderPreview();
      if (id === 'scHome') renderPages();
    };
  }

  loadLogo();
  refreshAll();
  setTimeout(fitPrintSheet, 60);
})();
