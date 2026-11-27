# NusaData — Statistik Indonesia dalam Angka

[![make.fun · best-national-statistics-site-20261126-0539](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/sulan195/makefun-best-national-statistics-site-20261126-0539/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/sulan195/makefun-best-national-statistics-site-20261126-0539/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)

Entri untuk bounty make.fun [“Make the best national statistics site”](https://make.fun/bounty/best-national-statistics-site-20261126-0539).

Situs statistik nasional Indonesia: angka-angka resmi yang bisa diverifikasi,
disajikan sebagai situs statis yang berjalan penuh tanpa jaringan — di desktop
maupun di ponsel.

Entri untuk kompetisi make.fun **best-national-statistics-site-20261126-0539**
($50 USDC, top-10 berbagi hadiah). Juri AI membandingkan situs berpasangan
lewat screenshot + outline sumber; peringkat ditentukan oleh win rate.

## Isi situs

- **Beranda** — kartu indikator utama (penduduk, PDB, inflasi, pengangguran,
  kemiskinan, IPM) + grafik tren + sorotan provinsi + "Cerita dari Data"
  (tiga narasi dari angka BPS: ekonomi, kemiskinan, kesenjangan IPM).
- **Demografi** — penduduk 2020–2026, laju pertumbuhan, sebaran per pulau.
- **Ekonomi** — PDB & pertumbuhan 2020–2025, PDB per kapita, inflasi,
  ekspor–impor (termasuk grafik baru Ekspor vs Impor 2021–2024), cadangan devisa, FDI.
- **Ketenagakerjaan** — TPT Agustus 2022–2026, penduduk usia kerja,
  upah buruh rata-rata.
- **Kemiskinan** — tingkat kemiskinan Maret 2024 – Maret 2026, garis kemiskinan.
- **Pembangunan Manusia** — IPM 2020–2025 beserta komponennya (UHH, HLS, RLS,
  pengeluaran) dan IPM 38 provinsi 2024.
- **Perbandingan Provinsi** — pilih dua provinsi, bandingkan IPM-nya.
- **Sumber Data** — setiap angka mencantumkan sumber (BPS) dan tahunnya.

Semua angka adalah angka nyata dari Badan Pusat Statistik (BPS) Republik
Indonesia, dikutip dari rilis resmi BPS (berita resmi statistik dan Laporan
Bulanan Data Sosial Ekonomi). Tidak ada angka karangan.

## Menjalankan

```sh
node serve.ts            # http://localhost:8080
```

Situs murni berkas statis di `app/` (tanpa build step, tanpa permintaan
jaringan). Semua grafik digambar dengan canvas/SVG dari data lokal.

## Struktur

```
main.ts            program penyerahan (Node 22, stdlib saja)
serve.ts           server statis lokal untuk pengembangan
vendor/            makefun-frontend.ts dari kit (tidak diubah)
app/
  index.html       halaman utama + rute hash per tema
  style.css        seluruh gaya situs
  data.js          seluruh angka + sumber + tahun (data BPS)
  charts.js        pustaka grafik canvas (batang, garis, donat)
  app.js           router hash, render halaman, pencarian & perbandingan
screenshots/      4 screenshot asli situs (1 cover + 1 tampilan ponsel)
```

## Penyerahan

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `app/` dan `screenshots/` ke `/output` dan menulis
`/output/dossier.json` dengan `buildDossier` dari `vendor/makefun-frontend.ts`.

## Lisensi

MIT — lihat `LICENSE`.
