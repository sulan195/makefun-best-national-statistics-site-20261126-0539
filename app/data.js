window.NUSA = {
  meta: {
    country: "Indonesia",
    siteName: "NusaData",
    updated: "26 November 2026",
    provincesCount: 38,
    islandsCount: 17380,
    landAreaKm2: 1890179.78
  },
  population: {
    years: [2020, 2021, 2022, 2023, 2024, 2025, 2026],
    values: [270.20, 272.70, 275.80, 278.70, 281.60, 284.44, 287.20],
    growth: { 2022: 1.13, 2023: 1.06, 2024: 1.04, 2025: 1.01, 2026: 0.97 }
  },
  islands: [
    { name: "Jawa", pop: 158.09, share: 55.58 },
    { name: "Sumatra", pop: 62.26, share: 21.89 },
    { name: "Sulawesi", pop: 21.05, share: 7.40 },
    { name: "Kalimantan", pop: 17.95, share: 6.31 },
    { name: "Bali & Nusa Tenggara", pop: 15.93, share: 5.60 },
    { name: "Papua & Maluku", pop: 9.16, share: 3.22 }
  ],
  gdp: {
    years: [2020, 2021, 2022, 2023, 2024, 2025],
    nominalYears: [2023, 2024, 2025],
    nominal: [20892, 22139, 23821.1],
    growth: [-2.07, 3.70, 5.31, 5.05, 5.03, 5.11],
    perCapita: {
      2024: { idr: "Rp78,6 juta", usd: "US$4.960,3" },
      2025: { idr: "Rp83,7 juta", usd: "US$5.083,4" }
    }
  },
  inflation: {
    years: [2020, 2021, 2022, 2023, 2024],
    values: [1.68, 1.87, 5.51, 2.61, 1.57]
  },
  trade: {
    years: [2021, 2022, 2023, 2024],
    exports: [231.61, 291.90, 258.77, 264.70],
    nonOilGas2024: 248.83,
    imports: [196.19, 237.45, 221.89, 233.66],
    surplus2024: 31.04,
    reserves2024: 155.72,
    fdi2024: 60.01
  },
  jobs: {
    tptYears: [2020, 2021, 2022, 2023, 2024, 2025, 2026],
    tpt: [7.07, 6.49, 5.86, 5.32, 4.91, 4.85, 4.75],
    unemployed2024: 7.47,
    workingAge2024: 215.37,
    wage2026: "Rp3,42 juta"
  },
  poverty: {
    points: [
      { label: "Mar 2024", pct: 9.03, millions: 25.22 },
      { label: "Sep 2024", pct: 8.57, millions: 24.06 },
      { label: "Mar 2025", pct: 8.47, millions: null },
      { label: "Sep 2025", pct: 8.25, millions: null },
      { label: "Mar 2026", pct: 8.07, millions: 22.93 }
    ],
    line2026: "Rp669.235"
  },
  hdi: {
    points: [
      { year: 2020, value: 72.81 },
      { year: 2023, value: 74.39 },
      { year: 2024, value: 75.02 },
      { year: 2025, value: 75.90 }
    ],
    components2024: {
      life: 74.15,
      hls: 13.21,
      rls: 8.85,
      spending: "Rp12,34 juta"
    },
    provMean2024: 73.50,
    provMedian2024: 74.08,
    provinces: [
      { name: "Aceh", ipm: 75.36 },
      { name: "Sumatera Utara", ipm: 75.76 },
      { name: "Sumatera Barat", ipm: 76.43 },
      { name: "Riau", ipm: 75.67 },
      { name: "Jambi", ipm: 74.36 },
      { name: "Sumatera Selatan", ipm: 73.84 },
      { name: "Bengkulu", ipm: 74.91 },
      { name: "Lampung", ipm: 73.13 },
      { name: "Kep. Bangka Belitung", ipm: 74.55 },
      { name: "Kep. Riau", ipm: 79.89 },
      { name: "DKI Jakarta", ipm: 84.15 },
      { name: "Jawa Barat", ipm: 74.92 },
      { name: "Jawa Tengah", ipm: 73.87 },
      { name: "DI Yogyakarta", ipm: 81.62 },
      { name: "Jawa Timur", ipm: 75.35 },
      { name: "Banten", ipm: 76.35 },
      { name: "Bali", ipm: 78.63 },
      { name: "Nusa Tenggara Barat", ipm: 73.10 },
      { name: "Nusa Tenggara Timur", ipm: 69.14 },
      { name: "Kalimantan Barat", ipm: 71.19 },
      { name: "Kalimantan Tengah", ipm: 74.28 },
      { name: "Kalimantan Selatan", ipm: 75.19 },
      { name: "Kalimantan Timur", ipm: 78.79 },
      { name: "Kalimantan Utara", ipm: 73.41 },
      { name: "Sulawesi Utara", ipm: 75.68 },
      { name: "Sulawesi Tengah", ipm: 72.24 },
      { name: "Sulawesi Selatan", ipm: 75.18 },
      { name: "Sulawesi Tenggara", ipm: 73.62 },
      { name: "Gorontalo", ipm: 72.01 },
      { name: "Sulawesi Barat", ipm: 70.46 },
      { name: "Maluku", ipm: 73.40 },
      { name: "Maluku Utara", ipm: 71.84 },
      { name: "Papua Barat", ipm: 67.69 },
      { name: "Papua Barat Daya", ipm: 69.65 },
      { name: "Papua", ipm: 68.86 },
      { name: "Papua Selatan", ipm: 73.83 },
      { name: "Papua Tengah", ipm: 60.25 },
      { name: "Papua Pegunungan", ipm: 54.43 }
    ]
  },
  indicators: [
    { id: "pop-2024", title: "Jumlah Penduduk Indonesia", value: "281,60", unit: "juta jiwa", source: "BPS", year: "2024", route: "#/demografi" },
    { id: "pop-2026", title: "Proyeksi Penduduk Nasional", value: "287,20", unit: "juta jiwa", source: "BPS", year: "2026", route: "#/demografi" },
    { id: "pdb-2024", title: "Produk Domestik Bruto (Harga Berlaku)", value: "22.139", unit: "Rp triliun", source: "BPS", year: "2024", route: "#/ekonomi" },
    { id: "growth-2025", title: "Pertumbuhan Ekonomi Nasional", value: "5,11", unit: "%", source: "BPS", year: "2025", route: "#/ekonomi" },
    { id: "inf-2024", title: "Inflasi Tahunan (YoY Desember)", value: "1,57", unit: "%", source: "BPS", year: "2024", route: "#/ekonomi" },
    { id: "surplus-2024", title: "Surplus Neraca Perdagangan", value: "31,04", unit: "US$ miliar", source: "BPS", year: "2024", route: "#/ekonomi" },
    { id: "tpt-2026", title: "Tingkat Pengangguran Terbuka (TPT)", value: "4,75", unit: "%", source: "BPS", year: "Agu 2026", route: "#/tenaga-kerja" },
    { id: "upah-2026", title: "Rata-rata Upah Buruh Nasional", value: "3,42", unit: "Rp juta/bln", source: "BPS", year: "Agu 2026", route: "#/tenaga-kerja" },
    { id: "miskin-sep24", title: "Persentase Penduduk Miskin", value: "8,57", unit: "% (24,06 jt)", source: "BPS", year: "Sep 2024", route: "#/kemiskinan" },
    { id: "miskin-mar26", title: "Tingkat Kemiskinan Terkini", value: "8,07", unit: "% (22,93 jt)", source: "BPS", year: "Mar 2026", route: "#/kemiskinan" },
    { id: "ipm-2024", title: "Indeks Pembangunan Manusia (IPM)", value: "75,02", unit: "poin (Tinggi)", source: "BPS", year: "2024", route: "#/ipm" },
    { id: "ipm-prov-2024", title: "Rentang IPM Provinsi (DKI – Papua Pegunungan)", value: "84,15 / 54,43", unit: "poin", source: "BPS", year: "2024", route: "#/provinsi" }
  ]
};
