// NusaData portal application: a hash-routed, fully offline single-page app.
// Pages: home, demografi, ekonomi, tenaga-kerja, kemiskinan, ipm, provinsi,
// sumber. Data comes from window.NUSA (data.js); charts from window.Charts
// (charts.js). No fetches, no external assets.
(() => {
  const NUSA = window.NUSA;
  const Charts = window.Charts;

  const ui = {
    query: '',
    popMode: 'pop',        // demografi chart: 'pop' | 'growth'
    gdpMode: 'nominal',    // ekonomi chart: 'nominal' | 'growth'
    provA: 'DKI Jakarta',
    provB: 'Papua Pegunungan',
    drawCharts: null       // redraw hook of the current page (resize)
  };

  /* ---------- small utilities ---------- */

  const esc = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  // Indonesian number format: '.' thousand groups, ',' decimal separator.
  function fmt(value, decimals) {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
    const num = Number(value);
    const magnitude = Math.abs(num);
    const places = typeof decimals === 'number' ? decimals : (Number.isInteger(magnitude) ? 0 : 2);
    const [whole, frac] = magnitude.toFixed(places).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (num < 0 ? '-' : '') + grouped + (frac !== undefined ? ',' + frac : '');
  }

  const signed = (value, decimals = 2) => (value >= 0 ? '+' : '') + fmt(value, decimals);

  function ipmTier(score) {
    if (score >= 80) return 'Sangat Tinggi';
    if (score >= 70) return 'Tinggi';
    if (score >= 60) return 'Sedang';
    return 'Rendah';
  }

  const provincesByIpm = () => [...NUSA.hdi.provinces].sort((a, b) => b.ipm - a.ipm);
  const islandLabel = (name) => (name === 'Bali & Nusa Tenggara' ? 'Bali & NT' : name);

  const statCard = ({ label, year, value, unit = '', foot, href, accent = false }) => `
    <${href ? `a href="${href}"` : 'div'} class="stat-card${accent ? ' accent' : ''}">
      <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-year">${year}</span></div>
      <div class="stat-value">${value}${unit ? ` <span class="stat-unit">${unit}</span>` : ''}</div>
      <div class="stat-foot">${foot}</div>
    </${href ? 'a' : 'div'}>`;

  const pageHead = (eyebrow, title) => `
    <header class="page-head">
      <p class="eyebrow">${eyebrow}</p>
      <h1>${title}</h1>
    </header>`;

  const chartCard = ({ title, sub, canvasId, label, tall = false, extra = '' }) => `
    <div class="chart-card">
      <div class="chart-head">
        <div><h2>${title}</h2><p class="chart-sub">${sub}</p></div>
        ${extra}
      </div>
      <div class="canvas-wrap${tall ? ' canvas-tall' : ''}"><canvas id="${canvasId}" aria-label="${label}"></canvas></div>
    </div>`;

  const insight = (title, body) => `
    <section class="insight-box">
      <h2>${title}</h2>
      <p>${body}</p>
    </section>`;

  /* ---------- home: indicator search ---------- */

  function indicatorCards(items) {
    if (!items.length) {
      return '<p class="empty-note" role="status">Tidak ada indikator yang cocok.</p>';
    }
    const cards = items.map((item) => `
      <a class="ind-item" href="${esc(item.route)}">
        <div class="ind-top">
          <span class="ind-title">${esc(item.title)}</span>
          <span class="ind-badge">${esc(item.source)} · ${esc(item.year)}</span>
        </div>
        <div class="ind-val-row">
          <strong class="ind-val">${esc(item.value)}</strong>
          <span class="ind-unit">${esc(item.unit)}</span>
        </div>
      </a>`).join('');
    return `<div class="ind-grid">${cards}</div>`;
  }

  function searchIndicators(query) {
    ui.query = String(query ?? '');
    const box = document.getElementById('indicator-list');
    if (!box) return;
    const term = ui.query.trim().toLowerCase();
    const shown = NUSA.indicators.filter((item) => {
      if (!term) return true;
      const haystack = [item.title, item.value, item.unit, item.year, item.source, item.id]
        .join(' ').toLowerCase();
      return haystack.includes(term);
    });
    box.innerHTML = indicatorCards(shown);
    const counter = document.getElementById('indicator-count');
    if (counter) counter.textContent = `${shown.length} dari ${NUSA.indicators.length} indikator ditampilkan`;
  }

  /* ---------- province comparison tool ---------- */

  function compareProvinces(nameA, nameB) {
    ui.provA = nameA;
    ui.provB = nameB;
    const selA = document.getElementById('prov-a');
    const selB = document.getElementById('prov-b');
    if (selA && selA.value !== nameA) selA.value = nameA;
    if (selB && selB.value !== nameB) selB.value = nameB;

    const out = document.getElementById('compare-out');
    if (!out) return;
    if (!nameA || !nameB || nameA === nameB) {
      out.innerHTML = '<p class="warn-note" role="status">Pilih dua provinsi berbeda.</p>';
      return;
    }

    const ranked = provincesByIpm();
    const find = (name) => {
      const idx = ranked.findIndex((p) => p.name === name);
      return idx < 0 ? null : { ...ranked[idx], rank: idx + 1 };
    };
    const a = find(nameA);
    const b = find(nameB);
    if (!a || !b) {
      out.innerHTML = '<p class="warn-note" role="status">Data provinsi tidak ditemukan.</p>';
      return;
    }

    const NATIONAL = 75.02;
    const mean = NUSA.hdi.provMean2024;
    const row = (label, cellA, cellB) =>
      `<tr><td>${label}</td><td class="num">${cellA}</td><td class="num">${cellB}</td></tr>`;

    out.innerHTML = `
      <div class="compare-grid">
        <div class="chart-card">
          <div class="chart-head">
            <div>
              <h3>Grafik Perbandingan IPM Provinsi (2024)</h3>
              <p class="chart-sub">Sumber: BPS · Tahun 2024 (dibandingkan terhadap Nasional &amp; Rata-rata Provinsi)</p>
            </div>
          </div>
          <div class="canvas-wrap"><canvas id="chart-compare-hbar" aria-label="Perbandingan IPM dua provinsi"></canvas></div>
        </div>
        <div class="table-card">
          <h3>Tabel Rincian Komparasi</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Metrik (BPS 2024)</th><th>${esc(a.name)}</th><th>${esc(b.name)}</th></tr></thead>
              <tbody>
                ${row('Skor IPM 2024', `<strong>${fmt(a.ipm)}</strong>`, `<strong>${fmt(b.ipm)}</strong>`)}
                ${row('Peringkat Nasional (38 Prov.)', '#' + a.rank, '#' + b.rank)}
                ${row('Kategori Capaian BPS', ipmTier(a.ipm), ipmTier(b.ipm))}
                ${row('Selisih vs Nasional (75,02)', signed(a.ipm - NATIONAL), signed(b.ipm - NATIONAL))}
                ${row('Selisih vs Rata-rata Prov. (73,50)', signed(a.ipm - mean), signed(b.ipm - mean))}
                <tr><td>Selisih Langsung (${esc(a.name)} − ${esc(b.name)})</td>
                <td class="num" colspan="2"><strong>${signed(a.ipm - b.ipm)} poin</strong> (Sumber: BPS, 2024)</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    Charts.hbar(
      document.getElementById('chart-compare-hbar'),
      [a.name, b.name, 'IPM Nasional', 'Rata-rata Prov.'],
      [a.ipm, b.ipm, NATIONAL, mean],
      { color: '#0C4A4A', unit: '', decimals: 2 }
    );
  }

  /* ---------- page: home ---------- */

  function renderHome(main) {
    const meta = NUSA.meta;
    main.innerHTML = `
      <section class="hero-band">
        <div class="hero-copy">
          <p class="eyebrow">Ikhtisar Statistik Nasional · Republik Indonesia</p>
          <h1>Potret Data Pembangunan Nusantara</h1>
          <p class="lead">Ringkasan terverifikasi indikator kependudukan, PDB, harga konsumen, ketenagakerjaan, kemiskinan, dan pembangunan manusia di <strong>${fmt(meta.provincesCount, 0)} provinsi</strong> dan <strong>${fmt(meta.islandsCount, 0)} pulau</strong> (BIG 2024), luas daratan <strong>${fmt(meta.landAreaKm2)} km²</strong> (BPS 2024).</p>
        </div>
        <div class="cards-grid">
          ${statCard({ label: 'Penduduk', year: '2025 · BPS', value: '284,44', unit: 'jt', foot: '2024: 281,60 jt · Proyeksi 2026: 287,20 jt', href: '#/demografi' })}
          ${statCard({ label: 'PDB Harga Berlaku', year: '2025 · BPS', value: 'Rp23.821,1', unit: 'T', foot: '2024: Rp22.139 T · tumbuh 5,11%', href: '#/ekonomi', accent: true })}
          ${statCard({ label: 'Inflasi YoY', year: 'Des 2024 · BPS', value: '1,57', unit: '%', foot: 'Turun dari 2,61% (Des 2023)', href: '#/ekonomi' })}
          ${statCard({ label: 'Pengangguran (TPT)', year: 'Agu 2026 · BPS', value: '4,75', unit: '%', foot: 'Agu 2025: 4,85% · Agu 2024: 4,91%', href: '#/tenaga-kerja' })}
          ${statCard({ label: 'Kemiskinan', year: 'Mar 2026 · BPS', value: '8,07', unit: '%', foot: '22,93 jt jiwa · Sep 2024: 8,57%', href: '#/kemiskinan' })}
          ${statCard({ label: 'IPM Nasional', year: '2025 · BPS', value: '75,90', foot: 'Kategori Tinggi · 2024: 75,02', href: '#/ipm', accent: true })}
        </div>
      </section>

      <div class="home-charts">
      <section class="charts-two">
        ${chartCard({ title: 'Tren Jumlah Penduduk (2020–2026)', sub: 'Juta jiwa · Sumber: BPS (2020–2026)', canvasId: 'chart-home-pop', label: 'Grafik tren penduduk Indonesia' })}
        ${chartCard({ title: 'Sebaran Penduduk Pulau Besar (2025)', sub: 'Porsi nasional (%) 2025 · Sumber: BPS, Statistik 80 Tahun Indonesia Merdeka', canvasId: 'chart-home-islands', label: 'Diagram donat sebaran pulau' })}
      </section>
      </div>

      <section class="cerita" aria-label="Cerita dari Data">
        <div class="cerita-head">
          <p class="eyebrow">Cerita dari Data · BPS</p>
          <h2>Apa Kata Angkanya</h2>
        </div>
        <div class="cerita-grid">
          <article class="cerita-card">
            <h3>Ekonomi Tumbuh Stabil</h3>
            <p>PDB harga berlaku 2025 Rp23.821,1 triliun, tumbuh 5,11%; 2024 Rp22.139 triliun tumbuh 5,03%, setelah kontraksi 2020 -2,07%. Inflasi Desember 2024 1,57%, turun dari puncak 5,51% Desember 2022; PDB per kapita 2025 Rp83,7 juta (US$5.083,4). Sumber: BPS.</p>
          </article>
          <article class="cerita-card">
            <h3>Kemiskinan Turun Terus</h3>
            <p>Kemiskinan 9,03% (25,22 juta jiwa) Maret 2024 turun menjadi 8,07% (22,93 juta jiwa) Maret 2026, atau 0,96 poin dan 2,29 juta jiwa dalam 2 tahun. Garis kemiskinan Maret 2026 Rp669.235/kapita/bulan. Sumber: BPS.</p>
          </article>
          <article class="cerita-card">
            <h3>Kesenjangan IPM Antarprovinsi</h3>
            <p>IPM nasional 2025 75,90 (kategori Tinggi); DKI Jakarta 84,15 tertinggi, Papua Pegunungan 54,43 terendah, selisih 29,72 poin. Rata-rata provinsi 73,50, median 74,08; 32 dari 38 provinsi sudah kategori Tinggi/Sangat Tinggi. Sumber: BPS.</p>
          </article>
        </div>
      </section>

      <section class="search-section">
        <div class="search-head">
          <div>
            <h2>Pencarian Cepat Indikator Utama</h2>
            <p class="section-sub" id="indicator-count"></p>
          </div>
          <div class="search-box-wrap">
            <label class="sr-only" for="indicator-search">Cari indikator</label>
            <input type="search" id="indicator-search" class="search-input" value="${esc(ui.query)}" placeholder="Cari indikator (mis. inflasi, PDB, kemiskinan, IPM, 2026)..." autocomplete="off">
          </div>
        </div>
        <div id="indicator-list"></div>
      </section>

      <section class="sorotan-card">
        <div class="sorotan-head">
          <div>
            <p class="eyebrow">Sorotan Kewilayahan · BPS 2024</p>
            <h2>Rentang Capaian Pembangunan Manusia Antarprovinsi</h2>
          </div>
          <a class="btn-link" href="#/provinsi">Bandingkan 38 Provinsi →</a>
        </div>
        <div class="sorotan-bars">
          <div class="sorotan-row">
            <div class="sorotan-meta"><span>IPM Tertinggi: <strong>DKI Jakarta</strong> (BPS 2024)</span><strong>84,15</strong></div>
            <div class="meter"><span class="meter-fill high" style="width:84.15%"></span></div>
          </div>
          <div class="sorotan-row">
            <div class="sorotan-meta"><span>Rata-rata Provinsi: <strong>73,50</strong> · Median Provinsi: <strong>74,08</strong> (BPS 2024)</span><strong>75,02 Nasional</strong></div>
            <div class="meter"><span class="meter-fill mid" style="width:75.02%"></span></div>
          </div>
          <div class="sorotan-row">
            <div class="sorotan-meta"><span>IPM Terendah: <strong>Papua Pegunungan</strong> (BPS 2024)</span><strong>54,43</strong></div>
            <div class="meter"><span class="meter-fill low" style="width:54.43%"></span></div>
          </div>
        </div>
      </section>`;

    const input = document.getElementById('indicator-search');
    if (input) input.addEventListener('input', () => searchIndicators(input.value));
    searchIndicators(ui.query);

    ui.drawCharts = () => {
      Charts.line(
        document.getElementById('chart-home-pop'),
        NUSA.population.years.map(String),
        NUSA.population.values,
        { color: '#0C4A4A', unit: 'jt', decimals: 2 }
      );
      Charts.donut(
        document.getElementById('chart-home-islands'),
        NUSA.islands.map((d) => islandLabel(d.name)),
        NUSA.islands.map((d) => d.share),
        { unit: '%', decimals: 2 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: demografi ---------- */

  function renderDemografi(main) {
    const pop = NUSA.population;
    const growthYears = Object.keys(pop.growth).sort((x, y) => Number(x) - Number(y));
    const growthValues = growthYears.map((y) => pop.growth[y]);

    const seriesRows = pop.years.map((year, i) => `
      <tr>
        <td>${year}</td>
        <td class="num">${fmt(pop.values[i])}</td>
        <td class="num">${pop.growth[year] !== undefined ? fmt(pop.growth[year]) + '%' : '—'}</td>
        <td>BPS</td>
      </tr>`).join('');

    const islandRows = NUSA.islands.map((isl) => `
      <tr>
        <td>${esc(isl.name)}</td>
        <td class="num">${fmt(isl.pop)}</td>
        <td class="num">${fmt(isl.share)}%</td>
        <td>2025 · BPS</td>
      </tr>`).join('');

    const toggle = `
      <div class="toggle-group" role="group" aria-label="Mode grafik penduduk">
        <button type="button" class="toggle-btn${ui.popMode === 'pop' ? ' active' : ''}" data-mode="pop">Juta jiwa</button>
        <button type="button" class="toggle-btn${ui.popMode === 'growth' ? ' active' : ''}" data-mode="growth">Laju %</button>
      </div>`;

    main.innerHTML = `
      ${pageHead('Tema 01 · Kependudukan &amp; Geografi', 'Demografi &amp; Sebaran Wilayah Indonesia')}
      <div class="cards-grid four">
        ${statCard({ label: 'Penduduk 2024', year: '2024 · BPS', value: '281,60', unit: 'jt', foot: 'Naik dari 270,20 jt (2020)' })}
        ${statCard({ label: 'Penduduk 2026', year: '2026 · BPS', value: '287,20', unit: 'jt', foot: '2025: 284,44 juta jiwa', accent: true })}
        ${statCard({ label: 'Laju Pertumbuhan', year: '2026 · BPS', value: '0,97', unit: '%', foot: '2022: 1,13% · 2024: 1,04%' })}
        ${statCard({ label: 'Wilayah Administratif', year: '2024 · BPS', value: '38', unit: 'prov', foot: '17.380 pulau (BIG) · 1.890.179,78 km² (BPS)' })}
      </div>

      <section class="charts-two">
        <div class="chart-card">
          <div class="chart-head">
            <div>
              <h2 id="pop-chart-title">Populasi Indonesia</h2>
              <p class="chart-sub" id="pop-chart-sub">Sumber: BPS (2020–2026)</p>
            </div>
            ${toggle}
          </div>
          <div class="canvas-wrap"><canvas id="chart-demo-pop" aria-label="Grafik demografi Indonesia"></canvas></div>
        </div>
        ${chartCard({ title: 'Jumlah Penduduk Menurut Pulau (2025)', sub: 'Juta jiwa · Sumber: BPS (2025)', canvasId: 'chart-demo-islands', label: 'Grafik horizontal pulau' })}
      </section>

      ${insight('Catatan Analisis Demografi',
        'Populasi Indonesia bertambah secara konsisten dari 270,20 juta jiwa pada 2020 menjadi 281,60 juta jiwa pada 2024 dan diproyeksikan mencapai 287,20 juta jiwa pada 2026. Meskipun jumlah absolut meningkat, laju pertumbuhan tahunan melambat secara terukur dari 1,13% pada 2022 menjadi 0,97% pada 2026 seiring transisi demografi nasional. Distribusi spasial masih terpusat di Pulau Jawa (55,58% atau 158,09 juta jiwa) dan Sumatra (21,89% atau 62,26 juta jiwa) dari keseluruhan daratan seluas 1.890.179,78 km².')}

      <section class="tables-two">
        <div class="table-card">
          <h2>Tabel Seri Penduduk &amp; Laju Pertumbuhan</h2>
          <div class="table-wrap">
            <table><thead><tr><th>Tahun</th><th class="num">Penduduk (juta jiwa)</th><th class="num">Laju (%)</th><th>Sumber</th></tr></thead><tbody>${seriesRows}</tbody></table>
          </div>
        </div>
        <div class="table-card">
          <h2>Tabel Sebaran Pulau Besar (2025 · BPS)</h2>
          <div class="table-wrap">
            <table><thead><tr><th>Pulau</th><th class="num">Penduduk (juta)</th><th class="num">Porsi (%)</th><th>Periode &amp; Sumber</th></tr></thead><tbody>${islandRows}</tbody></table>
          </div>
        </div>
      </section>`;

    const drawPopChart = () => {
      const titleEl = document.getElementById('pop-chart-title');
      const subEl = document.getElementById('pop-chart-sub');
      const canvas = document.getElementById('chart-demo-pop');
      if (ui.popMode === 'growth') {
        if (titleEl) titleEl.textContent = 'Laju Pertumbuhan Penduduk (%)';
        if (subEl) subEl.textContent = 'Persen per tahun (2022–2026) · Sumber: BPS';
        Charts.bar(canvas, growthYears, growthValues, { color: '#E8A33D', unit: '%', decimals: 2 });
      } else {
        if (titleEl) titleEl.textContent = 'Jumlah Penduduk Nasional (Juta jiwa)';
        if (subEl) subEl.textContent = 'Juta jiwa (2020–2026) · Sumber: BPS';
        Charts.line(canvas, pop.years.map(String), pop.values, { color: '#0C4A4A', unit: 'jt', decimals: 2 });
      }
    };

    main.querySelectorAll('.toggle-btn[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.popMode = btn.getAttribute('data-mode');
        main.querySelectorAll('.toggle-btn[data-mode]').forEach((other) =>
          other.classList.toggle('active', other.getAttribute('data-mode') === ui.popMode));
        drawPopChart();
      });
    });

    ui.drawCharts = () => {
      drawPopChart();
      Charts.hbar(
        document.getElementById('chart-demo-islands'),
        NUSA.islands.map((d) => islandLabel(d.name)),
        NUSA.islands.map((d) => d.pop),
        { color: '#2A7B76', unit: 'jt', decimals: 2 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: ekonomi ---------- */

  function renderEkonomi(main) {
    const gdp = NUSA.gdp;
    const nominalYears = gdp.nominalYears || gdp.years.slice(-gdp.nominal.length);
    const byYear = (years, values) => Object.fromEntries(years.map((y, i) => [y, values[i]]));
    const nominalByYear = byYear(nominalYears, gdp.nominal);
    const inflationByYear = byYear(NUSA.inflation.years, NUSA.inflation.values);
    const exportsByYear = byYear(NUSA.trade.years, NUSA.trade.exports);
    const importsByYear = byYear(NUSA.trade.years, NUSA.trade.imports);

    const tableRows = gdp.years.map((year, i) => {
      const nominal = nominalByYear[year];
      const growth = gdp.growth[i];
      const cell = (v, suffix = '') => (v !== undefined ? fmt(v) + suffix : '—');
      return `
        <tr>
          <td>${year}</td>
          <td class="num">${nominal !== undefined ? fmt(nominal, Number.isInteger(nominal) ? 0 : 1) : '—'}</td>
          <td class="num${growth < 0 ? ' neg-text' : ''}">${fmt(growth)}%</td>
          <td class="num">${cell(inflationByYear[year], '%')}</td>
          <td class="num">${cell(exportsByYear[year])}</td>
          <td class="num">${cell(importsByYear[year])}</td>
          <td>BPS</td>
        </tr>`;
    }).join('');

    const toggle = `
      <div class="toggle-group" role="group" aria-label="Mode grafik PDB">
        <button type="button" class="toggle-btn${ui.gdpMode === 'nominal' ? ' active' : ''}" data-gdp="nominal">Rp triliun</button>
        <button type="button" class="toggle-btn${ui.gdpMode === 'growth' ? ' active' : ''}" data-gdp="growth">Pertumbuhan %</button>
      </div>`;

    main.innerHTML = `
      ${pageHead('Tema 02 · Makroekonomi, Harga &amp; Neraca Luar Negeri', 'Produk Domestik Bruto, Inflasi &amp; Perdagangan')}
      <div class="cards-grid four">
        ${statCard({ label: 'PDB Berlaku 2025', year: '2025 · BPS', value: 'Rp23.821,1', unit: 'T', foot: '2024: Rp22.139 T · 2023: Rp20.892 T', accent: true })}
        ${statCard({ label: 'Pertumbuhan PDB', year: '2025 · BPS', value: '5,11', unit: '%', foot: '2024: 5,03% · Kontraksi 2020: -2,07%' })}
        ${statCard({ label: 'PDB per Kapita', year: '2025 · BPS', value: esc(gdp.perCapita[2025].idr), foot: `${esc(gdp.perCapita[2025].usd)} (2024: ${esc(gdp.perCapita[2024].idr)})` })}
        ${statCard({ label: 'Surplus Dagang 2024', year: '2024 · BPS', value: 'US$31,04', unit: 'M', foot: 'Cadev US$155,72 M (BPS) · FDI US$60,01 M (BKPM)' })}
      </div>

      <section class="charts-two">
        <div class="chart-card">
          <div class="chart-head">
            <div>
              <h2 id="gdp-chart-title">Kinerja Produk Domestik Bruto</h2>
              <p class="chart-sub" id="gdp-chart-sub">Sumber: BPS</p>
            </div>
            ${toggle}
          </div>
          <div class="canvas-wrap"><canvas id="chart-eko-gdp" aria-label="Grafik PDB Indonesia"></canvas></div>
        </div>
        ${chartCard({ title: 'Inflasi Tahunan YoY Desember (2020–2024)', sub: 'Persen (%) · Sumber: BPS (2020–2024)', canvasId: 'chart-eko-inf', label: 'Grafik inflasi tahunan' })}
      </section>

      <section class="chart-card single-gap">
        <div class="chart-head">
          <div>
            <h2>Ekspor vs Impor (2021–2024)</h2>
            <p class="chart-sub">US$ miliar · Sumber: BPS</p>
          </div>
        </div>
        <div class="canvas-wrap"><canvas id="chart-eko-trade" aria-label="Grafik ekspor dan impor Indonesia"></canvas></div>
      </section>

      ${insight('Catatan Analisis Ekonomi',
        'Perekonomian Indonesia pulih kuat dari kontraksi pandemi -2,07% pada 2020 menuju ekspansi stabil di kisaran 5%, mencapai pertumbuhan 5,11% dengan nilai PDB harga berlaku Rp23.821,1 triliun pada 2025 (PDB per kapita Rp83,7 juta atau US$5.083,4). Tekanan harga konsumen berhasil diredam dari puncak inflasi 5,51% (Desember 2022) menjadi 1,57% pada Desember 2024. Dari sisi eksternal, ekspor 2024 sebesar US$264,70 miliar (nonmigas US$248,83 miliar) melampaui impor US$233,66 miliar sehingga menghasilkan surplus US$31,04 miliar, ditopang cadangan devisa US$155,72 miliar (BPS) dan arus FDI US$60,01 miliar (BKPM, 2024).')}

      <section class="table-card">
        <h2>Tabel Ringkasan Makroekonomi &amp; Perdagangan Luar Negeri (2020–2025)</h2>
        <p class="section-sub">PDB per kapita 2024: Rp78,6 juta (US$4.960,3) · 2025: Rp83,7 juta (US$5.083,4) · Ekspor nonmigas 2024: US$248,83 miliar (Sumber: BPS)</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tahun</th><th class="num">PDB Berlaku (Rp T)</th><th class="num">Pertumbuhan (%)</th><th class="num">Inflasi Des (%)</th><th class="num">Ekspor (US$ M)</th><th class="num">Impor (US$ M)</th><th>Sumber</th></tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </section>`;

    const drawGdpChart = () => {
      const titleEl = document.getElementById('gdp-chart-title');
      const subEl = document.getElementById('gdp-chart-sub');
      const canvas = document.getElementById('chart-eko-gdp');
      if (ui.gdpMode === 'growth') {
        if (titleEl) titleEl.textContent = 'Pertumbuhan Ekonomi Nasional (2020–2025)';
        if (subEl) subEl.textContent = 'Laju pertumbuhan PDB riil (%) · Sumber: BPS';
        Charts.bar(canvas, gdp.years.map(String), gdp.growth, { color: '#0C4A4A', unit: '%', decimals: 2 });
      } else {
        if (titleEl) titleEl.textContent = 'PDB Atas Dasar Harga Berlaku (2023–2025)';
        if (subEl) subEl.textContent = 'Nilai nominal (Rp triliun) · Sumber: BPS';
        Charts.bar(canvas, nominalYears.map(String), gdp.nominal, { color: '#0C4A4A', unit: 'T' });
      }
    };

    main.querySelectorAll('.toggle-btn[data-gdp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.gdpMode = btn.getAttribute('data-gdp');
        main.querySelectorAll('.toggle-btn[data-gdp]').forEach((other) =>
          other.classList.toggle('active', other.getAttribute('data-gdp') === ui.gdpMode));
        drawGdpChart();
      });
    });

    ui.drawCharts = () => {
      drawGdpChart();
      Charts.line(
        document.getElementById('chart-eko-inf'),
        NUSA.inflation.years.map(String),
        NUSA.inflation.values,
        { color: '#E8A33D', unit: '%', decimals: 2 }
      );
      Charts.groupedBar(
        document.getElementById('chart-eko-trade'),
        NUSA.trade.years.map(String),
        [
          { name: 'Ekspor', values: NUSA.trade.exports, color: '#0C4A4A' },
          { name: 'Impor', values: NUSA.trade.imports, color: '#E8A33D' }
        ],
        { unit: '', decimals: 2 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: tenaga kerja ---------- */

  function renderTenagaKerja(main) {
    const jobs = NUSA.jobs;
    const noteFor = (year) => {
      if (year === 2024) return 'Usia kerja 215,37 jt; Penganggur 7,47 jt';
      if (year === 2026) return `Rata-rata upah buruh ${jobs.wage2026}/bulan`;
      return 'Sakernas Agustus';
    };
    const rows = jobs.tptYears.map((year, i) => `
      <tr>
        <td>Agustus ${year}</td>
        <td class="num">${fmt(jobs.tpt[i])}%</td>
        <td>${esc(noteFor(year))}</td>
        <td>BPS</td>
      </tr>`).join('');

    main.innerHTML = `
      ${pageHead('Tema 03 · Pasar Kerja &amp; Kesejahteraan Pekerja', 'Ketenagakerjaan &amp; Tingkat Pengangguran')}
      <div class="cards-grid four">
        ${statCard({ label: 'TPT Agustus 2026', year: 'Agu 2026 · BPS', value: '4,75', unit: '%', foot: 'Agu 2025: 4,85% · Agu 2024: 4,91%', accent: true })}
        ${statCard({ label: 'Penduduk Usia Kerja', year: 'Agu 2024 · BPS', value: '215,37', unit: 'jt', foot: 'Basis demografi usia produktif' })}
        ${statCard({ label: 'Jumlah Penganggur', year: 'Agu 2024 · BPS', value: '7,47', unit: 'jt', foot: 'Setara TPT 4,91% (Agu 2024)' })}
        ${statCard({ label: 'Rata-rata Upah Buruh', year: 'Agu 2026 · BPS', value: esc(jobs.wage2026), foot: 'Rata-rata per bulan nasional' })}
      </div>

      <section class="charts-two">
        ${chartCard({ title: 'Tren TPT Agustus (2020–2026)', sub: 'Tingkat Pengangguran Terbuka (%) · Sumber: BPS', canvasId: 'chart-jobs-tpt', label: 'Grafik garis TPT' })}
        ${chartCard({ title: 'Skala Usia Kerja &amp; Penganggur (Agustus 2024)', sub: 'Juta orang · Sumber: BPS (Agustus 2024)', canvasId: 'chart-jobs-scale', label: 'Perbandingan usia kerja dan penganggur' })}
      </section>

      ${insight('Catatan Analisis Ketenagakerjaan',
        'Pasar tenaga kerja nasional mencatat pemulihan berkelanjutan selama enam tahun berturut-turut, ditunjukkan oleh penurunan Tingkat Pengangguran Terbuka (TPT) dari 7,07% pada Agustus 2020 menjadi 4,91% pada Agustus 2024 dan mencapai 4,75% pada Agustus 2026. Pada posisi Agustus 2024, terdapat 7,47 juta penganggur dari total 215,37 juta penduduk usia kerja di seluruh Indonesia. Sejalan dengan membaiknya penyerapan tenaga kerja, rata-rata upah buruh nasional tercatat sebesar Rp3,42 juta per bulan pada Agustus 2026.')}

      <section class="table-card">
        <h2>Tabel Indikator Ketenagakerjaan Sakernas Agustus (2020–2026)</h2>
        <div class="table-wrap">
          <table><thead><tr><th>Periode</th><th class="num">TPT (%)</th><th>Keterangan Indikator</th><th>Sumber</th></tr></thead><tbody>${rows}</tbody></table>
        </div>
      </section>`;

    ui.drawCharts = () => {
      Charts.line(
        document.getElementById('chart-jobs-tpt'),
        jobs.tptYears.map(String),
        jobs.tpt,
        { color: '#0C4A4A', unit: '%', decimals: 2 }
      );
      Charts.hbar(
        document.getElementById('chart-jobs-scale'),
        ['Usia Kerja 2024', 'Penganggur 2024'],
        [jobs.workingAge2024, jobs.unemployed2024],
        { color: '#2A7B76', unit: 'jt', decimals: 2 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: kemiskinan ---------- */

  function renderKemiskinan(main) {
    const points = NUSA.poverty.points;
    const withMillions = points.filter((p) => p.millions !== null);
    const rows = points.map((p) => `
      <tr>
        <td>${esc(p.label)}</td>
        <td class="num">${fmt(p.pct)}%</td>
        <td class="num">${p.millions !== null ? fmt(p.millions) + ' juta' : '—'}</td>
        <td>${p.label === 'Mar 2026' ? `Garis kemiskinan ${NUSA.poverty.line2026}/kapita/bln` : 'Susenas BPS'}</td>
        <td>BPS</td>
      </tr>`).join('');

    main.innerHTML = `
      ${pageHead('Tema 04 · Perlindungan Sosial &amp; Kesejahteraan Rumah Tangga', 'Tingkat Kemiskinan &amp; Garis Kemiskinan')}
      <div class="cards-grid four">
        ${statCard({ label: 'Kemiskinan Mar 2026', year: 'Mar 2026 · BPS', value: '8,07', unit: '%', foot: '22,93 juta jiwa penduduk miskin', accent: true })}
        ${statCard({ label: 'Kemiskinan Sep 2024', year: 'Sep 2024 · BPS', value: '8,57', unit: '%', foot: '24,06 juta jiwa (Mar 2024: 9,03%)' })}
        ${statCard({ label: 'Penurunan 2 Tahun', year: '2024–2026 · BPS', value: '-0,96', unit: 'poin', foot: 'Berkurang 2,29 juta jiwa dari Mar 2024' })}
        ${statCard({ label: 'Garis Kemiskinan', year: 'Mar 2026 · BPS', value: esc(NUSA.poverty.line2026), foot: 'Per kapita per bulan' })}
      </div>

      <section class="charts-two">
        ${chartCard({ title: 'Persentase Penduduk Miskin (Mar 2024 – Mar 2026)', sub: 'Persen penduduk (%) · Sumber: BPS', canvasId: 'chart-pov-pct', label: 'Grafik persentase kemiskinan' })}
        ${chartCard({ title: 'Jumlah Penduduk Miskin (Juta Jiwa)', sub: 'Periode dengan rincian jumlah jiwa · Sumber: BPS', canvasId: 'chart-pov-mil', label: 'Grafik jumlah penduduk miskin' })}
      </section>

      ${insight('Catatan Analisis Kemiskinan',
        'Persentase penduduk miskin di Indonesia menurun secara berkesinambungan pada lima periode survei berturut-turut, bergerak dari 9,03% (25,22 juta jiwa) pada Maret 2024 menjadi 8,57% (24,06 juta jiwa) pada September 2024, lalu 8,47% (Maret 2025), 8,25% (September 2025), hingga 8,07% pada Maret 2026. Secara absolut, jumlah penduduk miskin pada Maret 2026 tercatat 22,93 juta jiwa atau berkurang 2,29 juta jiwa dibandingkan Maret 2024. Ambang batas pengeluaran minimum (Garis Kemiskinan) nasional pada Maret 2026 ditetapkan sebesar Rp669.235 per kapita per bulan.')}

      <section class="table-card">
        <h2>Tabel Seri Kemiskinan Nasional Susenas (2024–2026)</h2>
        <div class="table-wrap">
          <table><thead><tr><th>Periode</th><th class="num">Penduduk Miskin (%)</th><th class="num">Jumlah (Juta Jiwa)</th><th>Catatan</th><th>Sumber</th></tr></thead><tbody>${rows}</tbody></table>
        </div>
      </section>`;

    ui.drawCharts = () => {
      Charts.line(
        document.getElementById('chart-pov-pct'),
        points.map((p) => p.label),
        points.map((p) => p.pct),
        { color: '#D46A43', unit: '%', decimals: 2 }
      );
      Charts.bar(
        document.getElementById('chart-pov-mil'),
        withMillions.map((p) => p.label),
        withMillions.map((p) => p.millions),
        { color: '#0C4A4A', unit: 'jt', decimals: 2 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: IPM ---------- */

  function renderIpm(main) {
    const hdi = NUSA.hdi;
    const ranked = provincesByIpm();
    const extremes = [...ranked.slice(0, 4), ...ranked.slice(-4)];
    const comp = hdi.components2024;

    const seriesRows = hdi.points.map((pt) => `
      <tr>
        <td>${pt.year}</td>
        <td class="num"><strong>${fmt(pt.value)}</strong></td>
        <td>${ipmTier(pt.value)}</td>
        <td>BPS</td>
      </tr>`).join('');

    main.innerHTML = `
      ${pageHead('Tema 05 · Kualitas Kesehatan, Pendidikan &amp; Standar Hidup', 'Indeks Pembangunan Manusia (IPM)')}
      <div class="cards-grid four">
        ${statCard({ label: 'IPM Nasional 2025', year: '2025 · BPS', value: '75,90', foot: 'Kategori Tinggi (2024: 75,02)', accent: true })}
        ${statCard({ label: 'Umur Harapan Hidup', year: '2024 · BPS', value: '74,15', unit: 'thn', foot: 'Dimensi umur panjang &amp; hidup sehat' })}
        ${statCard({ label: 'Lama Sekolah (HLS / RLS)', year: '2024 · BPS', value: '13,21', unit: '/ 8,85 thn', foot: 'Harapan vs rata-rata lama sekolah' })}
        ${statCard({ label: 'Pengeluaran Disesuaikan', year: '2024 · BPS', value: esc(comp.spending), foot: 'Per kapita per tahun (riil)' })}
      </div>

      <section class="charts-two">
        ${chartCard({ title: 'IPM Nasional per Tahun Observasi', sub: 'Poin indeks (kategori Tinggi ≥ 70) · Tahun observasi 2020, 2023–2025 · Sumber: BPS', canvasId: 'chart-ipm-nat', label: 'Grafik tren IPM nasional' })}
        ${chartCard({ title: '4 Provinsi Tertinggi &amp; 4 Terendah (2024)', sub: 'Skor IPM provinsi · Sumber: BPS (2024)', canvasId: 'chart-ipm-ext', label: 'Grafik provinsi tertinggi dan terendah', tall: true })}
      </section>

      ${insight('Catatan Analisis Pembangunan Manusia',
        'IPM Indonesia meningkat secara konsisten dari 72,81 pada 2020 menjadi 75,02 pada 2024 dan menembus 75,90 pada 2025 dalam kelompok kategori tinggi. Capaian tahun 2024 ditopang oleh umur harapan hidup saat lahir 74,15 tahun, harapan lama sekolah 13,21 tahun, rata-rata lama sekolah penduduk dewasa 8,85 tahun, serta pengeluaran riil per kapita disesuaikan sebesar Rp12,34 juta per tahun. Di tingkat daerah, rata-rata IPM 38 provinsi berada pada 73,50 (median 74,08), menandakan perlunya percepatan layanan pendidikan dan kesehatan dasar di wilayah timur.')}

      <section class="tables-two">
        <div class="table-card">
          <h2>Tabel Seri IPM Nasional</h2>
          <div class="table-wrap">
            <table><thead><tr><th>Tahun</th><th class="num">Skor IPM</th><th>Kategori BPS</th><th>Sumber</th></tr></thead><tbody>${seriesRows}</tbody></table>
          </div>
        </div>
        <div class="table-card">
          <h2>Komponen Pembentuk IPM Nasional (2024)</h2>
          <div class="table-wrap">
            <table><thead><tr><th>Komponen</th><th class="num">Nilai</th><th>Tahun &amp; Sumber</th></tr></thead><tbody>
              <tr><td>Umur Harapan Hidup saat Lahir (UHH)</td><td class="num">${fmt(comp.life)} tahun</td><td>2024 · BPS</td></tr>
              <tr><td>Harapan Lama Sekolah (HLS)</td><td class="num">${fmt(comp.hls)} tahun</td><td>2024 · BPS</td></tr>
              <tr><td>Rata-rata Lama Sekolah (RLS)</td><td class="num">${fmt(comp.rls)} tahun</td><td>2024 · BPS</td></tr>
              <tr><td>Pengeluaran per Kapita Disesuaikan</td><td class="num">${esc(comp.spending)}/tahun</td><td>2024 · BPS</td></tr>
              <tr><td>Rata-rata / Median 38 Provinsi</td><td class="num">73,50 / 74,08</td><td>2024 · BPS</td></tr>
            </tbody></table>
          </div>
        </div>
      </section>`;

    ui.drawCharts = () => {
      Charts.bar(
        document.getElementById('chart-ipm-nat'),
        hdi.points.map((p) => String(p.year)),
        hdi.points.map((p) => p.value),
        { color: '#0C4A4A', unit: '', decimals: 2 }
      );
      Charts.hbar(
        document.getElementById('chart-ipm-ext'),
        extremes.map((p) => p.name),
        extremes.map((p) => p.ipm),
        { color: '#2A7B76', unit: '', decimals: 2, groupBreak: 4, lowColor: '#5A8F76' }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: provinsi ---------- */

  function renderProvinsi(main) {
    const ranked = provincesByIpm();
    const optionsFor = (selected) => NUSA.hdi.provinces
      .map((p) => `<option value="${esc(p.name)}"${p.name === selected ? ' selected' : ''}>${esc(p.name)}</option>`)
      .join('');

    const tierCounts = { 'Sangat Tinggi (≥80)': 0, 'Tinggi (70–79,99)': 0, 'Sedang (60–69,99)': 0, 'Rendah (<60)': 0 };
    const bucketOf = (score) => (score >= 80 ? 'Sangat Tinggi (≥80)'
      : score >= 70 ? 'Tinggi (70–79,99)'
      : score >= 60 ? 'Sedang (60–69,99)' : 'Rendah (<60)');

    const tableRows = ranked.map((prov, idx) => {
      tierCounts[bucketOf(prov.ipm)] += 1;
      const delta = prov.ipm - NUSA.hdi.provMean2024;
      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td><strong>${esc(prov.name)}</strong></td>
          <td class="num">${fmt(prov.ipm)}</td>
          <td>${ipmTier(prov.ipm)}</td>
          <td class="num">${signed(delta)}</td>
          <td>2024 · BPS</td>
        </tr>`;
    }).join('');

    main.innerHTML = `
      ${pageHead('Tema 06 · Komparasi &amp; Peringkat Daerah', 'Profil IPM 38 Provinsi Indonesia (2024)')}
      <div class="cards-grid four">
        ${statCard({ label: 'Peringkat #1', year: '2024 · BPS', value: '84,15', foot: 'DKI Jakarta (Sangat Tinggi)', accent: true })}
        ${statCard({ label: 'Peringkat #2', year: '2024 · BPS', value: '81,62', foot: 'DI Yogyakarta (Sangat Tinggi)' })}
        ${statCard({ label: 'Rata-rata / Median', year: '2024 · BPS', value: '73,50', foot: 'Median 38 provinsi: 74,08' })}
        ${statCard({ label: 'Peringkat #38', year: '2024 · BPS', value: '54,43', foot: 'Papua Pegunungan (Selisih 29,72)' })}
      </div>

      <section class="compare-panel">
        <div class="compare-controls">
          <div>
            <h2>Alat Banding Dua Provinsi</h2>
            <p class="section-sub">Pilih dua provinsi untuk membandingkan skor IPM, peringkat, dan selisih terhadap rata-rata nasional (Sumber: BPS 2024).</p>
          </div>
          <div class="select-pair">
            <div class="field">
              <label for="prov-a">Provinsi Pertama</label>
              <select id="prov-a">${optionsFor(ui.provA)}</select>
            </div>
            <div class="field">
              <label for="prov-b">Provinsi Kedua</label>
              <select id="prov-b">${optionsFor(ui.provB)}</select>
            </div>
          </div>
        </div>
        <div id="compare-out"></div>
      </section>

      <section class="chart-card single-gap">
        <div class="chart-head"><div><h2>Jumlah Provinsi Menurut Kategori Capaian IPM (2024)</h2><p class="chart-sub">Distribusi 38 provinsi Indonesia · Sumber: BPS (2024)</p></div></div>
        <div class="canvas-wrap"><canvas id="chart-prov-tiers" aria-label="Distribusi kategori IPM provinsi"></canvas></div>
      </section>

      ${insight('Catatan Analisis Kewilayahan',
        'Sebanyak 32 dari 38 provinsi di Indonesia telah mencapai kategori IPM Tinggi atau Sangat Tinggi pada 2024, dipimpin oleh DKI Jakarta (84,15) dan DI Yogyakarta (81,62) yang melampaui ambang 80 poin. Sebaliknya, lima provinsi berada pada kategori Sedang dan satu provinsi—Papua Pegunungan (54,43)—masih berada pada kategori Rendah, termasuk provinsi-provinsi daerah otonom baru di Tanah Papua yang tengah membangun infrastruktur layanan dasar. Median provinsi sebesar 74,08 yang lebih tinggi daripada rata-rata aritmetika 73,50 mencerminkan tarikan ekor bawah dari ketimpangan ekstrem di wilayah pegunungan timur.')}

      <section class="table-card">
        <h2>Tabel Peringkat Lengkap IPM 38 Provinsi Indonesia (2024)</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th class="num"> Rank </th><th>Provinsi</th><th class="num">IPM 2024</th><th>Kategori</th><th class="num">vs Rata-rata (73,50)</th><th>Tahun &amp; Sumber</th></tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </section>`;

    const selA = document.getElementById('prov-a');
    const selB = document.getElementById('prov-b');
    const onChange = () => compareProvinces(selA.value, selB.value);
    selA.addEventListener('change', onChange);
    selB.addEventListener('change', onChange);

    const tierLabels = Object.keys(tierCounts);
    ui.drawCharts = () => {
      compareProvinces(ui.provA, ui.provB);
      Charts.bar(
        document.getElementById('chart-prov-tiers'),
        tierLabels,
        tierLabels.map((k) => tierCounts[k]),
        { color: '#0C4A4A', unit: 'prov', decimals: 0 }
      );
    };
    ui.drawCharts();
  }

  /* ---------- page: sumber ---------- */

  function renderSumber(main) {
    const catalog = [
      ['Kependudukan &amp; Pulau', 'Sensus Penduduk, Proyeksi Penduduk &amp; Statistik Indonesia (38 provinsi; 17.380 pulau — BIG 2024; luas 1.890.179,78 km² — BPS)', '2020–2026', '#/demografi', 'Demografi'],
      ['Produk Domestik Bruto', 'Neraca Nasional PDB Harga Berlaku, Pertumbuhan Riil &amp; PDB per Kapita', '2020–2025', '#/ekonomi', 'Ekonomi'],
      ['Inflasi &amp; Perdagangan', 'Indeks Harga Konsumen (YoY Desember), Statistik Ekspor-Impor, Cadangan Devisa (BPS) &amp; FDI (BKPM)', '2020–2024', '#/ekonomi', 'Ekonomi'],
      ['Ketenagakerjaan', 'Survei Angkatan Kerja Nasional (Sakernas) Periode Agustus: TPT, Usia Kerja &amp; Upah Buruh', 'Agu 2020 – Agu 2026', '#/tenaga-kerja', 'Tenaga Kerja'],
      ['Kemiskinan', 'Survei Sosial Ekonomi Nasional (Susenas) Maret &amp; September serta Garis Kemiskinan', 'Mar 2024 – Mar 2026', '#/kemiskinan', 'Kemiskinan'],
      ['Pembangunan Manusia', 'IPM Metode Baru Nasional (UHH, HLS, RLS, Pengeluaran) &amp; IPM 38 Provinsi', '2020–2025 (Prov. 2024)', '#/ipm', 'IPM']
    ];
    const rows = catalog.map(([domain, instrument, period, route, page]) => `
      <tr>
        <td>${domain}</td>
        <td>${instrument}</td>
        <td>${period}</td>
        <td><a href="${route}">${page}</a>${domain === 'Pembangunan Manusia' ? ' · <a href="#/provinsi">Provinsi</a>' : ''}</td>
      </tr>`).join('');

    main.innerHTML = `
      ${pageHead('Dokumentasi &amp; Keterbukaan Metodologi', 'Sumber Data, Definisi &amp; Konvensi Statistik')}
      <div class="cards-grid">
        ${statCard({ label: 'Lembaga Sumber Resmi', year: 'Otoritas', value: 'BPS', foot: 'Badan Pusat Statistik Republik Indonesia' })}
        ${statCard({ label: 'Cakupan Waktu', year: 'Seri Data', value: '2020–2026', foot: 'Realisasi tahunan, semesteran &amp; proyeksi', accent: true })}
        ${statCard({ label: 'Pembaruan Portal', year: 'NusaData', value: '26 Nov 2026', foot: 'Arsitektur mandiri tanpa jaringan eksternal' })}
      </div>

      ${insight('Konvensi Notasi &amp; Integritas Angka',
        'Seluruh angka pada portal NusaData menggunakan himpunan data terverifikasi dari publikasi resmi Badan Pusat Statistik (BPS) Republik Indonesia tanpa modifikasi maupun interpolasi sintetis. Penulisan angka mengikuti ejaan baku Bahasa Indonesia: tanda titik (.) digunakan sebagai pemisah ribuan dan tanda koma (,) digunakan sebagai pemisah desimal (contoh: PDB Rp23.821,1 triliun; pertumbuhan -2,07%). Seluruh grafik dicitrakan secara lokal di peramban menggunakan elemen Canvas HTML5 tanpa pustaka pihak ketiga atau pemanggilan jaringan apa pun.')}

      <section class="table-card">
        <h2>Katalog Himpunan Data &amp; Instrumen Survei BPS</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Domain</th><th>Instrumen / Seri BPS</th><th>Periode Tercakup</th><th>Halaman</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>`;

    ui.drawCharts = null;
  }

  /* ---------- router ---------- */

  const routes = {
    '#/': renderHome,
    '#/demografi': renderDemografi,
    '#/ekonomi': renderEkonomi,
    '#/tenaga-kerja': renderTenagaKerja,
    '#/kemiskinan': renderKemiskinan,
    '#/ipm': renderIpm,
    '#/provinsi': renderProvinsi,
    '#/sumber': renderSumber
  };

  function render() {
    const main = document.getElementById('app');
    if (!main) return;
    let hash = window.location.hash || '#/';
    if (hash === '' || hash === '#') hash = '#/';
    const active = Object.prototype.hasOwnProperty.call(routes, hash) ? hash : '#/';

    document.querySelectorAll('.nav-link').forEach((link) => {
      const isActive = link.getAttribute('href') === active;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    routes[active](main);
    window.scrollTo(0, 0);
  }

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (typeof ui.drawCharts === 'function') ui.drawCharts();
    }, 80);
  });
  window.addEventListener('hashchange', () => render());
  window.addEventListener('load', () => render());

  window.App = { routes, render, searchIndicators, compareProvinces, fmt };
})();
