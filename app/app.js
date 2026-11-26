(function () {
  var state = {
    query: '',
    popMode: 'pop',
    gdpMode: 'nominal',
    provA: 'DKI Jakarta',
    provB: 'Papua Pegunungan',
    drawCharts: null
  };

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n, decimals) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    var num = Number(n);
    var neg = num < 0;
    var abs = Math.abs(num);
    var d = typeof decimals === 'number' ? decimals : (abs % 1 === 0 ? 0 : 2);
    var fixed = abs.toFixed(d);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + (parts.length > 1 ? parts[0] + ',' + parts[1] : parts[0]);
  }

  function ipmTier(val) {
    if (val >= 80) return 'Sangat Tinggi';
    if (val >= 70) return 'Tinggi';
    if (val >= 60) return 'Sedang';
    return 'Rendah';
  }

  function sortedProvinces() {
    return NUSA.hdi.provinces.slice().sort(function (a, b) {
      return b.ipm - a.ipm;
    });
  }

  function renderIndicatorItems(items) {
    if (!items || items.length === 0) {
      return '<p class="empty-note" role="status">Tidak ada indikator yang cocok.</p>';
    }
    var html = '<div class="ind-grid">';
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      html += '<a class="ind-item" href="' + esc(it.route) + '">' +
        '<div class="ind-top">' +
          '<span class="ind-title">' + esc(it.title) + '</span>' +
          '<span class="ind-badge">' + esc(it.source) + ' · ' + esc(it.year) + '</span>' +
        '</div>' +
        '<div class="ind-val-row">' +
          '<strong class="ind-val">' + esc(it.value) + '</strong> ' +
          '<span class="ind-unit">' + esc(it.unit) + '</span>' +
        '</div>' +
      '</a>';
    }
    html += '</div>';
    return html;
  }

  function searchIndicators(q) {
    state.query = String(q === undefined || q === null ? '' : q);
    var box = document.getElementById('indicator-list');
    if (!box) return;
    var term = state.query.trim().toLowerCase();
    var filtered = NUSA.indicators.filter(function (item) {
      if (!term) return true;
      var hay = (item.title + ' ' + item.value + ' ' + item.unit + ' ' + item.year + ' ' + item.source + ' ' + item.id).toLowerCase();
      return hay.indexOf(term) !== -1;
    });
    box.innerHTML = renderIndicatorItems(filtered);
    var countEl = document.getElementById('indicator-count');
    if (countEl) {
      countEl.textContent = filtered.length + ' dari ' + NUSA.indicators.length + ' indikator ditampilkan';
    }
  }

  function compareProvinces(a, b) {
    state.provA = a;
    state.provB = b;
    var selA = document.getElementById('prov-a');
    var selB = document.getElementById('prov-b');
    if (selA && selA.value !== a) selA.value = a;
    if (selB && selB.value !== b) selB.value = b;

    var out = document.getElementById('compare-out');
    if (!out) return;

    if (!a || !b || a === b) {
      out.innerHTML = '<p class="warn-note" role="status">Pilih dua provinsi berbeda.</p>';
      return;
    }

    var ranked = sortedProvinces();
    var pa = null, pb = null, rankA = 0, rankB = 0;
    for (var i = 0; i < ranked.length; i++) {
      if (ranked[i].name === a) { pa = ranked[i]; rankA = i + 1; }
      if (ranked[i].name === b) { pb = ranked[i]; rankB = i + 1; }
    }
    if (!pa || !pb) {
      out.innerHTML = '<p class="warn-note" role="status">Data provinsi tidak ditemukan.</p>';
      return;
    }

    var nat2024 = 75.02;
    var mean2024 = NUSA.hdi.provMean2024;
    var diff = pa.ipm - pb.ipm;
    var diffStr = (diff > 0 ? '+' : '') + fmt(diff, 2) + ' poin';

    out.innerHTML =
      '<div class="compare-grid">' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h3>Grafik Perbandingan IPM Provinsi (2024)</h3>' +
              '<p class="chart-sub">Sumber: BPS · Tahun 2024 (dibandingkan terhadap Nasional &amp; Rata-rata Provinsi)</p>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-compare-hbar" aria-label="Perbandingan IPM dua provinsi"></canvas></div>' +
        '</div>' +
        '<div class="table-card">' +
          '<h3>Tabel Rincian Komparasi</h3>' +
          '<div class="table-wrap">' +
            '<table>' +
              '<thead><tr><th>Metrik (BPS 2024)</th><th>' + esc(pa.name) + '</th><th>' + esc(pb.name) + '</th></tr></thead>' +
              '<tbody>' +
                '<tr><td>Skor IPM 2024</td><td class="num"><strong>' + fmt(pa.ipm, 2) + '</strong></td><td class="num"><strong>' + fmt(pb.ipm, 2) + '</strong></td></tr>' +
                '<tr><td>Peringkat Nasional (38 Prov.)</td><td class="num">#' + rankA + '</td><td class="num">#' + rankB + '</td></tr>' +
                '<tr><td>Kategori Capaian BPS</td><td>' + ipmTier(pa.ipm) + '</td><td>' + ipmTier(pb.ipm) + '</td></tr>' +
                '<tr><td>Selisih vs Nasional (75,02)</td><td class="num">' + (pa.ipm - nat2024 >= 0 ? '+' : '') + fmt(pa.ipm - nat2024, 2) + '</td><td class="num">' + (pb.ipm - nat2024 >= 0 ? '+' : '') + fmt(pb.ipm - nat2024, 2) + '</td></tr>' +
                '<tr><td>Selisih vs Rata-rata Prov. (73,50)</td><td class="num">' + (pa.ipm - mean2024 >= 0 ? '+' : '') + fmt(pa.ipm - mean2024, 2) + '</td><td class="num">' + (pb.ipm - mean2024 >= 0 ? '+' : '') + fmt(pb.ipm - mean2024, 2) + '</td></tr>' +
                '<tr><td>Selisih Langsung (' + esc(pa.name) + ' − ' + esc(pb.name) + ')</td><td class="num" colspan="2"><strong>' + diffStr + '</strong> (Sumber: BPS, 2024)</td></tr>' +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</div>';

    var c = document.getElementById('chart-compare-hbar');
    Charts.hbar(
      c,
      [pa.name, pb.name, 'IPM Nasional', 'Rata-rata Prov.'],
      [pa.ipm, pb.ipm, nat2024, mean2024],
      { color: '#0C4A4A', unit: '', decimals: 2 }
    );
  }

  function renderHome(main) {
    main.innerHTML =
      '<section class="hero-band">' +
        '<div class="hero-copy">' +
          '<p class="eyebrow">Ikhtisar Statistik Nasional · Republik Indonesia</p>' +
          '<h1>Potret Data Pembangunan Nusantara</h1>' +
          '<p class="lead">Ringkasan terverifikasi indikator kependudukan, produk domestik bruto, harga konsumen, ketenagakerjaan, kemiskinan, dan pembangunan manusia di <strong>' + fmt(NUSA.meta.provincesCount, 0) + ' provinsi</strong> dan <strong>' + fmt(NUSA.meta.islandsCount, 0) + ' pulau</strong> (BIG 2024) dengan luas daratan <strong>' + fmt(NUSA.meta.landAreaKm2, 2) + ' km²</strong> (BPS 2024).</p>' +
        '</div>' +
        '<div class="cards-grid">' +
          '<a class="stat-card" href="#/demografi">' +
            '<div class="stat-top"><span class="stat-label">Penduduk</span><span class="stat-year">2025 · BPS</span></div>' +
            '<div class="stat-value">284,44 <span class="stat-unit">jt</span></div>' +
            '<div class="stat-foot">2024: 281,60 jt · Proyeksi 2026: 287,20 jt</div>' +
          '</a>' +
          '<a class="stat-card accent" href="#/ekonomi">' +
            '<div class="stat-top"><span class="stat-label">PDB Harga Berlaku</span><span class="stat-year">2025 · BPS</span></div>' +
            '<div class="stat-value">Rp23.821,1 <span class="stat-unit">T</span></div>' +
            '<div class="stat-foot">2024: Rp22.139 T · tumbuh 5,11%</div>' +
          '</a>' +
          '<a class="stat-card" href="#/ekonomi">' +
            '<div class="stat-top"><span class="stat-label">Inflasi YoY</span><span class="stat-year">Des 2024 · BPS</span></div>' +
            '<div class="stat-value">1,57<span class="stat-unit">%</span></div>' +
            '<div class="stat-foot">Turun dari 2,61% (Des 2023)</div>' +
          '</a>' +
          '<a class="stat-card" href="#/tenaga-kerja">' +
            '<div class="stat-top"><span class="stat-label">Pengangguran (TPT)</span><span class="stat-year">Agu 2025 · BPS</span></div>' +
            '<div class="stat-value">4,85<span class="stat-unit">%</span></div>' +
            '<div class="stat-foot">Agu 2024: 4,91% · Agu 2026: 4,75%</div>' +
          '</a>' +
          '<a class="stat-card" href="#/kemiskinan">' +
            '<div class="stat-top"><span class="stat-label">Kemiskinan</span><span class="stat-year">Mar 2026 · BPS</span></div>' +
            '<div class="stat-value">8,07<span class="stat-unit">%</span></div>' +
            '<div class="stat-foot">22,93 jt jiwa · Sep 2024: 8,57%</div>' +
          '</a>' +
          '<a class="stat-card accent" href="#/ipm">' +
            '<div class="stat-top"><span class="stat-label">IPM Nasional</span><span class="stat-year">2025 · BPS</span></div>' +
            '<div class="stat-value">75,90</div>' +
            '<div class="stat-foot">Kategori Tinggi · 2024: 75,02</div>' +
          '</a>' +
        '</div>' +
      '</section>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2>Tren Jumlah Penduduk (2020–2026)</h2>' +
              '<p class="chart-sub">Juta jiwa · Sumber: BPS (2020–2026)</p>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-home-pop" aria-label="Grafik tren penduduk Indonesia"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2>Sebaran Penduduk Pulau Besar (2025)</h2>' +
              '<p class="chart-sub">Porsi nasional (%) 2025 · Sumber: BPS, Statistik 80 Tahun Indonesia Merdeka</p>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-home-islands" aria-label="Diagram donat sebaran pulau"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="search-section">' +
        '<div class="search-head">' +
          '<div>' +
            '<h2>Pencarian Cepat Indikator Utama</h2>' +
            '<p class="section-sub" id="indicator-count"></p>' +
          '</div>' +
          '<div class="search-box-wrap">' +
            '<label class="sr-only" for="indicator-search">Cari indikator</label>' +
            '<input type="search" id="indicator-search" class="search-input" value="' + esc(state.query) + '" placeholder="Cari indikator (mis. inflasi, PDB, kemiskinan, IPM, 2026)..." autocomplete="off">' +
          '</div>' +
        '</div>' +
        '<div id="indicator-list"></div>' +
      '</section>' +

      '<section class="sorotan-card">' +
        '<div class="sorotan-head">' +
          '<div>' +
            '<p class="eyebrow">Sorotan Kewilayahan · BPS 2024</p>' +
            '<h2>Rentang Capaian Pembangunan Manusia Antarprovinsi</h2>' +
          '</div>' +
          '<a class="btn-link" href="#/provinsi">Bandingkan 38 Provinsi →</a>' +
        '</div>' +
        '<div class="sorotan-bars">' +
          '<div class="sorotan-row">' +
            '<div class="sorotan-meta"><span>IPM Tertinggi: <strong>DKI Jakarta</strong> (BPS 2024)</span><strong>84,15</strong></div>' +
            '<div class="meter"><span class="meter-fill high" style="width:84.15%"></span></div>' +
          '</div>' +
          '<div class="sorotan-row">' +
            '<div class="sorotan-meta"><span>Rata-rata Provinsi: <strong>73,50</strong> · Median Provinsi: <strong>74,08</strong> (BPS 2024)</span><strong>75,02 Nasional</strong></div>' +
            '<div class="meter"><span class="meter-fill mid" style="width:75.02%"></span></div>' +
          '</div>' +
          '<div class="sorotan-row">' +
            '<div class="sorotan-meta"><span>IPM Terendah: <strong>Papua Pegunungan</strong> (BPS 2024)</span><strong>54,43</strong></div>' +
            '<div class="meter"><span class="meter-fill low" style="width:54.43%"></span></div>' +
          '</div>' +
        '</div>' +
      '</section>';

    var input = document.getElementById('indicator-search');
    if (input) {
      input.addEventListener('input', function () {
        App.searchIndicators(input.value);
      });
    }
    searchIndicators(state.query);

    state.drawCharts = function () {
      Charts.line(
        document.getElementById('chart-home-pop'),
        NUSA.population.years.map(String),
        NUSA.population.values,
        { color: '#0C4A4A', unit: 'jt', decimals: 2 }
      );
      Charts.donut(
        document.getElementById('chart-home-islands'),
        NUSA.islands.map(function (d) { return d.name === 'Bali & Nusa Tenggara' ? 'Bali & NT' : d.name; }),
        NUSA.islands.map(function (d) { return d.share; }),
        { unit: '%', decimals: 2 }
      );
    };
    state.drawCharts();
  }

  function renderDemografi(main) {
    var gYears = Object.keys(NUSA.population.growth).sort(function (a, b) { return Number(a) - Number(b); });
    var gVals = gYears.map(function (y) { return NUSA.population.growth[y]; });

    var rowsHtml = '';
    for (var i = 0; i < NUSA.population.years.length; i++) {
      var yr = NUSA.population.years[i];
      var gr = NUSA.population.growth[yr];
      rowsHtml += '<tr>' +
        '<td>' + yr + '</td>' +
        '<td class="num">' + fmt(NUSA.population.values[i], 2) + '</td>' +
        '<td class="num">' + (gr !== undefined ? fmt(gr, 2) + '%' : '—') + '</td>' +
        '<td>BPS</td>' +
      '</tr>';
    }

    var islandRows = '';
    for (var j = 0; j < NUSA.islands.length; j++) {
      var isl = NUSA.islands[j];
      islandRows += '<tr>' +
        '<td>' + esc(isl.name) + '</td>' +
        '<td class="num">' + fmt(isl.pop, 2) + '</td>' +
        '<td class="num">' + fmt(isl.share, 2) + '%</td>' +
        '<td>2025 · BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 01 · Kependudukan &amp; Geografi</p>' +
        '<h1>Demografi &amp; Sebaran Wilayah Indonesia</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Penduduk 2024</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">281,60 <span class="stat-unit">jt</span></div><div class="stat-foot">Naik dari 270,20 jt (2020)</div></div>' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">Penduduk 2026</span><span class="stat-year">2026 · BPS</span></div><div class="stat-value">287,20 <span class="stat-unit">jt</span></div><div class="stat-foot">2025: 284,44 juta jiwa</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Laju Pertumbuhan</span><span class="stat-year">2026 · BPS</span></div><div class="stat-value">0,97<span class="stat-unit">%</span></div><div class="stat-foot">2022: 1,13% · 2024: 1,04%</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Wilayah Administratif</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">38 <span class="stat-unit">prov</span></div><div class="stat-foot">17.380 pulau (BIG) · 1.890.179,78 km² (BPS)</div></div>' +
      '</div>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2 id="pop-chart-title">Populasi Indonesia</h2>' +
              '<p class="chart-sub" id="pop-chart-sub">Sumber: BPS (2020–2026)</p>' +
            '</div>' +
            '<div class="toggle-group" role="group" aria-label="Mode grafik penduduk">' +
              '<button type="button" class="toggle-btn' + (state.popMode === 'pop' ? ' active' : '') + '" data-mode="pop">Juta jiwa</button>' +
              '<button type="button" class="toggle-btn' + (state.popMode === 'growth' ? ' active' : '') + '" data-mode="growth">Laju %</button>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-demo-pop" aria-label="Grafik demografi Indonesia"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2>Jumlah Penduduk Menurut Pulau (2025)</h2>' +
              '<p class="chart-sub">Juta jiwa pertengahan 2024 · Sumber: BPS</p>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-demo-islands" aria-label="Grafik horizontal pulau"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Demografi</h2>' +
        '<p>Populasi Indonesia bertambah secara konsisten dari 270,20 juta jiwa pada 2020 menjadi 281,60 juta jiwa pada 2024 dan diproyeksikan mencapai 287,20 juta jiwa pada 2026. Meskipun jumlah absolut meningkat, laju pertumbuhan tahunan melambat secara terukur dari 1,13% pada 2022 menjadi 0,97% pada 2026 seiring transisi demografi nasional. Distribusi spasial masih terpusat di Pulau Jawa (55,58% atau 158,09 juta jiwa) dan Sumatra (21,89% atau 62,26 juta jiwa) dari keseluruhan daratan seluas 1.890.179,78 km².</p>' +
      '</section>' +

      '<section class="tables-two">' +
        '<div class="table-card">' +
          '<h2>Tabel Seri Penduduk &amp; Laju Pertumbuhan</h2>' +
          '<div class="table-wrap">' +
            '<table><thead><tr><th>Tahun</th><th class="num">Penduduk (juta jiwa)</th><th class="num">Laju (%)</th><th>Sumber</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
          '</div>' +
        '</div>' +
        '<div class="table-card">' +
          '<h2>Tabel Sebaran Pulau Besar (2025 · BPS)</h2>' +
          '<div class="table-wrap">' +
            '<table><thead><tr><th>Pulau</th><th class="num">Penduduk (juta)</th><th class="num">Porsi (%)</th><th>Periode &amp; Sumber</th></tr></thead><tbody>' + islandRows + '</tbody></table>' +
          '</div>' +
        '</div>' +
      '</section>';

    function drawPopChart() {
      var titleEl = document.getElementById('pop-chart-title');
      var subEl = document.getElementById('pop-chart-sub');
      var c = document.getElementById('chart-demo-pop');
      if (state.popMode === 'growth') {
        if (titleEl) titleEl.textContent = 'Laju Pertumbuhan Penduduk (%)';
        if (subEl) subEl.textContent = 'Persen per tahun (2022–2026) · Sumber: BPS';
        Charts.bar(c, gYears, gVals, { color: '#E8A33D', unit: '%', decimals: 2 });
      } else {
        if (titleEl) titleEl.textContent = 'Jumlah Penduduk Nasional (Juta jiwa)';
        if (subEl) subEl.textContent = 'Juta jiwa (2020–2026) · Sumber: BPS';
        Charts.line(c, NUSA.population.years.map(String), NUSA.population.values, { color: '#0C4A4A', unit: 'jt', decimals: 2 });
      }
    }

    var btns = main.querySelectorAll('.toggle-btn[data-mode]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function () {
        state.popMode = this.getAttribute('data-mode');
        for (var k = 0; k < btns.length; k++) {
          btns[k].classList.toggle('active', btns[k].getAttribute('data-mode') === state.popMode);
        }
        drawPopChart();
      });
    }

    state.drawCharts = function () {
      drawPopChart();
      Charts.hbar(
        document.getElementById('chart-demo-islands'),
        NUSA.islands.map(function (d) { return d.name === 'Bali & Nusa Tenggara' ? 'Bali & NT' : d.name; }),
        NUSA.islands.map(function (d) { return d.pop; }),
        { color: '#2A7B76', unit: 'jt', decimals: 2 }
      );
    };
    state.drawCharts();
  }

  function renderEkonomi(main) {
    var nomMap = {};
    var nomYrs = NUSA.gdp.nominalYears || NUSA.gdp.years.slice(-NUSA.gdp.nominal.length);
    for (var m = 0; m < nomYrs.length; m++) nomMap[nomYrs[m]] = NUSA.gdp.nominal[m];
    var infMap = {};
    for (var f = 0; f < NUSA.inflation.years.length; f++) infMap[NUSA.inflation.years[f]] = NUSA.inflation.values[f];
    var expMap = {}, impMap = {};
    for (var t = 0; t < NUSA.trade.years.length; t++) {
      expMap[NUSA.trade.years[t]] = NUSA.trade.exports[t];
      impMap[NUSA.trade.years[t]] = NUSA.trade.imports[t];
    }

    var tableRows = '';
    for (var i = 0; i < NUSA.gdp.years.length; i++) {
      var y = NUSA.gdp.years[i];
      var nv = nomMap[y];
      var gv = NUSA.gdp.growth[i];
      var iv = infMap[y];
      var ev = expMap[y];
      var mv = impMap[y];
      tableRows += '<tr>' +
        '<td>' + y + '</td>' +
        '<td class="num">' + (nv !== undefined ? fmt(nv, nv % 1 === 0 ? 0 : 1) : '—') + '</td>' +
        '<td class="num ' + (gv < 0 ? 'neg-text' : '') + '">' + fmt(gv, 2) + '%</td>' +
        '<td class="num">' + (iv !== undefined ? fmt(iv, 2) + '%' : '—') + '</td>' +
        '<td class="num">' + (ev !== undefined ? fmt(ev, 2) : '—') + '</td>' +
        '<td class="num">' + (mv !== undefined ? fmt(mv, 2) : '—') + '</td>' +
        '<td>BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 02 · Makroekonomi, Harga &amp; Neraca Luar Negeri</p>' +
        '<h1>Produk Domestik Bruto, Inflasi &amp; Perdagangan</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">PDB Berlaku 2025</span><span class="stat-year">2025 · BPS</span></div><div class="stat-value">Rp23.821,1 <span class="stat-unit">T</span></div><div class="stat-foot">2024: Rp22.139 T · 2023: Rp20.892 T</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Pertumbuhan PDB</span><span class="stat-year">2025 · BPS</span></div><div class="stat-value">5,11<span class="stat-unit">%</span></div><div class="stat-foot">2024: 5,03% · Kontraksi 2020: -2,07%</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">PDB per Kapita</span><span class="stat-year">2025 · BPS</span></div><div class="stat-value">' + esc(NUSA.gdp.perCapita[2025].idr) + '</div><div class="stat-foot">' + esc(NUSA.gdp.perCapita[2025].usd) + ' (2024: ' + esc(NUSA.gdp.perCapita[2024].idr) + ')</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Surplus Dagang 2024</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">US$31,04 <span class="stat-unit">M</span></div><div class="stat-foot">Cadev US$155,72 M (BPS) · FDI US$60,01 M (BKPM)</div></div>' +
      '</div>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2 id="gdp-chart-title">Kinerja Produk Domestik Bruto</h2>' +
              '<p class="chart-sub" id="gdp-chart-sub">Sumber: BPS</p>' +
            '</div>' +
            '<div class="toggle-group" role="group" aria-label="Mode grafik PDB">' +
              '<button type="button" class="toggle-btn' + (state.gdpMode === 'nominal' ? ' active' : '') + '" data-gdp="nominal">Rp triliun</button>' +
              '<button type="button" class="toggle-btn' + (state.gdpMode === 'growth' ? ' active' : '') + '" data-gdp="growth">Pertumbuhan %</button>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-eko-gdp" aria-label="Grafik PDB Indonesia"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head">' +
            '<div>' +
              '<h2>Inflasi Tahunan YoY Desember (2020–2024)</h2>' +
              '<p class="chart-sub">Persen (%) · Sumber: BPS (2020–2024)</p>' +
            '</div>' +
          '</div>' +
          '<div class="canvas-wrap"><canvas id="chart-eko-inf" aria-label="Grafik inflasi tahunan"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Ekonomi</h2>' +
        '<p>Perekonomian Indonesia pulih kuat dari kontraksi pandemi -2,07% pada 2020 menuju ekspansi stabil di kisaran 5%, mencapai pertumbuhan 5,11% dengan nilai PDB harga berlaku Rp23.821,1 triliun pada 2025 (PDB per kapita Rp83,7 juta atau US$5.083,4). Tekanan harga konsumen berhasil diredam dari puncak inflasi 5,51% (Desember 2022) menjadi 1,57% pada Desember 2024. Dari sisi eksternal, ekspor 2024 sebesar US$264,70 miliar (nonmigas US$248,83 miliar) melampaui impor US$233,66 miliar sehingga menghasilkan surplus US$31,04 miliar, ditopang cadangan devisa US$155,72 miliar (BPS) dan arus FDI US$60,01 miliar (BKPM, 2024).</p>' +
      '</section>' +

      '<section class="table-card">' +
        '<h2>Tabel Ringkasan Makroekonomi &amp; Perdagangan Luar Negeri (2020–2025)</h2>' +
        '<p class="section-sub">PDB per kapita 2024: Rp78,6 juta (US$4.960,3) · 2025: Rp83,7 juta (US$5.083,4) · Ekspor nonmigas 2024: US$248,83 miliar (Sumber: BPS)</p>' +
        '<div class="table-wrap">' +
          '<table>' +
            '<thead><tr><th>Tahun</th><th class="num">PDB Berlaku (Rp T)</th><th class="num">Pertumbuhan (%)</th><th class="num">Inflasi Des (%)</th><th class="num">Ekspor (US$ M)</th><th class="num">Impor (US$ M)</th><th>Sumber</th></tr></thead>' +
            '<tbody>' + tableRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>';

    function drawGdpChart() {
      var titleEl = document.getElementById('gdp-chart-title');
      var subEl = document.getElementById('gdp-chart-sub');
      var c = document.getElementById('chart-eko-gdp');
      if (state.gdpMode === 'growth') {
        if (titleEl) titleEl.textContent = 'Pertumbuhan Ekonomi Nasional (2020–2025)';
        if (subEl) subEl.textContent = 'Laju pertumbuhan PDB riil (%) · Sumber: BPS';
        Charts.bar(c, NUSA.gdp.years.map(String), NUSA.gdp.growth, { color: '#0C4A4A', unit: '%', decimals: 2 });
      } else {
        if (titleEl) titleEl.textContent = 'PDB Atas Dasar Harga Berlaku (2023–2025)';
        if (subEl) subEl.textContent = 'Nilai nominal (Rp triliun) · Sumber: BPS';
        Charts.bar(c, nomYrs.map(String), NUSA.gdp.nominal, { color: '#0C4A4A', unit: 'T' });
      }
    }

    var btns = main.querySelectorAll('.toggle-btn[data-gdp]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function () {
        state.gdpMode = this.getAttribute('data-gdp');
        for (var k = 0; k < btns.length; k++) {
          btns[k].classList.toggle('active', btns[k].getAttribute('data-gdp') === state.gdpMode);
        }
        drawGdpChart();
      });
    }

    state.drawCharts = function () {
      drawGdpChart();
      Charts.line(
        document.getElementById('chart-eko-inf'),
        NUSA.inflation.years.map(String),
        NUSA.inflation.values,
        { color: '#E8A33D', unit: '%', decimals: 2 }
      );
    };
    state.drawCharts();
  }

  function renderTenagaKerja(main) {
    var rows = '';
    for (var i = 0; i < NUSA.jobs.tptYears.length; i++) {
      var yr = NUSA.jobs.tptYears[i];
      var note = yr === 2024
        ? 'Usia kerja 215,37 jt; Penganggur 7,47 jt'
        : (yr === 2026 ? 'Rata-rata upah buruh ' + NUSA.jobs.wage2026 + '/bulan' : 'Sakernas Agustus');
      rows += '<tr>' +
        '<td>Agustus ' + yr + '</td>' +
        '<td class="num">' + fmt(NUSA.jobs.tpt[i], 2) + '%</td>' +
        '<td>' + esc(note) + '</td>' +
        '<td>BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 03 · Pasar Kerja &amp; Kesejahteraan Pekerja</p>' +
        '<h1>Ketenagakerjaan &amp; Tingkat Pengangguran</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">TPT Agustus 2026</span><span class="stat-year">Agu 2026 · BPS</span></div><div class="stat-value">4,75<span class="stat-unit">%</span></div><div class="stat-foot">Agu 2025: 4,85% · Agu 2024: 4,91%</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Penduduk Usia Kerja</span><span class="stat-year">Agu 2024 · BPS</span></div><div class="stat-value">215,37 <span class="stat-unit">jt</span></div><div class="stat-foot">Basis demografi usia produktif</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Jumlah Penganggur</span><span class="stat-year">Agu 2024 · BPS</span></div><div class="stat-value">7,47 <span class="stat-unit">jt</span></div><div class="stat-foot">Setara TPT 4,91% (Agu 2024)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Rata-rata Upah Buruh</span><span class="stat-year">Agu 2026 · BPS</span></div><div class="stat-value">' + esc(NUSA.jobs.wage2026) + '</div><div class="stat-foot">Rata-rata per bulan nasional</div></div>' +
      '</div>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>Tren TPT Agustus (2020–2026)</h2><p class="chart-sub">Tingkat Pengangguran Terbuka (%) · Sumber: BPS</p></div></div>' +
          '<div class="canvas-wrap"><canvas id="chart-jobs-tpt" aria-label="Grafik garis TPT"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>Skala Usia Kerja &amp; Penganggur (Agustus 2024)</h2><p class="chart-sub">Juta orang · Sumber: BPS (Agustus 2024)</p></div></div>' +
          '<div class="canvas-wrap"><canvas id="chart-jobs-scale" aria-label="Perbandingan usia kerja dan penganggur"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Ketenagakerjaan</h2>' +
        '<p>Pasar tenaga kerja nasional mencatat pemulihan berkelanjutan selama enam tahun berturut-turut, ditunjukkan oleh penurunan Tingkat Pengangguran Terbuka (TPT) dari 7,07% pada Agustus 2020 menjadi 4,91% pada Agustus 2024 dan mencapai 4,75% pada Agustus 2026. Pada posisi Agustus 2024, terdapat 7,47 juta penganggur dari total 215,37 juta penduduk usia kerja di seluruh Indonesia. Sejalan dengan membaiknya penyerapan tenaga kerja, rata-rata upah buruh nasional tercatat sebesar Rp3,42 juta per bulan pada Agustus 2026.</p>' +
      '</section>' +

      '<section class="table-card">' +
        '<h2>Tabel Indikator Ketenagakerjaan Sakernas Agustus (2020–2026)</h2>' +
        '<div class="table-wrap">' +
          '<table><thead><tr><th>Periode</th><th class="num">TPT (%)</th><th>Keterangan Indikator</th><th>Sumber</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '</div>' +
      '</section>';

    state.drawCharts = function () {
      Charts.line(
        document.getElementById('chart-jobs-tpt'),
        NUSA.jobs.tptYears.map(String),
        NUSA.jobs.tpt,
        { color: '#0C4A4A', unit: '%', decimals: 2 }
      );
      Charts.hbar(
        document.getElementById('chart-jobs-scale'),
        ['Usia Kerja 2024', 'Penganggur 2024'],
        [NUSA.jobs.workingAge2024, NUSA.jobs.unemployed2024],
        { color: '#2A7B76', unit: 'jt', decimals: 2 }
      );
    };
    state.drawCharts();
  }

  function renderKemiskinan(main) {
    var pts = NUSA.poverty.points;
    var milPts = pts.filter(function (p) { return p.millions !== null; });
    var rows = '';
    for (var i = 0; i < pts.length; i++) {
      rows += '<tr>' +
        '<td>' + esc(pts[i].label) + '</td>' +
        '<td class="num">' + fmt(pts[i].pct, 2) + '%</td>' +
        '<td class="num">' + (pts[i].millions !== null ? fmt(pts[i].millions, 2) + ' juta' : '—') + '</td>' +
        '<td>' + (pts[i].label === 'Mar 2026' ? 'Garis kemiskinan ' + NUSA.poverty.line2026 + '/kapita/bln' : 'Susenas BPS') + '</td>' +
        '<td>BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 04 · Perlindungan Sosial &amp; Kesejahteraan Rumah Tangga</p>' +
        '<h1>Tingkat Kemiskinan &amp; Garis Kemiskinan</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">Kemiskinan Mar 2026</span><span class="stat-year">Mar 2026 · BPS</span></div><div class="stat-value">8,07<span class="stat-unit">%</span></div><div class="stat-foot">22,93 juta jiwa penduduk miskin</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Kemiskinan Sep 2024</span><span class="stat-year">Sep 2024 · BPS</span></div><div class="stat-value">8,57<span class="stat-unit">%</span></div><div class="stat-foot">24,06 juta jiwa (Mar 2024: 9,03%)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Penurunan 2 Tahun</span><span class="stat-year">2024–2026 · BPS</span></div><div class="stat-value">-0,96 <span class="stat-unit">poin</span></div><div class="stat-foot">Berkurang 2,29 juta jiwa dari Mar 2024</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Garis Kemiskinan</span><span class="stat-year">Mar 2026 · BPS</span></div><div class="stat-value">' + esc(NUSA.poverty.line2026) + '</div><div class="stat-foot">Per kapita per bulan</div></div>' +
      '</div>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>Persentase Penduduk Miskin (Mar 2024 – Mar 2026)</h2><p class="chart-sub">Persen penduduk (%) · Sumber: BPS</p></div></div>' +
          '<div class="canvas-wrap"><canvas id="chart-pov-pct" aria-label="Grafik persentase kemiskinan"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>Jumlah Penduduk Miskin (Juta Jiwa)</h2><p class="chart-sub">Periode dengan rincian jumlah jiwa · Sumber: BPS</p></div></div>' +
          '<div class="canvas-wrap"><canvas id="chart-pov-mil" aria-label="Grafik jumlah penduduk miskin"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Kemiskinan</h2>' +
        '<p>Persentase penduduk miskin di Indonesia menurun secara berkesinambungan pada lima periode survei berturut-turut, bergerak dari 9,03% (25,22 juta jiwa) pada Maret 2024 menjadi 8,57% (24,06 juta jiwa) pada September 2024, lalu 8,47% (Maret 2025), 8,25% (September 2025), hingga 8,07% pada Maret 2026. Secara absolut, jumlah penduduk miskin pada Maret 2026 tercatat 22,93 juta jiwa atau berkurang 2,29 juta jiwa dibandingkan Maret 2024. Ambang batas pengeluaran minimum (Garis Kemiskinan) nasional pada Maret 2026 ditetapkan sebesar Rp669.235 per kapita per bulan.</p>' +
      '</section>' +

      '<section class="table-card">' +
        '<h2>Tabel Seri Kemiskinan Nasional Susenas (2024–2026)</h2>' +
        '<div class="table-wrap">' +
          '<table><thead><tr><th>Periode</th><th class="num">Penduduk Miskin (%)</th><th class="num">Jumlah (Juta Jiwa)</th><th>Catatan</th><th>Sumber</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '</div>' +
      '</section>';

    state.drawCharts = function () {
      Charts.line(
        document.getElementById('chart-pov-pct'),
        pts.map(function (p) { return p.label; }),
        pts.map(function (p) { return p.pct; }),
        { color: '#D46A43', unit: '%', decimals: 2 }
      );
      Charts.bar(
        document.getElementById('chart-pov-mil'),
        milPts.map(function (p) { return p.label; }),
        milPts.map(function (p) { return p.millions; }),
        { color: '#0C4A4A', unit: 'jt', decimals: 2 }
      );
    };
    state.drawCharts();
  }

  function renderIpm(main) {
    var ranked = sortedProvinces();
    var extremes = ranked.slice(0, 4).concat(ranked.slice(-4));
    var c24 = NUSA.hdi.components2024;

    var rows = '';
    for (var i = 0; i < NUSA.hdi.points.length; i++) {
      var pt = NUSA.hdi.points[i];
      rows += '<tr>' +
        '<td>' + pt.year + '</td>' +
        '<td class="num"><strong>' + fmt(pt.value, 2) + '</strong></td>' +
        '<td>' + ipmTier(pt.value) + '</td>' +
        '<td>BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 05 · Kualitas Kesehatan, Pendidikan &amp; Standar Hidup</p>' +
        '<h1>Indeks Pembangunan Manusia (IPM)</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">IPM Nasional 2025</span><span class="stat-year">2025 · BPS</span></div><div class="stat-value">75,90</div><div class="stat-foot">Kategori Tinggi (2024: 75,02)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Umur Harapan Hidup</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">74,15 <span class="stat-unit">thn</span></div><div class="stat-foot">Dimensi umur panjang &amp; hidup sehat</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Lama Sekolah (HLS / RLS)</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">13,21 <span class="stat-unit">/ 8,85 thn</span></div><div class="stat-foot">Harapan vs rata-rata lama sekolah</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Pengeluaran Disesuaikan</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">' + esc(c24.spending) + '</div><div class="stat-foot">Per kapita per tahun (riil)</div></div>' +
      '</div>' +

      '<section class="charts-two">' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>Perkembangan IPM Nasional (2020–2025)</h2><p class="chart-sub">Poin indeks (kategori Tinggi ≥ 70) · Tahun observasi 2020, 2023–2025 · Sumber: BPS</p></div></div>' +
          '<div class="canvas-wrap"><canvas id="chart-ipm-nat" aria-label="Grafik tren IPM nasional"></canvas></div>' +
        '</div>' +
        '<div class="chart-card">' +
          '<div class="chart-head"><div><h2>4 Provinsi Tertinggi &amp; 4 Terendah (2024)</h2><p class="chart-sub">Skor IPM provinsi · Sumber: BPS (2024)</p></div></div>' +
          '<div class="canvas-wrap canvas-tall"><canvas id="chart-ipm-ext" aria-label="Grafik provinsi tertinggi dan terendah"></canvas></div>' +
        '</div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Pembangunan Manusia</h2>' +
        '<p>IPM Indonesia meningkat secara konsisten dari 72,81 pada 2020 menjadi 75,02 pada 2024 dan menembus 75,90 pada 2025 dalam kelompok kategori tinggi. Capaian tahun 2024 ditopang oleh umur harapan hidup saat lahir 74,15 tahun, harapan lama sekolah 13,21 tahun, rata-rata lama sekolah penduduk dewasa 8,85 tahun, serta pengeluaran riil per kapita disesuaikan sebesar Rp12,34 juta per tahun. Di tingkat daerah, rata-rata IPM 38 provinsi berada pada 73,50 (median 74,08), menandakan perlunya percepatan layanan pendidikan dan kesehatan dasar di wilayah timur.</p>' +
      '</section>' +

      '<section class="tables-two">' +
        '<div class="table-card">' +
          '<h2>Tabel Seri IPM Nasional</h2>' +
          '<div class="table-wrap">' +
            '<table><thead><tr><th>Tahun</th><th class="num">Skor IPM</th><th>Kategori BPS</th><th>Sumber</th></tr></thead><tbody>' + rows + '</tbody></table>' +
          '</div>' +
        '</div>' +
        '<div class="table-card">' +
          '<h2>Komponen Pembentuk IPM Nasional (2024)</h2>' +
          '<div class="table-wrap">' +
            '<table><thead><tr><th>Komponen</th><th class="num">Nilai</th><th>Tahun &amp; Sumber</th></tr></thead><tbody>' +
              '<tr><td>Umur Harapan Hidup saat Lahir (UHH)</td><td class="num">' + fmt(c24.life, 2) + ' tahun</td><td>2024 · BPS</td></tr>' +
              '<tr><td>Harapan Lama Sekolah (HLS)</td><td class="num">' + fmt(c24.hls, 2) + ' tahun</td><td>2024 · BPS</td></tr>' +
              '<tr><td>Rata-rata Lama Sekolah (RLS)</td><td class="num">' + fmt(c24.rls, 2) + ' tahun</td><td>2024 · BPS</td></tr>' +
              '<tr><td>Pengeluaran per Kapita Disesuaikan</td><td class="num">' + esc(c24.spending) + '/tahun</td><td>2024 · BPS</td></tr>' +
              '<tr><td>Rata-rata / Median 38 Provinsi</td><td class="num">73,50 / 74,08</td><td>2024 · BPS</td></tr>' +
            '</tbody></table>' +
          '</div>' +
        '</div>' +
      '</section>';

    state.drawCharts = function () {
      Charts.line(
        document.getElementById('chart-ipm-nat'),
        NUSA.hdi.points.map(function (p) { return String(p.year); }),
        NUSA.hdi.points.map(function (p) { return p.value; }),
        { color: '#0C4A4A', unit: '', decimals: 2, xValues: NUSA.hdi.points.map(function (p) { return p.year; }) }
      );
      Charts.hbar(
        document.getElementById('chart-ipm-ext'),
        extremes.map(function (p) { return p.name; }),
        extremes.map(function (p) { return p.ipm; }),
        { color: '#2A7B76', unit: '', decimals: 2, groupBreak: 4, lowColor: '#5A8F76' }
      );
    };
    state.drawCharts();
  }

  function renderProvinsi(main) {
    var ranked = sortedProvinces();
    var optsA = '', optsB = '';
    for (var i = 0; i < NUSA.hdi.provinces.length; i++) {
      var nm = NUSA.hdi.provinces[i].name;
      optsA += '<option value="' + esc(nm) + '"' + (nm === state.provA ? ' selected' : '') + '>' + esc(nm) + '</option>';
      optsB += '<option value="' + esc(nm) + '"' + (nm === state.provB ? ' selected' : '') + '>' + esc(nm) + '</option>';
    }

    var tiers = { 'Sangat Tinggi (≥80)': 0, 'Tinggi (70–79,99)': 0, 'Sedang (60–69,99)': 0, 'Rendah (<60)': 0 };
    var tableRows = '';
    for (var r = 0; r < ranked.length; r++) {
      var pv = ranked[r];
      if (pv.ipm >= 80) tiers['Sangat Tinggi (≥80)']++;
      else if (pv.ipm >= 70) tiers['Tinggi (70–79,99)']++;
      else if (pv.ipm >= 60) tiers['Sedang (60–69,99)']++;
      else tiers['Rendah (<60)']++;

      var delta = pv.ipm - NUSA.hdi.provMean2024;
      tableRows += '<tr>' +
        '<td class="num">' + (r + 1) + '</td>' +
        '<td><strong>' + esc(pv.name) + '</strong></td>' +
        '<td class="num">' + fmt(pv.ipm, 2) + '</td>' +
        '<td>' + ipmTier(pv.ipm) + '</td>' +
        '<td class="num">' + (delta >= 0 ? '+' : '') + fmt(delta, 2) + '</td>' +
        '<td>2024 · BPS</td>' +
      '</tr>';
    }

    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Tema 06 · Komparasi &amp; Peringkat Daerah</p>' +
        '<h1>Profil IPM 38 Provinsi Indonesia (2024)</h1>' +
      '</header>' +
      '<div class="cards-grid four">' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">Peringkat #1</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">84,15</div><div class="stat-foot">DKI Jakarta (Sangat Tinggi)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Peringkat #2</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">81,62</div><div class="stat-foot">DI Yogyakarta (Sangat Tinggi)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Rata-rata / Median</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">73,50</div><div class="stat-foot">Median 38 provinsi: 74,08</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Peringkat #38</span><span class="stat-year">2024 · BPS</span></div><div class="stat-value">54,43</div><div class="stat-foot">Papua Pegunungan (Selisih 29,72)</div></div>' +
      '</div>' +

      '<section class="compare-panel">' +
        '<div class="compare-controls">' +
          '<div>' +
            '<h2>Alat Banding Dua Provinsi</h2>' +
            '<p class="section-sub">Pilih dua provinsi untuk membandingkan skor IPM, peringkat, dan selisih terhadap rata-rata nasional (Sumber: BPS 2024).</p>' +
          '</div>' +
          '<div class="select-pair">' +
            '<div class="field">' +
              '<label for="prov-a">Provinsi Pertama</label>' +
              '<select id="prov-a">' + optsA + '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="prov-b">Provinsi Kedua</label>' +
              '<select id="prov-b">' + optsB + '</select>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="compare-out"></div>' +
      '</section>' +

      '<section class="chart-card single-gap">' +
        '<div class="chart-head"><div><h2>Jumlah Provinsi Menurut Kategori Capaian IPM (2024)</h2><p class="chart-sub">Distribusi 38 provinsi Indonesia · Sumber: BPS (2024)</p></div></div>' +
        '<div class="canvas-wrap"><canvas id="chart-prov-tiers" aria-label="Distribusi kategori IPM provinsi"></canvas></div>' +
      '</section>' +

      '<section class="insight-box">' +
        '<h2>Catatan Analisis Kewilayahan</h2>' +
        '<p>Sebanyak 32 dari 38 provinsi di Indonesia telah mencapai kategori IPM Tinggi atau Sangat Tinggi pada 2024, dipimpin oleh DKI Jakarta (84,15) dan DI Yogyakarta (81,62) yang melampaui ambang 80 poin. Sebaliknya, lima provinsi berada pada kategori Sedang dan satu provinsi—Papua Pegunungan (54,43)—masih berada pada kategori Rendah, termasuk provinsi-provinsi daerah otonom baru di Tanah Papua yang tengah membangun infrastruktur layanan dasar. Median provinsi sebesar 74,08 yang lebih tinggi daripada rata-rata aritmetika 73,50 mencerminkan tarikan ekor bawah dari ketimpangan ekstrem di wilayah pegunungan timur.</p>' +
      '</section>' +

      '<section class="table-card">' +
        '<h2>Tabel Peringkat Lengkap IPM 38 Provinsi Indonesia (2024)</h2>' +
        '<div class="table-wrap">' +
          '<table>' +
            '<thead><tr><th class="num"> Rank </th><th>Provinsi</th><th class="num">IPM 2024</th><th>Kategori</th><th class="num">vs Rata-rata (73,50)</th><th>Tahun &amp; Sumber</th></tr></thead>' +
            '<tbody>' + tableRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>';

    var selA = document.getElementById('prov-a');
    var selB = document.getElementById('prov-b');
    function onChange() {
      App.compareProvinces(selA.value, selB.value);
    }
    selA.addEventListener('change', onChange);
    selB.addEventListener('change', onChange);

    var tierKeys = Object.keys(tiers);
    var tierVals = tierKeys.map(function (k) { return tiers[k]; });

    state.drawCharts = function () {
      compareProvinces(state.provA, state.provB);
      Charts.bar(
        document.getElementById('chart-prov-tiers'),
        tierKeys,
        tierVals,
        { color: '#0C4A4A', unit: 'prov', decimals: 0 }
      );
    };
    state.drawCharts();
  }

  function renderSumber(main) {
    main.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Dokumentasi &amp; Keterbukaan Metodologi</p>' +
        '<h1>Sumber Data, Definisi &amp; Konvensi Statistik</h1>' +
      '</header>' +
      '<div class="cards-grid">' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Lembaga Sumber Resmi</span><span class="stat-year">Otoritas</span></div><div class="stat-value">BPS</div><div class="stat-foot">Badan Pusat Statistik Republik Indonesia</div></div>' +
        '<div class="stat-card accent"><div class="stat-top"><span class="stat-label">Cakupan Waktu</span><span class="stat-year">Seri Data</span></div><div class="stat-value">2020–2026</div><div class="stat-foot">Realisasi tahunan, semesteran &amp; proyeksi</div></div>' +
        '<div class="stat-card"><div class="stat-top"><span class="stat-label">Pembaruan Portal</span><span class="stat-year">NusaData</span></div><div class="stat-value">26 Nov 2026</div><div class="stat-foot">Arsitektur mandiri tanpa jaringan eksternal</div></div>' +
      '</div>' +

      '<section class="insight-box">' +
        '<h2>Konvensi Notasi &amp; Integritas Angka</h2>' +
        '<p>Seluruh angka pada portal NusaData menggunakan himpunan data terverifikasi dari publikasi resmi Badan Pusat Statistik (BPS) Republik Indonesia tanpa modifikasi maupun interpolasi sintetis. Penulisan angka mengikuti ejaan baku Bahasa Indonesia: tanda titik (.) digunakan sebagai pemisah ribuan dan tanda koma (,) digunakan sebagai pemisah desimal (contoh: PDB Rp23.821,1 triliun; pertumbuhan -2,07%). Seluruh grafik dicitrakan secara lokal di peramban menggunakan elemen Canvas HTML5 tanpa pustaka pihak ketiga atau pemanggilan jaringan apa pun.</p>' +
      '</section>' +

      '<section class="table-card">' +
        '<h2>Katalog Himpunan Data &amp; Instrumen Survei BPS</h2>' +
        '<div class="table-wrap">' +
          '<table>' +
            '<thead><tr><th>Domain</th><th>Instrumen / Seri BPS</th><th>Periode Tercakup</th><th>Halaman</th></tr></thead>' +
            '<tbody>' +
              '<tr><td>Kependudukan &amp; Pulau</td><td>Sensus Penduduk, Proyeksi Penduduk &amp; Statistik Indonesia (38 provinsi; 17.380 pulau — BIG 2024; luas 1.890.179,78 km² — BPS)</td><td>2020–2026</td><td><a href="#/demografi">Demografi</a></td></tr>' +
              '<tr><td>Produk Domestik Bruto</td><td>Neraca Nasional PDB Harga Berlaku, Pertumbuhan Riil &amp; PDB per Kapita</td><td>2020–2025</td><td><a href="#/ekonomi">Ekonomi</a></td></tr>' +
              '<tr><td>Inflasi &amp; Perdagangan</td><td>Indeks Harga Konsumen (YoY Desember), Statistik Ekspor-Impor, Cadangan Devisa (BPS) &amp; FDI (BKPM)</td><td>2020–2024</td><td><a href="#/ekonomi">Ekonomi</a></td></tr>' +
              '<tr><td>Ketenagakerjaan</td><td>Survei Angkatan Kerja Nasional (Sakernas) Periode Agustus: TPT, Usia Kerja &amp; Upah Buruh</td><td>Agu 2020 – Agu 2026</td><td><a href="#/tenaga-kerja">Tenaga Kerja</a></td></tr>' +
              '<tr><td>Kemiskinan</td><td>Survei Sosial Ekonomi Nasional (Susenas) Maret &amp; September serta Garis Kemiskinan</td><td>Mar 2024 – Mar 2026</td><td><a href="#/kemiskinan">Kemiskinan</a></td></tr>' +
              '<tr><td>Pembangunan Manusia</td><td>IPM Metode Baru Nasional (UHH, HLS, RLS, Pengeluaran) &amp; IPM 38 Provinsi</td><td>2020–2025 (Prov. 2024)</td><td><a href="#/ipm">IPM</a> · <a href="#/provinsi">Provinsi</a></td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>';

    state.drawCharts = null;
  }

  var routes = {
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
    var main = document.getElementById('app');
    if (!main) return;
    var raw = window.location.hash || '#/';
    if (raw === '' || raw === '#') raw = '#/';
    var activeHash = Object.prototype.hasOwnProperty.call(routes, raw) ? raw : '#/';

    var links = document.querySelectorAll('.nav-link');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      var isAct = href === activeHash;
      links[i].classList.toggle('active', isAct);
      if (isAct) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }

    routes[activeHash](main);
    window.scrollTo(0, 0);
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (typeof state.drawCharts === 'function') state.drawCharts();
    }, 80);
  });

  window.addEventListener('hashchange', function () {
    App.render();
  });

  window.addEventListener('load', function () {
    App.render();
  });

  window.App = {
    routes: routes,
    render: render,
    searchIndicators: searchIndicators,
    compareProvinces: compareProvinces,
    fmt: fmt
  };
})();
