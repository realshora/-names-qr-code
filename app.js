/* QR CODE العمال — التوحيد إيجيبت */
(function () {
  'use strict';

  var LS = 'twh_labels_v1';
  var DEMO = /[?&]demo=1/.test(location.search);

  /* ورقة A4 ومقاساتها بالمليمتر */
  var A4W = 210, A4H = 297, GAP = 3, MX = 8, MY = 9, PXMM = 11.811;
  var REF_W = 46.25, REF_H = 53.4;          /* مقاس اللزقة في شبكة 4×5 */
  var COLS_MIN = 2, COLS_MAX = 6, ROWS_MIN = 2, ROWS_MAX = 8;
  function clampInt(v, min, max, dflt) {
    v = parseInt(v, 10);
    if (isNaN(v)) return dflt;
    return Math.max(min, Math.min(max, v));
  }
  /* مقاس اللزقة والفجوة والخطوط بتتحسب من الشبكة المختارة عشان الورقة تتملي بالظبط */
  function layout() {
    var cols = S.cols, rows = S.rows;
    var lw = (A4W - 2 * MX - (cols - 1) * GAP) / cols;
    var lh = (A4H - 2 * MY - (rows - 1) * GAP) / rows;
    var f = Math.min(lw / REF_W, lh / REF_H);
    return {
      cols: cols, rows: rows, lw: lw, lh: lh, f: f, per: cols * rows,
      qr: Math.min(29 * f, lw - 2.4, lh - 2.4),
      barsW: Math.min(36 * f, lw - 1.6),
      barsH: Math.min(10 * f, lh / 3),
      logo: Math.min(14.82 * f, lw - 3, lh / 4),
      logoH: Math.min(11 * f, lw * 0.9),
      codeFs: Math.max(1.9, 3.2 * f),
      nameFs: Math.max(1.9, 3.8 * f),
      gap: 1.6 * f,
      padY: 0.9 * f, padX: 0.5 * f
    };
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
    return { workers: [], selected: null, fmt: 'qr', showName: false, hist: [], pages: {}, cols: 4, rows: 5 };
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
    st.showName = !!st.showName;
    st.cols = clampInt(st.cols, COLS_MIN, COLS_MAX, 4);
    st.rows = clampInt(st.rows, ROWS_MIN, ROWS_MAX, 5);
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
        cols: S.cols, rows: S.rows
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
  function qrData(text) {
    var qr = qrcode(0, 'Q');
    if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    }
    qr.addData(text, 'Byte');
    qr.make();
    return qr;
  }

  function qrSvg(text) {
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

  function labelHTML(w, fmt, showName) {
    var art = fmt === 'qr' ? qrSvg(w.name) : Code128.svg(w.code || 'W-000');
    return '<div class="label">' +
      '<img class="lg" src="assets/logo-emblem.png" alt="">' +
      '<div class="' + (fmt === 'qr' ? 'qr' : 'bars') + '">' + art + '</div>' +
      (fmt === 'c128' ? '<div class="code">' + esc(w.code) + '</div>' : '') +
      (showName ? '<div class="nm">' + esc(w.name) + '</div>' : '') +
      '</div>';
  }

  function sheetHTML(w) {
    var L = layout();
    var style = 'width:' + A4W + 'mm;height:' + A4H + 'mm;padding:' + MY + 'mm ' + MX + 'mm;' +
      'grid-template-columns:repeat(' + L.cols + ',' + L.lw.toFixed(3) + 'mm);' +
      'grid-template-rows:repeat(' + L.rows + ',' + L.lh.toFixed(3) + 'mm);' +
      'gap:' + GAP + 'mm;' +
      '--qr:' + L.qr.toFixed(2) + 'mm;--logo:' + L.logoH.toFixed(2) + 'mm;' +
      '--barsw:' + L.barsW.toFixed(2) + 'mm;--barsh:' + L.barsH.toFixed(2) + 'mm;' +
      '--codefs:' + L.codeFs.toFixed(2) + 'mm;--nmfs:' + L.nameFs.toFixed(2) + 'mm;' +
      '--lgap:' + L.gap.toFixed(2) + 'mm;--lpad:' + L.padY.toFixed(2) + 'mm ' + L.padX.toFixed(2) + 'mm';
    var html = '<div class="sheet" style="' + style + '">';
    for (var i = 0; i < L.per; i++) html += labelHTML(w, S.fmt, S.showName);
    for (var c = 1; c < L.cols; c++) {
      var x = MX + c * L.lw + (c - 1) * GAP + GAP / 2;
      html += '<i class="cut v" style="left:' + x.toFixed(2) + 'mm"></i>';
    }
    for (var r = 1; r < L.rows; r++) {
      var y = MY + r * L.lh + (r - 1) * GAP + GAP / 2;
      html += '<i class="cut h" style="top:' + y.toFixed(2) + 'mm"></i>';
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

  function renderBig() {
    var w = selectedWorker(), box = $('bigLabel');
    if (!w) { box.innerHTML = '<div class="empty">اختار عامل الأول</div>'; return; }
    box.innerHTML = labelHTML(w, S.fmt, S.showName);
    $('fmtHint').textContent = S.fmt === 'qr'
      ? 'أي موبايل يسكان الـQR ويطلّع اسم العامل بالعربي — من غير أي تطبيق.'
      : 'باركود خطي بيتقرأ بقارئ الباركود في المصنع، والكود (' + w.code + ') هو اللي بيتحوّل لاسم العامل من قائمة الأكواد.';
  }

  function fitSheet() {
    var holder = $('sheetHolder'), sheet = holder.querySelector('.sheet');
    if (!sheet) return;
    var avail = $('sheetScroll').clientWidth - 20;
    var wpx = sheet.offsetWidth || 794;
    var scale = Math.min(1, avail / wpx);
    holder.style.width = wpx + 'px';
    holder.style.transform = 'scale(' + scale + ')';
    holder.style.height = Math.round(sheet.offsetHeight * scale) + 'px';
  }

  function renderSheet() {
    var w = selectedWorker();
    if (!w) { $('sheetHolder').innerHTML = '<div class="empty">اختار عامل الأول</div>'; return; }
    $('sheetHolder').innerHTML = sheetHTML(w);
    fitSheet();
  }

  function renderSeg() {
    Array.prototype.forEach.call($('segFmt').children, function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-fmt') === S.fmt);
    });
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

  function renderAll() {
    renderChips(); renderSeg(); renderBig(); renderSheet();
    renderWorkers(); renderCodes(); renderHist(); renderPages(); renderGrid();
    $('optShowName').checked = S.showName;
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
    $('printFmtLabel').textContent = S.fmt === 'qr' ? 'QR' : 'باركود خطي';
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
    $('pagesTotal').textContent = t ? t + ' صفحة' : 'مفيش صفحات';
  }

  function renderGrid() {
    var L = layout();
    $('colVal').textContent = L.cols;
    $('rowVal').textContent = L.rows;
    $('gridHint').textContent = L.cols + ' × ' + L.rows + ' = ' + L.per + ' لزقة في الصفحة — مقاس اللزقة ' +
      L.lw.toFixed(1) + ' × ' + L.lh.toFixed(1) + ' مم';
    $('sheetTitle').textContent = 'ورقة A4 — ' + L.per + ' لزقة';
    var note = $('printGridNote');
    if (note) note.textContent = L.per;
    $('btnColMinus').disabled = L.cols <= COLS_MIN;
    $('btnColPlus').disabled = L.cols >= COLS_MAX;
    $('btnRowMinus').disabled = L.rows <= ROWS_MIN;
    $('btnRowPlus').disabled = L.rows >= ROWS_MAX;
  }

  function setGrid(cols, rows) {
    S.cols = clampInt(cols, COLS_MIN, COLS_MAX, S.cols);
    S.rows = clampInt(rows, ROWS_MIN, ROWS_MAX, S.rows);
    save();
    renderGrid();
    renderSheet();
    renderPages();
  }

  function fillPrintSheets(list) {
    var html = '';
    list.forEach(function (j) {
      for (var p = 0; p < j.pages; p++) html += sheetHTML(j.w);
    });
    $('printArea').innerHTML = html;
    return !!html;
  }

  function printList(list) {
    if (!list.length) { alert('حدّد صفحة واحدة على الأقل للعامل'); return; }
    fillPrintSheets(list);
    window.print();
  }

  function printSelected() {
    var w = selectedWorker();
    if (!w) { alert('اختار عامل الأول'); return; }
    printList([{ w: w, pages: pageCount(w.id) || 1 }]);
  }

  /* ---- label image for the PDF (300 dpi, drawn in mm) ---- */
  var logoImg = null;

  function loadLogo() {
    if (logoImg) return Promise.resolve(logoImg);
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () { logoImg = img; res(img); };
      img.onerror = function () { res(null); };
      img.src = 'assets/logo-emblem.png';
    });
  }

  function labelCanvas(w, logo) {
    var L = layout();
    var c = document.createElement('canvas');
    c.width = Math.max(80, Math.round(L.lw * PXMM));
    c.height = Math.max(80, Math.round(L.lh * PXMM));
    var ctx = c.getContext('2d');
    ctx.setTransform(PXMM, 0, 0, PXMM, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.lw, L.lh);
    var cx = L.lw / 2;
    var blocks;
    if (S.fmt === 'qr') blocks = [['logo', L.logo], ['gap', L.gap], ['qr', L.qr]];
    else blocks = [['logo', L.logo], ['gap', L.gap], ['bars', L.barsH], ['gap', L.gap * 0.8], ['code', L.codeFs * 1.2]];
    if (S.showName) blocks.push(['gap', L.gap * 0.8], ['name', L.nameFs * 1.25]);
    var total = blocks.reduce(function (acc, b) { return acc + b[1]; }, 0);
    var y = Math.max(0.4, (L.lh - total) / 2);
    blocks.forEach(function (b) {
      var kind = b[0], h = b[1];
      if (kind === 'logo') {
        if (logo) {
          var lw = Math.min(L.lw - 1.6, L.logo * logo.width / logo.height);
          var lh = lw * logo.height / logo.width;
          if (lh > h) { lh = h; lw = lh * logo.width / logo.height; }
          ctx.drawImage(logo, cx - lw / 2, y + (h - lh) / 2, lw, lh);
        }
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
        var bw = L.barsW / bits.length, bx = cx - L.barsW / 2;
        ctx.fillStyle = '#000';
        for (var i = 0; i < bits.length; i++) {
          if (bits[i] === '1') ctx.fillRect(bx + i * bw, y, bw + 0.02, h);
        }
      } else if (kind === 'code') {
        ctx.fillStyle = '#111';
        ctx.font = '700 ' + L.codeFs.toFixed(2) + 'px Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(w.code || '', cx, y + h / 2);
      } else if (kind === 'name') {
        ctx.fillStyle = '#111';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var maxW = L.lw - 2, size = L.nameFs, txt = w.name || '';
        ctx.font = '700 ' + size.toFixed(2) + 'px Tajawal, sans-serif';
        while (ctx.measureText(txt).width > maxW && size > 1.7) {
          size -= 0.1;
          ctx.font = '700 ' + size.toFixed(2) + 'px Tajawal, sans-serif';
        }
        while (ctx.measureText(txt).width > maxW && txt.length > 2) txt = txt.slice(0, -1);
        ctx.fillText(txt, cx, y + h / 2);
      }
      y += h;
    });
    return c;
  }

  function drawPage(doc, w, data) {
    var L = layout();
    for (var r = 0; r < L.rows; r++) {
      for (var c = 0; c < L.cols; c++) {
        var x = MX + c * (L.lw + GAP), y = MY + r * (L.lh + GAP);
        doc.addImage(data, 'PNG', x, y, L.lw, L.lh, 'lab-' + w.id, 'FAST');
      }
    }
    doc.setDrawColor(200);
    doc.setLineWidth(0.15);
    doc.setLineDashPattern([1, 1], 0);
    for (var k = 1; k < L.cols; k++) {
      var gx = MX + k * L.lw + (k - 1) * GAP + GAP / 2;
      doc.line(gx, 0, gx, A4H);
    }
    for (var m = 1; m < L.rows; m++) {
      var gy = MY + m * L.lh + (m - 1) * GAP + GAP / 2;
      doc.line(0, gy, A4W, gy);
    }
    doc.setLineDashPattern([], 0);
  }

  function buildPdf(list) {
    var Ctor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    var doc = new Ctor({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    var first = true;
    list.forEach(function (j) {
      var data = labelCanvas(j.w, logoImg).toDataURL('image/png');
      for (var p = 0; p < j.pages; p++) {
        if (!first) doc.addPage('a4', 'portrait');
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
        save(); renderAll();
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
          save(); renderAll();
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
    save(); renderChips(); renderBig(); renderSheet();
  });

  $('segFmt').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-fmt]');
    if (!b) return;
    S.fmt = b.getAttribute('data-fmt');
    save(); renderSeg(); renderBig(); renderSheet();
  });

  $('btnSheet').addEventListener('click', function () {
    var sc = $('sheetScroll'), hidden = sc.style.display === 'none';
    sc.style.display = hidden ? '' : 'none';
    this.textContent = hidden ? 'إخفاء' : 'عرض';
    if (hidden) fitSheet();
  });

  $('btnPrint').addEventListener('click', printSelected);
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

  $('btnColMinus').addEventListener('click', function () { setGrid(S.cols - 1, S.rows); });
  $('btnColPlus').addEventListener('click', function () { setGrid(S.cols + 1, S.rows); });
  $('btnRowMinus').addEventListener('click', function () { setGrid(S.cols, S.rows - 1); });
  $('btnRowPlus').addEventListener('click', function () { setGrid(S.cols, S.rows + 1); });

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
    save(); renderAll();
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
    if (w.id === S.selected) { renderBig(); renderSheet(); }
  });

  $('workerList').addEventListener('change', function (e) {
    var row = e.target.closest('.wrow');
    if (row && e.target.classList.contains('code-in')) {
      var w = S.workers.filter(function (x) { return x.id === row.getAttribute('data-id'); })[0];
      if (w) { w.code = norm(w.code).toUpperCase() || nextCode(); e.target.value = w.code; save(); renderAll(); }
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
      save(); renderAll();
    }
  });

  $('optShowName').addEventListener('change', function () {
    S.showName = this.checked;
    save(); renderBig(); renderSheet();
  });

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
      if (id === 'scHome') fitSheet();
      window.scrollTo(0, 0);
    });
  });

  window.addEventListener('resize', fitSheet);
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
    window.__demoGrid = function (c, r) { setGrid(c, r); };
    window.__demoLayout = layout;
  }

  loadLogo();
  renderAll();
  setTimeout(fitSheet, 60);
})();
