# Nesaba Smart Class

**Live:** https://lamijonesaba.github.io/nesaba-smart-class/ · **Repositori:** https://github.com/lamijonesaba/nesaba-smart-class

Aplikasi administrasi guru untuk **SMK NESABA** — jadwal, absensi, nilai Kurikulum Merdeka, jurnal, ujian CBT, laporan, dan generator perangkat ajar. Seluruh aplikasi berjalan di browser: tanpa server, tanpa basis data, tanpa biaya hosting. Cukup GitHub Pages.

Mata pelajaran: **Kreativitas, Inovasi, dan Kewirausahaan (KIK)** · Guru model: **Lamijo Setyo Pramono**

---

## Coba sekarang

| Peran | Cara masuk |
|---|---|
| **Guru** | Kode akses `NESABA-GURU-2026` — atau tekan **Masuk mode demo** |
| **Murid** | NIS `901` + tanggal lahir `03012008` — atau tombol **Isi otomatis akun contoh** |
| **Kepala sekolah** | NPSN `20312345` + sandi `nesaba2026` — atau tombol isi otomatis |

Data contoh sudah terisi: **72 murid di 3 rombel**, jadwal mingguan, 11 hari absensi, nilai 4 komponen, 6 jurnal, 2 paket ujian (1 aktif dengan 10 soal lintas tipe), dan 5 jawaban ujian yang sudah dinilai. Semua bisa diubah, dihapus, atau dikembalikan lewat **Pengaturan → Muat ulang data contoh**.

---

## Fitur

**Guru**
- **Dashboard** — statistik nyata (murid, kehadiran hari ini, ujian aktif, rata-rata), jadwal hari ini, tren kehadiran 7 hari.
- **Jadwal** — jadwal rutin mingguan per hari, deteksi **bentrok jam** pada kelas yang sama, cetak jadwal.
- **Absensi** — per tanggal/kelas, status H/S/I/A, "tandai semua hadir", rekap otomatis, ekspor CSV, cetak rekap.
- **Nilai** — Sumatif 1 & 2 (20%), STS (30%), SAS (30%), nilai akhir + predikat + deskripsi otomatis, **isi STS dari rata-rata ujian**, ekspor, cetak.
- **Ujian CBT** — bangun paket ujian, 5 tipe soal (PG, PG kompleks, jodohkan, benar/salah, esai), token, durasi, KKM, batas percobaan, pengacakan, status draf/aktif/selesai; monitoring live + hentikan pengerjaan + reset pelanggaran; **analisis butir** (p-value, kategori, tindak lanjut); kartu peserta siap cetak.
- **Jurnal** — catatan harian (topik, aktivitas, refleksi), filter kelas & tanggal, cetak.
- **Laporan** — rekap absensi, buku nilai, jurnal, hasil ujian; ekspor CSV/Excel, cetak/PDF, **cadangan JSON** dan pemulihan.
- **Data kelas & murid** (Pengaturan) — tambah kelas, tempel daftar murid `NIS;Nama;L/P;DDMMYYYY`, unduh daftar, hapus kelas.
- **Generator dokumen** — 10 perangkat siap cetak: Modul Ajar, ATP, PROTA, PROMES, KKTP, Rubrik, LKPD, Asesmen Diagnostik, Kisi-kisi & Kartu Soal, Jurnal Refleksi Guru. Dibuat dari CP/TP fase E–F mapel KIK dan data sekolah Anda; bisa dicetak atau diunduh sebagai `.doc`.

**Murid**
- Portal nilai & rekap kehadiran, daftar ujian aktif (token), riwayat ujian, rincian jawaban per butir, cetak hasil.
- Runtime ujian: timer, navigasi soal + penanda ragu-ragu, **autosave**, konfirmasi dengan rekap terjawab/kosong, pencatatan pelanggaran (pindah tab/kehilangan fokus).

**Kepala sekolah**
- Monitoring hanya-baca: jurnal guru, kehadiran sekolah, rata-rata per kelas, hasil ujian, cetak laporan.

---

## Yang diperbaiki dibanding aplikasi acuan

Daftar ini berasal dari audit aplikasi acuan (43 skenario uji) di dokumen terpisah; temuan itu menjadi spesifikasi perbaikan.

| Temuan pada acuan | Perbaikan di aplikasi ini |
|---|---|
| Demo tanpa data contoh; semua modul kosong | Data contoh programatik (deterministik) langsung terisi saat pertama dibuka |
| Menyimpan data gagal dengan pesan teknis "ID Spreadsheet belum disetting" | Penyimpanan lokal nyata; pesan kesalahan berbahasa manusia dan spesifik |
| Portal nilai murid mati di demo | Portal murid berfungsi penuh, termasuk nilai, kehadiran, dan ujian |
| Tidak ada demo kepala sekolah | Peran kepsek lengkap dengan data agregat |
| PIN admin, anon key, dan URL gateway ter-embed di bundel | **Tidak ada kredensial rahasia** di bundel; tanpa backend, tanpa kunci API |
| Tailwind dari CDN di produksi | Satu berkas CSS buatan sendiri, tanpa dependensi eksternal; bekerja offline |
| Versi bercampur (v5.0.0/v5.0.2) | Satu konstanta versi (`APP.version`) di seluruh antarmuka |
| Logout menyisakan profil di penyimpanan | Sesi dipisah dari data, berumur 12 jam, dihapus saat logout |
| Tombol ekspor tanpa umpan balik saat data kosong | Tombol dinonaktifkan + keadaan kosong yang menjelaskan |
| Pesan error login tertukar | Pesan spesifik per penyebab (kode, NPSN, sandi, token, NIS, tanggal lahir) |
| Target sentuh 24–26 px | Minimum 44 px; navigasi bawah di layar sempit |
| Klaim "aman" berlebihan pada ujian | Pengawasan dinyatakan apa adanya: peringatan ringan sisi klien, bukan pengaman |

Tambahan yang tidak dimiliki acuan: deteksi bentrok jadwal, pengisian STS dari rata-rata ujian, analisis butir dengan p-value, generator dokumen tanpa API key, cadangan/pemulihan JSON, mode gelap, dan ekspor `.doc` untuk dokumen.

---

## Pengujian

```bash
npm test            # 12 uji penilaian (skor soal, normalisasi, bobot, deskripsi)
```

Uji ini mengunci perilaku yang paling merugikan bila salah: skor soal objektif, normalisasi 0–100, bobot nilai akhir, predikat, dan deskripsi capaian.

## Menjalankan

```bash
# dari folder ini
python3 -m http.server 8099
# buka http://localhost:8099
```

Aplikasi memakai **ES module**, jadi harus dibuka lewat `http://` (server lokal atau GitHub Pages), bukan `file://`.

## Deploy ke GitHub Pages

```bash
git init && git add . && git commit -m "Nesaba Smart Class: aplikasi administrasi guru"
gh repo create <nama-repo> --public --source=. --push
gh api -X POST repos/<user>/<nama-repo>/pages -f 'source[branch]=main' -f 'source[path]=/'
```

Situs tersedia di `https://<user>.github.io/<nama-repo>/`. Berkas `.nojekyll` sudah disertakan.

---

## Arsitektur

```
index.html            # shell + meta
css/app.css           # design tokens, komponen, cetak, mode gelap
js/app.js             # router hash, shell, sesi, pembatasan peran
js/store.js           # model data, seed deterministik, sesi, penilaian, analitik
js/ui.js              # elemen DOM, ikon SVG, toast, modal, CSV, cetak
js/curriculum.js      # CP/TP mapel KIK fase E–F, distribusi pekan
js/views-auth.js      # login guru / murid / kepala sekolah
js/views-teach.js     # dashboard, jadwal, absensi, nilai, jurnal
js/views-cbt.js       # CBT guru, runtime ujian, portal murid, monitoring kepsek
js/views-admin.js     # laporan, generator dokumen, pengaturan
```

- **Tanpa build step.** Tidak ada bundler, tidak ada `node_modules`, tidak ada CDN.
- **Penyimpanan:** satu kunci `localStorage` (`nesaba.state.v1`) berisi seluruh data + `nesaba.session.v1` untuk sesi. Data ujian yang sedang berjalan disimpan terpisah (`nesaba.attempts.v1`) agar tidak hilang saat halaman ditutup.
- **Ekspor:** CSV UTF-8 (BOM) untuk Excel, PDF lewat dialog cetak browser, cadangan JSON penuh.
- **Keamanan rendering:** semua teks masuk sebagai *text node* (`h()`), markup dokumen di-escape (`escapeHTML`), tidak ada `innerHTML` dari input pengguna.

## Catatan rilis

**1.1.0 — hasil audit independen (20 temuan)**

Must-fix: (1) ujian/portal/kepsek kini menyatakan jelas "satu perangkat" + rekomendasi mode kios; (2) murid tidak bisa lagi membuka `#/ujian` tanpa id ujian; (3) kode guru, sandi kepsek, dan tombol demo hanya tampil selama `meta.demo` aktif (hilang otomatis setelah kredensial diganti atau data dipulihkan); (4) layar **Data kelas & murid** di Pengaturan; (5) tab yang menyimpan tidak lagi menghapus pekerjaan tab lain (sinkron saat fokus/`storage`); (6) timer ujian berhenti saat halaman ditinggalkan dan kiriman basi tidak menimpa jawaban final; (7) soal "Jodohkan" benar saat pengacakan dimatikan, pilihan kosong tidak lagi tersimpan sebagai indeks 0; (8) batas percobaan benar-benar berlaku, dengan sisa percobaan dan tombol "Coba lagi".

Should-fix: (9) "Hentikan" mengumpulkan & menilai jawaban yang tersimpan; (10) mengubah kunci jawaban menilai ulang semua submission (nilai esai tetap); (11) editor menolak soal tanpa kunci/opsi kosong; (12) hasil ujian hanya bisa dibuka pemiliknya; (13) tanggal memakai waktu lokal, bukan UTC; (14) laporan hasil ujian disaring per kelas dan rentang tanggal; (15) "Isi STS dari ujian" meminta konfirmasi dan melewati esai yang belum dinilai; (16) semua cetakan meng-escape teks dari data; (17) deskripsi hanya menyebut komponen yang sudah dinilai; (18) esai bernilai 0 tidak lagi "menunggu penilaian"; (19) 12 uji penilaian otomatis.

Nice-to-have: (20) kode mati dibuang, timer monitoring berhenti saat pindah halaman, tombol reset pelanggaran, dan satu jalur pemulihan cadangan.

**1.0.2 — perbaikan hasil pengujian ulang**

- Nilai ujian dinormalkan ke skala 0–100. Sebelumnya skor menjumlahkan poin mentah (total butir 110), sehingga nilai bisa melebihi 100 dan tidak sebanding dengan KKM.
- Token ujian kini benar-benar menjadi syarat: membuka `#/ujian/<id>` langsung tetap meminta token, dan token tervalidasi disimpan per sesi.
- Setelan "acak urutan soal" berfungsi: urutan disimpan per attempt agar konsisten saat halaman dimuat ulang.
- Pengerjaan yang tertinggal (tab ditutup) dilanjutkan otomatis dengan sisa waktu berjalan; waktu habis memicu pengumpulan otomatis.
- Sisa attempt setelah pengumpulan tidak lagi muncul sebagai "sedang mengerjakan" di monitoring guru.
- Cadangan JSON tidak lagi disisipi BOM (sebelumnya berkas cadangan sendiri gagal dipulihkan), pemulihan memvalidasi berkas sebelum meminta konfirmasi, dan attempt lama dibersihkan.
- Unduhan `.doc` kini berisi HTML lengkap bergaya, bukan potongan markup.
- Nilai boleh dikosongkan ("belum dinilai") tanpa dipaksa menjadi 0.
- Tombol palet soal kembali memakai warna status yang benar untuk soal aktif.

## Batasan yang perlu diketahui

Ini aplikasi **sisi klien**, bukan sistem multi-pengguna:

- **Ujian & portal murid hanya untuk satu perangkat (demo).** Jawaban murid tidak otomatis sampai ke perangkat guru. Untuk ujian kelas nyata, gunakan satu perangkat bergiliran (mode kios) atau kumpulkan jawaban di kertas lalu masukkan lewat **Nilai → Isi STS dari ujian** setelah guru menilai. Halaman ujian, portal, dan monitoring kepala sekolah menampilkan catatan ini.
- Data tersimpan **per perangkat dan per browser**. Tidak ada sinkronisasi antar perangkat; gunakan cadangan JSON untuk memindahkan data. Beberapa tab pada perangkat yang sama kini saling menyegarkan.
- Login bersifat **pembatas akses, bukan autentikasi sejati**. Siapa pun yang membuka DevTools dapat membaca data di browser ini. Jangan menyimpan data sensitif murid tanpa izin.
- Penilaian esai dilakukan manual oleh guru (memang seharusnya begitu).
- Pengawasan ujian bersifat ringan (tab/fokus) — gunakan pengawas ruang untuk ujian berisiko tinggi.
- Karena memakai ES module, aplikasi tidak berjalan bila `index.html` dibuka langsung dari `file://`.

Untuk kebutuhan multi-guru, sinkronisasi antar perangkat, atau login sungguhan, perlu backend (mis. Supabase/Cloudflare D1). Struktur `store.js` sengaja dibuat sebagai satu pintu data agar penggantian ke API tidak menyentuh tampilan.

---

## Lisensi

MIT — bebas dipakai dan dimodifikasi sekolah lain. Nama, NPSN, dan data murid hanyalah contoh: ganti lewat **Pengaturan**.
