(function () {
  var PALETTE = ['#0C4A4A', '#E8A33D', '#2A7B76', '#D46A43', '#5A8F76', '#8A6D3B'];
  var NEG_COLOR = '#C4342D';
  var INK = '#1C2B2B';
  var MUTED = '#526363';
  var GRID = '#E5DEC9';
  var AXIS = '#B5AC99';
  var FONT = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

  function setup(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    var rect = canvas.getBoundingClientRect();
    var w = Math.floor(rect.width);
    var h = Math.floor(rect.height);
    if (w <= 0 || h <= 0) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  function isEmpty(labels, values) {
    return !Array.isArray(labels) || !Array.isArray(values) || labels.length === 0 || values.length === 0;
  }

  function drawEmpty(s) {
    s.ctx.fillStyle = MUTED;
    s.ctx.font = '13px ' + FONT;
    s.ctx.textAlign = 'center';
    s.ctx.textBaseline = 'middle';
    s.ctx.fillText('Data tidak tersedia', s.w / 2, s.h / 2);
  }

  function fmtNum(n, decimals) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    var num = Number(n);
    var neg = num < 0;
    var abs = Math.abs(num);
    var d = typeof decimals === 'number' ? decimals : (abs % 1 === 0 ? 0 : (Math.round(abs * 10) === abs * 10 ? 1 : 2));
    var fixed = abs.toFixed(d);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + (parts.length > 1 ? parts[0] + ',' + parts[1] : parts[0]);
  }

  function fmtVal(n, opts) {
    var o = opts || {};
    var base = fmtNum(n, o.decimals);
    var u = o.unit || '';
    if (!u) return base;
    if (u === '%' || u.charAt(0) === ' ') return base + u;
    return base + ' ' + u;
  }

  function trunc18(str) {
    var s = String(str === undefined || str === null ? '' : str);
    return s.length > 18 ? s.slice(0, 17) + '…' : s;
  }

  // Sumbu "nice": langkah dibulatkan ke 1/2/2.5/5/10 x 10^n sehingga label
  // sumbu selalu bilangan bulat (0, 25, 50, 75, 100 — bukan 0, 32, 65, 97).
  function niceAxis(lo, hi, count) {
    var span = (hi - lo) || 1;
    var raw = span / Math.max(1, count || 4);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    var niceLo = Math.floor(lo / step + 1e-9) * step;
    var niceHi = Math.ceil(hi / step - 1e-9) * step;
    if (niceHi <= niceLo) niceHi = niceLo + step;
    var ticks = [];
    for (var v = niceLo; v <= niceHi + step * 1e-6; v += step) {
      ticks.push(Number((Math.round(v / step) * step).toFixed(10)));
    }
    var decimals = (Math.round(step) === step) ? 0 : (Math.round(step * 10) === step * 10 ? 1 : 2);
    return { lo: niceLo, hi: niceHi, step: step, ticks: ticks, decimals: decimals };
  }

  // Kotak putih solid di belakang label nilai garis, agar garis tren tidak
  // memotong glif teks (halo saja tidak cukup pada garis yang menanjak curam).
  function labelBox(ctx, text, x, y, align, below) {
    var wdt = ctx.measureText(text).width;
    var pad = 3;
    var x0 = align === 'left' ? x - pad : align === 'right' ? x - wdt - pad : x - wdt / 2 - pad;
    var y0 = below ? y - 2 : y - 13;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(x0, y0, wdt + pad * 2, 15);
    ctx.restore();
  }

  function haloText(ctx, text, x, y) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function bar(canvas, labels, values, opts) {
    var s = setup(canvas);
    if (!s) return;
    if (isEmpty(labels, values)) { drawEmpty(s); return; }
    var o = opts || {};
    var ctx = s.ctx, w = s.w, h = s.h;
    var n = Math.min(labels.length, values.length);
    var nums = [];
    for (var i = 0; i < n; i++) nums.push(Number(values[i]) || 0);

    var minV = Math.min(0, Math.min.apply(null, nums));
    var maxV = Math.max(0, Math.max.apply(null, nums));
    var hi = maxV > 0 ? maxV * 1.18 : 1;
    var lo = minV < 0 ? minV * 1.30 : 0;
    if (hi === lo) hi = lo + 1;
    var axis = niceAxis(lo, hi, 4);
    lo = axis.lo;
    hi = axis.hi;

    var padL = 52, padR = 14, padT = 26, padB = 30;
    var plotW = Math.max(20, w - padL - padR);
    var plotH = Math.max(20, h - padT - padB);
    var yOf = function (v) { return padT + plotH * (1 - (v - lo) / (hi - lo)); };
    var yZero = yOf(0);

    ctx.font = '10.5px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g < axis.ticks.length; g++) {
      var gv = axis.ticks[g];
      var gy = yOf(gv);
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
      ctx.fillStyle = MUTED;
      ctx.fillText(fmtNum(gv, axis.decimals), padL - 6, gy);
    }

    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.moveTo(padL, yZero);
    ctx.lineTo(w - padR, yZero);
    ctx.stroke();

    var slotW = plotW / n;
    var barW = Math.max(12, Math.min(54, slotW * 0.58));
    var baseColor = o.color || '#0C4A4A';

    for (var j = 0; j < n; j++) {
      var v = nums[j];
      var cx = padL + slotW * (j + 0.5);
      var bx = cx - barW / 2;
      var yVal = yOf(v);
      var top = Math.min(yZero, yVal);
      var bh = Math.max(2, Math.abs(yVal - yZero));

      ctx.fillStyle = v < 0 ? NEG_COLOR : baseColor;
      ctx.fillRect(bx, top, barW, bh);

      ctx.fillStyle = v < 0 ? NEG_COLOR : INK;
      ctx.font = '600 ' + (w < 400 && n > 5 ? '9.5px ' : '11px ') + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = v < 0 ? 'top' : 'bottom';
      var ly = v < 0 ? Math.min(padT + plotH - 2, yVal + 4) : Math.max(12, yVal - 4);
      haloText(ctx, fmtVal(v, o), cx, ly);

      ctx.fillStyle = MUTED;
      ctx.font = (w < 400 && n > 5 ? '10px ' : '11px ') + FONT;
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(labels[j]), cx, h - 6);
    }
  }

  function line(canvas, labels, values, opts) {
    var s = setup(canvas);
    if (!s) return;
    if (isEmpty(labels, values)) { drawEmpty(s); return; }
    var o = opts || {};
    var ctx = s.ctx, w = s.w, h = s.h;
    var n = Math.min(labels.length, values.length);
    var nums = [];
    for (var i = 0; i < n; i++) nums.push(Number(values[i]) || 0);

    var rawMin = Math.min.apply(null, nums);
    var rawMax = Math.max.apply(null, nums);
    var span = rawMax - rawMin || Math.abs(rawMax) * 0.1 || 1;
    var lo = rawMin < 0 ? rawMin - span * 0.28 : Math.max(0, rawMin - span * 0.35);
    var hi = (rawMin < 0 ? Math.max(0, rawMax) : rawMax) + span * 0.30;
    if (hi === lo) hi = lo + 1;
    var axis = niceAxis(lo, hi, 4);
    lo = axis.lo;
    hi = axis.hi;

    var padL = 50, padR = 22, padT = 26, padB = 30;
    var plotW = Math.max(20, w - padL - padR);
    var plotH = Math.max(20, h - padT - padB);
    var yOf = function (v) { return padT + plotH * (1 - (v - lo) / (hi - lo)); };
    // o.xValues: nilai x numerik (mis. tahun observasi) — bila ada, jarak
    // horizontal proporsional dengan selisih nilai, bukan kategorikal rata.
    var xv = (o.xValues && o.xValues.length === n) ? o.xValues.map(Number) : null;
    var xMin = xv ? Math.min.apply(null, xv) : 0;
    var xMax = xv ? Math.max.apply(null, xv) : 1;
    var xOf = function (idx) {
      if (xv) return padL + plotW * ((xv[idx] - xMin) / ((xMax - xMin) || 1));
      return n === 1 ? padL + plotW / 2 : padL + (plotW * idx) / (n - 1);
    };

    ctx.font = '10.5px ' + FONT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (var g = 0; g < axis.ticks.length; g++) {
      var gv = axis.ticks[g];
      var gy = yOf(gv);
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
      ctx.fillStyle = MUTED;
      ctx.fillText(fmtNum(gv, axis.decimals), padL - 6, gy);
    }

    if (lo < 0 && hi > 0) {
      var y0 = yOf(0);
      ctx.strokeStyle = AXIS;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, y0);
      ctx.lineTo(w - padR, y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(w - padR, padT + plotH);
    ctx.stroke();

    var strokeCol = o.color || '#0C4A4A';
    var baseLineY = yOf(Math.max(0, lo));

    if (n > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xOf(0), baseLineY);
      for (var k = 0; k < n; k++) ctx.lineTo(xOf(k), yOf(nums[k]));
      ctx.lineTo(xOf(n - 1), baseLineY);
      ctx.closePath();
      ctx.fillStyle = strokeCol;
      ctx.globalAlpha = 0.11;
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (var m = 0; m < n; m++) {
        var px = xOf(m), py = yOf(nums[m]);
        if (m === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    for (var j = 0; j < n; j++) {
      var v = nums[j];
      var x = xOf(j), y = yOf(v);
      var ptCol = v < 0 ? NEG_COLOR : strokeCol;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ptCol;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = v < 0 ? NEG_COLOR : INK;
      ctx.font = '600 ' + (w < 420 && n > 5 ? '9.5px ' : '11px ') + FONT;
      var align = j === 0 ? 'left' : (j === n - 1 ? 'right' : 'center');
      ctx.textAlign = align;
      var lx = j === 0 ? Math.max(padL + 2, x - 4) : (j === n - 1 ? Math.min(w - 4, x + 4) : x);
      var offset = (w < 420 && n > 5 && j % 2 === 1) ? -21 : -12;
      ctx.textBaseline = v < 0 ? 'top' : 'bottom';
      var ly = v < 0 ? y + 7 : Math.max(14, y + offset);
      labelBox(ctx, fmtVal(v, o), lx, ly, align, v < 0);
      ctx.fillText(fmtVal(v, o), lx, ly);

      ctx.fillStyle = MUTED;
      ctx.font = (w < 400 && n > 5 ? '10px ' : '11px ') + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(labels[j]), x, h - 6);
    }
  }

  function donut(canvas, labels, values, opts) {
    var s = setup(canvas);
    if (!s) return;
    if (isEmpty(labels, values)) { drawEmpty(s); return; }
    var o = opts || {};
    var ctx = s.ctx, w = s.w, h = s.h;
    var n = Math.min(labels.length, values.length);
    var nums = [], total = 0;
    for (var i = 0; i < n; i++) {
      var val = Math.max(0, Number(values[i]) || 0);
      nums.push(val);
      total += val;
    }
    if (total <= 0) { drawEmpty(s); return; }

    var compact = w < 380;
    var cx = compact ? Math.round(w * 0.27) : Math.min(118, Math.round(w * 0.30));
    var cy = Math.round(h / 2);
    var outerR = Math.max(28, Math.min(cx - 12, Math.floor(h * 0.40), 82));
    var innerR = Math.round(outerR * 0.58);

    var start = -Math.PI / 2;
    for (var j = 0; j < n; j++) {
      var slice = (nums[j] / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = PALETTE[j % PALETTE.length];
      ctx.fill();
      ctx.strokeStyle = '#FAF6EF';
      ctx.lineWidth = 2;
      ctx.stroke();
      start += slice;
    }

    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.fillStyle = INK;
    ctx.font = '700 ' + (compact ? '11px ' : '12px ') + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n + ' Wilayah', cx, cy - 6);
    ctx.fillStyle = MUTED;
    ctx.font = '10px ' + FONT;
    ctx.fillText('BPS', cx, cy + 9);

    var legX = cx + outerR + (compact ? 14 : 24);
    var rowH = Math.min(28, Math.max(20, Math.floor((h - 24) / n)));
    var startY = Math.round(cy - ((n - 1) * rowH) / 2);

    for (var k = 0; k < n; k++) {
      var ry = startY + k * rowH;
      ctx.fillStyle = PALETTE[k % PALETTE.length];
      ctx.fillRect(legX, ry - 6, 11, 11);

      ctx.fillStyle = INK;
      ctx.font = (compact ? '11px ' : '12px ') + FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(trunc18(labels[k]), legX + 16, ry);

      ctx.fillStyle = '#0C4A4A';
      ctx.font = '600 ' + (compact ? '11px ' : '12px ') + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(fmtVal(nums[k], o), w - 8, ry);
    }
  }

  function hbar(canvas, labels, values, opts) {
    var s = setup(canvas);
    if (!s) return;
    if (isEmpty(labels, values)) { drawEmpty(s); return; }
    var o = opts || {};
    var ctx = s.ctx, w = s.w, h = s.h;
    var n = Math.min(labels.length, values.length);
    var nums = [];
    for (var i = 0; i < n; i++) nums.push(Number(values[i]) || 0);

    var minV = Math.min(0, Math.min.apply(null, nums));
    var maxV = Math.max(0, Math.max.apply(null, nums));
    var hi = maxV > 0 ? maxV * 1.15 : 1;
    var lo = minV < 0 ? minV * 1.20 : 0;
    if (hi === lo) hi = lo + 1;
    var axis = niceAxis(lo, hi, 4);
    lo = axis.lo;
    hi = axis.hi;

    var padL = Math.min(140, Math.max(108, Math.floor(w * 0.36)));
    var padR = 64, padT = 14, padB = 26;
    var plotW = Math.max(24, w - padL - padR);
    var plotH = Math.max(24, h - padT - padB);
    var xOf = function (v) { return padL + plotW * ((v - lo) / (hi - lo)); };
    var xZero = xOf(0);

    ctx.font = '10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (var g = 0; g < axis.ticks.length; g++) {
      var gv = axis.ticks[g];
      var gx = xOf(gv);
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, padT);
      ctx.lineTo(gx, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = MUTED;
      ctx.fillText(fmtNum(gv, axis.decimals), gx, h - 4);
    }

    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xZero, padT);
    ctx.lineTo(xZero, padT + plotH);
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(w - padR, padT + plotH);
    ctx.stroke();

    var rowH = plotH / n;
    var barH = Math.max(10, Math.min(26, rowH * 0.62));
    var baseColor = o.color || '#0C4A4A';

    for (var j = 0; j < n; j++) {
      var v = nums[j];
      var cy = padT + rowH * (j + 0.5);
      var xv = xOf(v);
      var left = Math.min(xZero, xv);
      var bw = Math.max(2, Math.abs(xv - xZero));

      ctx.fillStyle = v < 0 ? NEG_COLOR : (j === 1 && n <= 4 ? '#E8A33D' : (o.groupBreak && j >= o.groupBreak ? (o.lowColor || baseColor) : baseColor));
      ctx.fillRect(left, cy - barH / 2, bw, barH);

      ctx.fillStyle = INK;
      ctx.font = (w < 400 ? '10.5px ' : '11.5px ') + FONT;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(trunc18(labels[j]), padL - 8, cy);

      ctx.fillStyle = v < 0 ? NEG_COLOR : INK;
      ctx.font = '600 11px ' + FONT;
      ctx.textAlign = v < 0 ? 'right' : 'left';
      haloText(ctx, fmtVal(v, o), v < 0 ? left - 5 : xv + 6, cy);
    }

    // Pemisah antar-kelompok (mis. 4 tertinggi vs 4 terendah): garis putus-putus
    // di batas baris o.groupBreak agar kedua kelompok terbaca terpisah.
    if (o.groupBreak && o.groupBreak > 0 && o.groupBreak < n) {
      var gy = padT + rowH * o.groupBreak;
      ctx.strokeStyle = '#B5AC99';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  window.Charts = {
    bar: bar,
    line: line,
    donut: donut,
    hbar: hbar
  };
})();
