// NusaData chart helpers: four dependency-free Canvas 2D renderers
// (bar, line, donut, horizontal bar) sharing one scale/format toolkit.
// All drawing happens locally in the browser; no network, no libraries.
(() => {
  const COLORS = ['#0C4A4A', '#E8A33D', '#2A7B76', '#D46A43', '#5A8F76', '#8A6D3B'];
  const RED = '#C4342D';
  const INK = '#1C2B2B';
  const GREY = '#526363';
  const GRIDLINE = '#E5DEC9';
  const AXISCOLOR = '#B5AC99';
  const STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const TEAL = '#0C4A4A';

  // Prepare a canvas for crisp drawing: size the backing store by the
  // device pixel ratio (capped at 2) and return CSS-pixel dimensions.
  function context2d(canvas) {
    if (!canvas || !canvas.getContext) return null;
    const box = canvas.getBoundingClientRect();
    const width = Math.floor(box.width);
    const height = Math.floor(box.height);
    if (width < 1 || height < 1) return null;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  const unusable = (labels, values) =>
    !Array.isArray(labels) || !Array.isArray(values) || !labels.length || !values.length;

  function paintEmpty({ ctx, width, height }) {
    ctx.fillStyle = GREY;
    ctx.font = `13px ${STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Data tidak tersedia', width / 2, height / 2);
  }

  // Indonesian locale formatting by hand: '.' groups thousands, ',' is the
  // decimal separator. Decimals are inferred (0/1/2) unless given.
  function formatNumber(value, decimals) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return '-';
    const num = Number(value);
    const magnitude = Math.abs(num);
    let places = decimals;
    if (typeof places !== 'number') {
      places = Number.isInteger(magnitude) ? 0 : (Math.round(magnitude * 10) === magnitude * 10 ? 1 : 2);
    }
    const [whole, frac] = magnitude.toFixed(places).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (num < 0 ? '-' : '') + grouped + (frac !== undefined ? ',' + frac : '');
  }

  function formatValue(value, opts = {}) {
    const text = formatNumber(value, opts.decimals);
    const unit = opts.unit || '';
    if (!unit) return text;
    return unit === '%' || unit.startsWith(' ') ? text + unit : `${text} ${unit}`;
  }

  const shorten = (label) => {
    const text = String(label ?? '');
    return text.length > 18 ? `${text.slice(0, 17)}…` : text;
  };

  // Round an axis range outward to "nice" steps of 1, 2, 2.5, 5 or 10 times a
  // power of ten, so tick labels stay clean (0, 25, 50, 75, 100 — never
  // 0, 32, 65, 97). Returns bounds, step, tick list and label precision.
  function niceScale(min, max, targetTicks = 4) {
    const span = (max - min) || 1;
    const rough = span / Math.max(1, targetTicks);
    const power = 10 ** Math.floor(Math.log10(rough));
    const unit = rough / power;
    const step = (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * power;
    let low = Math.floor(min / step + 1e-9) * step;
    let high = Math.ceil(max / step - 1e-9) * step;
    if (high <= low) high = low + step;
    const ticks = [];
    for (let v = low; v <= high + step * 1e-6; v += step) {
      ticks.push(Number((Math.round(v / step) * step).toFixed(10)));
    }
    const decimals = Number.isInteger(step) ? 0 : (Number.isInteger(step * 10) ? 1 : 2);
    return { low, high, step, ticks, decimals };
  }

  // Solid near-white plate behind a line-chart value label, so a steep trend
  // line never strikes through the glyphs (a soft halo alone is not enough).
  function plateBehind(ctx, text, x, y, align, below) {
    const textWidth = ctx.measureText(text).width;
    const pad = 3;
    const left = align === 'left' ? x - pad : align === 'right' ? x - textWidth - pad : x - textWidth / 2 - pad;
    const top = below ? y - 2 : y - 13;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(left, top, textWidth + pad * 2, 15);
    ctx.restore();
  }

  // White halo around a value label drawn over a coloured bar.
  function haloed(ctx, text, x, y) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function gridlinesY(ctx, scale, yOf, left, right) {
    ctx.font = `10.5px ${STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of scale.ticks) {
      const y = yOf(tick);
      ctx.strokeStyle = GRIDLINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      ctx.fillStyle = GREY;
      ctx.fillText(formatNumber(tick, scale.decimals), left - 6, y);
    }
  }

  /* ---------------- vertical bars ---------------- */
  function bar(canvas, labels, values, opts = {}) {
    const view = context2d(canvas);
    if (!view) return;
    if (unusable(labels, values)) return paintEmpty(view);
    const { ctx, width: W, height: H } = view;
    const count = Math.min(labels.length, values.length);
    const data = Array.from({ length: count }, (_, i) => Number(values[i]) || 0);

    const loRaw = Math.min(0, ...data);
    const hiRaw = Math.max(0, ...data);
    const scale = niceScale(loRaw < 0 ? loRaw * 1.3 : 0, hiRaw > 0 ? hiRaw * 1.18 : 1);
    const [padL, padR, padT, padB] = [52, 14, 26, 30];
    const plotW = Math.max(20, W - padL - padR);
    const plotH = Math.max(20, H - padT - padB);
    const yOf = (v) => padT + plotH * (1 - (v - scale.low) / (scale.high - scale.low));
    const yZero = yOf(0);

    gridlinesY(ctx, scale, yOf, padL, W - padR);

    ctx.strokeStyle = AXISCOLOR;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.moveTo(padL, yZero);
    ctx.lineTo(W - padR, yZero);
    ctx.stroke();

    const slot = plotW / count;
    const barWidth = Math.max(12, Math.min(54, slot * 0.58));
    const small = W < 400 && count > 5;
    const fill = opts.color || TEAL;

    data.forEach((v, i) => {
      const cx = padL + slot * (i + 0.5);
      const yVal = yOf(v);
      ctx.fillStyle = v < 0 ? RED : fill;
      ctx.fillRect(cx - barWidth / 2, Math.min(yZero, yVal), barWidth, Math.max(2, Math.abs(yVal - yZero)));

      ctx.fillStyle = v < 0 ? RED : INK;
      ctx.font = `600 ${small ? '9.5px' : '11px'} ${STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = v < 0 ? 'top' : 'bottom';
      const labelY = v < 0 ? Math.min(padT + plotH - 2, yVal + 4) : Math.max(12, yVal - 4);
      haloed(ctx, formatValue(v, opts), cx, labelY);

      ctx.fillStyle = GREY;
      ctx.font = `${small ? '10px' : '11px'} ${STACK}`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(labels[i]), cx, H - 6);
    });
  }

  /* ---------------- grouped vertical bars ---------------- */
  // One group per label, one bar per series (legend at top-right).
  // Mirrors bar(): same scale, gridlines and label helpers.
  function groupedBar(canvas, labels, series, opts = {}) {
    const view = context2d(canvas);
    if (!view) return;
    if (!Array.isArray(labels) || !labels.length || !Array.isArray(series) || !series.length) return paintEmpty(view);
    const { ctx, width: W, height: H } = view;
    const count = Math.min(labels.length, ...series.map((s) => (Array.isArray(s.values) ? s.values.length : 0)));
    if (count < 1) return paintEmpty(view);
    const all = [];
    series.forEach((s) => (s.values || []).forEach((v) => { if (Number.isFinite(Number(v))) all.push(Number(v)); }));
    if (!all.length) return paintEmpty(view);

    const loRaw = Math.min(0, ...all);
    const hiRaw = Math.max(0, ...all);
    const scale = niceScale(loRaw < 0 ? loRaw * 1.3 : 0, hiRaw > 0 ? hiRaw * 1.18 : 1);
    const [padL, padR, padT, padB] = [52, 14, 30, 30];
    const plotW = Math.max(20, W - padL - padR);
    const plotH = Math.max(20, H - padT - padB);
    const yOf = (v) => padT + plotH * (1 - (v - scale.low) / (scale.high - scale.low));
    const yZero = yOf(0);

    gridlinesY(ctx, scale, yOf, padL, W - padR);

    ctx.strokeStyle = AXISCOLOR;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.moveTo(padL, yZero);
    ctx.lineTo(W - padR, yZero);
    ctx.stroke();

    // Legend row (top-right, inside the top padding).
    ctx.font = `600 11px ${STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const swatch = 10;
    const gapAfterSwatch = 5;
    const gapBetween = 14;
    const nameWidths = series.map((s) => ctx.measureText(s.name || '').width);
    const legendW = nameWidths.reduce((sum, w, i) => sum + swatch + gapAfterSwatch + w + (i ? gapBetween : 0), 0);
    let lx = Math.max(padL, W - padR - legendW);
    const ly = 12;
    series.forEach((s, si) => {
      ctx.fillStyle = s.color || COLORS[si % COLORS.length];
      ctx.fillRect(lx, ly - swatch / 2, swatch, swatch);
      ctx.fillStyle = INK;
      ctx.fillText(s.name || '', lx + swatch + gapAfterSwatch, ly);
      lx += swatch + gapAfterSwatch + nameWidths[si] + gapBetween;
    });

    const n = series.length;
    const slot = plotW / count;
    const groupW = Math.min(slot * 0.72, n * 48);
    const barW = Math.max(8, (groupW - 4 * (n - 1)) / n);
    // On a narrow canvas the two bars of one group stand ~26px apart while
    // an 11px value label is ~34px wide, so labels of the two series would
    // overwrite each other. Lifting alone cannot fix it (a shorter second
    // bar cancels the lift), so the second series' label goes INSIDE its own
    // bar (dark text on the amber bar) whenever the bar is tall enough.
    const centersClose = (barW + 4) < 40;

    for (let i = 0; i < count; i++) {
      const groupLeft = padL + slot * i + (slot - (barW * n + 4 * (n - 1))) / 2;
      series.forEach((s, si) => {
        const v = Number((s.values || [])[i]);
        if (!Number.isFinite(v)) return;
        const bx = groupLeft + si * (barW + 4);
        const yVal = yOf(v);
        const barH = Math.max(2, Math.abs(yVal - yZero));
        ctx.fillStyle = v < 0 ? RED : (s.color || COLORS[si % COLORS.length]);
        ctx.fillRect(bx, Math.min(yZero, yVal), barW, barH);

        ctx.fillStyle = v < 0 ? RED : INK;
        ctx.font = `600 11px ${STACK}`;
        ctx.textAlign = 'center';
        const inside = centersClose && si === 1 && v >= 0 && barH >= 24;
        ctx.textBaseline = inside ? 'top' : (v < 0 ? 'top' : 'bottom');
        const labelY = inside
          ? yVal + 5
          : v < 0
            ? Math.min(padT + plotH - 2, yVal + 4)
            : Math.max(14, yVal - 4);
        haloed(ctx, formatValue(v, opts), bx + barW / 2, labelY);
      });

      ctx.fillStyle = GREY;
      ctx.font = `11px ${STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(labels[i]), padL + slot * (i + 0.5), H - 6);
    }
  }

  /* ---------------- line / area ---------------- */
  function line(canvas, labels, values, opts = {}) {
    const view = context2d(canvas);
    if (!view) return;
    if (unusable(labels, values)) return paintEmpty(view);
    const { ctx, width: W, height: H } = view;
    const count = Math.min(labels.length, values.length);
    const data = Array.from({ length: count }, (_, i) => Number(values[i]) || 0);

    const rawLo = Math.min(...data);
    const rawHi = Math.max(...data);
    const span = (rawHi - rawLo) || Math.abs(rawHi) * 0.1 || 1;
    const wantLo = rawLo < 0 ? rawLo - span * 0.28 : Math.max(0, rawLo - span * 0.35);
    const wantHi = (rawLo < 0 ? Math.max(0, rawHi) : rawHi) + span * 0.3;
    const scale = niceScale(wantLo, wantHi === wantLo ? wantLo + 1 : wantHi);

    const [padL, padR, padT, padB] = [50, 22, 26, 30];
    const plotW = Math.max(20, W - padL - padR);
    const plotH = Math.max(20, H - padT - padB);
    const yOf = (v) => padT + plotH * (1 - (v - scale.low) / (scale.high - scale.low));

    // Optional numeric x positions (e.g. observation years): horizontal
    // spacing then follows the real gaps instead of even categories.
    const xs = Array.isArray(opts.xValues) && opts.xValues.length === count
      ? opts.xValues.map(Number)
      : null;
    const xLo = xs ? Math.min(...xs) : 0;
    const xSpan = xs ? (Math.max(...xs) - xLo) || 1 : 1;
    const xOf = (i) => xs
      ? padL + plotW * ((xs[i] - xLo) / xSpan)
      : (count === 1 ? padL + plotW / 2 : padL + (plotW * i) / (count - 1));

    gridlinesY(ctx, scale, yOf, padL, W - padR);

    if (scale.low < 0 && scale.high > 0) {
      ctx.strokeStyle = AXISCOLOR;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(padL, yOf(0));
      ctx.lineTo(W - padR, yOf(0));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = AXISCOLOR;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(W - padR, padT + plotH);
    ctx.stroke();

    const stroke = opts.color || TEAL;
    const baseY = yOf(Math.max(0, scale.low));

    if (count > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xOf(0), baseY);
      data.forEach((v, i) => ctx.lineTo(xOf(i), yOf(v)));
      ctx.lineTo(xOf(count - 1), baseY);
      ctx.closePath();
      ctx.fillStyle = stroke;
      ctx.globalAlpha = 0.11;
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      data.forEach((v, i) => {
        const [x, y] = [xOf(i), yOf(v)];
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    const small = W < 420 && count > 5;
    // Stagger alternate labels when points are close together, so adjacent
    // value labels (e.g. "270,20 jt" / "272,70 jt" on the home population
    // chart) can never overwrite each other.
    const tight = count > 5 && plotW / (count - 1 || 1) < 95;
    data.forEach((v, i) => {
      const [x, y] = [xOf(i), yOf(v)];
      const pointColor = v < 0 ? RED : stroke;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pointColor;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const align = i === 0 ? 'left' : (i === count - 1 ? 'right' : 'center');
      const labelX = i === 0 ? Math.max(padL + 2, x - 4) : (i === count - 1 ? Math.min(W - 4, x + 4) : x);
      const lift = ((small || tight) && i % 2 === 1) ? -21 : -12;
      ctx.fillStyle = v < 0 ? RED : INK;
      ctx.font = `600 ${small ? '9.5px' : '11px'} ${STACK}`;
      ctx.textAlign = align;
      ctx.textBaseline = v < 0 ? 'top' : 'bottom';
      // Clamp the label inside the plot: its text box must stay at least 2px
      // above the x-axis label row and below the top edge, so a low first or
      // last point can never push its value label out of (or under) the canvas.
      const labelY = v < 0
        ? Math.min(padT + plotH - 15, y + 7)
        : Math.max(padT + 14, Math.min(padT + plotH - 2, y + lift));
      const text = formatValue(v, opts);
      plateBehind(ctx, text, labelX, labelY, align, v < 0);
      ctx.fillText(text, labelX, labelY);

      ctx.fillStyle = GREY;
      ctx.font = `${W < 400 && count > 5 ? '10px' : '11px'} ${STACK}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(labels[i]), x, H - 6);
    });
  }

  /* ---------------- donut with legend ---------------- */
  function donut(canvas, labels, values, opts = {}) {
    const view = context2d(canvas);
    if (!view) return;
    if (unusable(labels, values)) return paintEmpty(view);
    const { ctx, width: W, height: H } = view;
    const count = Math.min(labels.length, values.length);
    const data = Array.from({ length: count }, (_, i) => Math.max(0, Number(values[i]) || 0));
    const total = data.reduce((sum, v) => sum + v, 0);
    if (total <= 0) return paintEmpty(view);

    const compact = W < 380;
    const cx = compact ? Math.round(W * 0.27) : Math.min(118, Math.round(W * 0.3));
    const cy = Math.round(H / 2);
    const outer = Math.max(28, Math.min(cx - 12, Math.floor(H * 0.4), 82));
    const inner = Math.round(outer * 0.58);

    let angle = -Math.PI / 2;
    data.forEach((v, i) => {
      const sweep = (v / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outer, angle, angle + sweep);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = '#FAF6EF';
      ctx.lineWidth = 2;
      ctx.stroke();
      angle += sweep;
    });

    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = `700 ${compact ? '11px' : '12px'} ${STACK}`;
    ctx.fillText(`${count} Wilayah`, cx, cy - 6);
    ctx.fillStyle = GREY;
    ctx.font = `10px ${STACK}`;
    ctx.fillText('BPS', cx, cy + 9);

    const legendX = cx + outer + (compact ? 14 : 24);
    const rowHeight = Math.min(28, Math.max(20, Math.floor((H - 24) / count)));
    const firstRowY = Math.round(cy - ((count - 1) * rowHeight) / 2);
    data.forEach((v, i) => {
      const ry = firstRowY + i * rowHeight;
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fillRect(legendX, ry - 6, 11, 11);
      ctx.fillStyle = INK;
      ctx.font = `${compact ? '11px' : '12px'} ${STACK}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(shorten(labels[i]), legendX + 16, ry);
      ctx.fillStyle = TEAL;
      ctx.font = `600 ${compact ? '11px' : '12px'} ${STACK}`;
      ctx.textAlign = 'right';
      ctx.fillText(formatValue(v, opts), W - 8, ry);
    });
  }

  /* ---------------- horizontal bars ---------------- */
  function hbar(canvas, labels, values, opts = {}) {
    const view = context2d(canvas);
    if (!view) return;
    if (unusable(labels, values)) return paintEmpty(view);
    const { ctx, width: W, height: H } = view;
    const count = Math.min(labels.length, values.length);
    const data = Array.from({ length: count }, (_, i) => Number(values[i]) || 0);

    const loRaw = Math.min(0, ...data);
    const hiRaw = Math.max(0, ...data);
    const scale = niceScale(loRaw < 0 ? loRaw * 1.2 : 0, hiRaw > 0 ? hiRaw * 1.15 : 1);

    const padL = Math.min(140, Math.max(108, Math.floor(W * 0.36)));
    const [padR, padT, padB] = [64, 14, 26];
    const plotW = Math.max(24, W - padL - padR);
    const plotH = Math.max(24, H - padT - padB);
    const xOf = (v) => padL + plotW * ((v - scale.low) / (scale.high - scale.low));
    const xZero = xOf(0);

    ctx.font = `10px ${STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (const tick of scale.ticks) {
      const x = xOf(tick);
      ctx.strokeStyle = GRIDLINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
      ctx.fillStyle = GREY;
      ctx.fillText(formatNumber(tick, scale.decimals), x, H - 4);
    }

    ctx.strokeStyle = AXISCOLOR;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(xZero, padT);
    ctx.lineTo(xZero, padT + plotH);
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(W - padR, padT + plotH);
    ctx.stroke();

    const rowHeight = plotH / count;
    const barHeight = Math.max(10, Math.min(26, rowHeight * 0.62));
    const fill = opts.color || TEAL;

    data.forEach((v, i) => {
      const cy = padT + rowHeight * (i + 0.5);
      const xVal = xOf(v);
      // Two-bar comparisons highlight the second bar in amber; charts split
      // by opts.groupBreak paint the lower group in opts.lowColor.
      let color = fill;
      if (v >= 0 && i === 1 && count <= 4) color = '#E8A33D';
      if (opts.groupBreak && i >= opts.groupBreak) color = opts.lowColor || fill;
      if (v < 0) color = RED;
      ctx.fillStyle = color;
      ctx.fillRect(Math.min(xZero, xVal), cy - barHeight / 2, Math.max(2, Math.abs(xVal - xZero)), barHeight);

      ctx.fillStyle = INK;
      ctx.font = `${W < 400 ? '10.5px' : '11.5px'} ${STACK}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(shorten(labels[i]), padL - 8, cy);

      ctx.fillStyle = v < 0 ? RED : INK;
      ctx.font = `600 11px ${STACK}`;
      ctx.textAlign = v < 0 ? 'right' : 'left';
      haloed(ctx, formatValue(v, opts), v < 0 ? Math.min(xZero, xVal) - 5 : xVal + 6, cy);
    });

    // Dashed divider between two ranked groups (e.g. top 4 vs bottom 4).
    if (opts.groupBreak > 0 && opts.groupBreak < count) {
      const y = padT + rowHeight * opts.groupBreak;
      ctx.strokeStyle = AXISCOLOR;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  window.Charts = { bar, groupedBar, line, donut, hbar };
})();
