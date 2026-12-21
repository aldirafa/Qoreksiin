# Qoreksiin: Rencana Pengembangan

> Status: **Fase 7 selesai** (AI online untuk foto bebas). Semua fase rencana awal sudah selesai. Fitur lanjutan juga selesai: daftar kelas tersimpan ✅, analisis per TP ✅, pembaruan otomatis ✅, panduan di wiki ✅.
>
> Keputusan yang sudah diambil:
>
> - Nama app: **Qoreksiin**, berpasangan dengan **Qoreksian** (esai). Tampilan dan tooling disamakan dengan Qoreksian; bedanya, Qoreksiin memakai aksen merah–oranye–ungu.
> - Fokus: **pilihan ganda tradisional**, satu jawaban benar, opsi A–D atau A–E. Pilihan ganda kompleks dan benar/salah belum.
> - Sasaran: guru di Indonesia. UI utama Bahasa Indonesia, ada English.
> - Platform: **desktop saja** (Tauri 2): Windows, macOS, Linux.
> - Foto jawaban: **LJK + OMR offline** sebagai jalur utama, **AI online** (API key milik guru) untuk foto bebas.
> - Lisensi: **AGPL-3.0**. Model bisnis: jasa pemasangan.
> - Installer **tanpa code signing** untuk saat ini (lihat README).

## 1. Tujuan

Aplikasi desktop yang membantu guru **mengoreksi ulangan pilihan ganda** berdasarkan kunci jawaban dan aturan penilaian, lalu **menganalisis butir soal (ABS)**. Jawaban siswa bisa diketik, diimpor dari Excel, atau difoto. Bisa satu siswa, satu kelas, atau beberapa kelas sekaligus. Semua data tetap di laptop guru.

## 2. Stack

| Lapisan       | Pilihan                                                                         | Catatan                                                |
| ------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Shell desktop | **Tauri 2** (Rust)                                                              | Installer kecil, ringan untuk laptop sekolah.          |
| Frontend      | **Vite + React 19 + TypeScript**                                                | Tanpa server; semua pemrosesan di perangkat.           |
| UI            | **Tailwind v4, shadcn/ui (Radix), lucide, Motion**                              | Sama dengan Qoreksian, plus aksen merah–oranye–ungu.   |
| i18n          | **i18next**: Bahasa Indonesia + English                                         |                                                        |
| Excel         | **ExcelJS**                                                                     | Baca dan tulis, dengan styling dan banyak sheet.       |
| Word          | **docx**                                                                        |                                                        |
| PDF           | **pdfmake** (Fase 4–5)                                                          |                                                        |
| Penyimpanan   | **SQLite** via `tauri-plugin-sql` (nanti)                                       | Kelas, ujian, hasil, agar bisa dibuka lagi.            |
| OMR           | **Pembaca buatan sendiri** (TypeScript) di Web Worker; pdf.js untuk PDF scanner | Offline, deterministik, ringan (tanpa OpenCV.js 8 MB). |
| Tooling       | **bun**, Biome, Vitest, GitHub Actions                                          |                                                        |

## 3. Fase

### Fase 1: Pindah ke stack baru ✅

- Next.js diganti Tauri 2 + Vite; yarn diganti bun; ESLint/Prettier diganti Biome.
- Fitur lama dipindahkan ke sisi klien: impor Excel, rekap nilai, soal tersulit, analisis per siswa, salin gambar, laporan Word (per siswa dan .zip).
- Tambahan: kolom **Kelas** opsional dan filter per kelas, template Excel dibuat dari app sesuai jumlah soal (dengan dropdown A–E), jawaban kosong dibedakan dari salah.
- Branding Qoreksiin, lisensi AGPL-3.0, i18n id/en, CI dan build installer.

### Fase 2: Mesin penilaian ✅

- **Aturan penilaian** yang bisa diatur: poin per jawaban benar, pengurangan untuk jawaban salah (sistem minus), nilai untuk jawaban kosong, rentang nilai akhir (misalnya 0–100), pembulatan.
- Default tanpa aturan: benar 1, salah dan kosong 0 (skor mentah).
- Opsi jumlah pilihan per ujian (A–D atau A–E).
- Batch: satu siswa, satu kelas, atau antarkelas.
- Sistem poin pribadi bisa disimpan; aturan terakhir diingat untuk ujian berikutnya.
- KKM opsional: status tuntas/belum tuntas di rekap, kartu siswa, dan laporan, plus ringkasan rata-rata, tertinggi, terendah, dan jumlah tuntas.

### Fase 3: Input jawaban ✅

- Ketik manual: tabel cepat untuk kunci dan jawaban, bisa dengan keyboard saja.
- Impor Excel (sudah ada), plus validasi yang lebih ramah (baris bermasalah ditandai, bukan ditolak semua).
- Simpan ujian dan hasil (SQLite) agar bisa dibuka lagi.

### Fase 4: Analisis Butir Soal (ABS) ✅

Pendekatan teori tes klasik, seperti ANATES:

- **Tingkat kesukaran (p):** proporsi siswa yang menjawab benar; kategori sukar, sedang, mudah.
- **Daya pembeda:** selisih proporsi benar antara kelompok atas dan bawah (27%; dibagi dua 50% bila siswa kurang dari 30), ditambah korelasi point-biserial; kategori baik sekali, baik, cukup, jelek, negatif.
- **Efektivitas pengecoh:** pengecoh dianggap berfungsi bila dipilih minimal 5% peserta, dan tidak lebih banyak dipilih kelompok atas daripada kelompok bawah.
- **Reliabilitas tes:** KR-20 dan KR-21.
- **Rekomendasi per butir:** diterima (D ≥ 0,30, p 0,30–0,70 atau 0,20–0,80 bila D ≥ 0,40, semua pengecoh berfungsi), dibuang (D < 0,20), selain itu direvisi.
- ABS ikut filter kelas: default semua siswa, atau satu kelas saja.
- ABS memakai skor benar/salah; sistem poin dan bobot aturan penilaian tidak dipakai.
- Laporan ABS bisa disimpan ke **Excel, Word, atau PDF**.

### Fase 5: Ekspor hasil koreksi ✅

- **Excel:** pilihan satu kelas satu sheet, atau semua kelas dalam satu sheet dengan Kelas sebagai kolom. Ada sheet jawaban per soal (warna benar/salah/kosong).
- **Word** dan **PDF**: rekap (tabel per kelas) dan laporan per siswa dalam satu file, satu halaman per siswa. ZIP Word per siswa tetap ada.
- Peringkat opsional: tanpa, per kelas, atau seangkatan (nilai sama, peringkat sama).
- Ekspor ikut filter kelas.

### Fase 6: LJK + OMR offline ✅

- Tab **LJK** di ujian: cetak, baca, periksa.
- LJK A4 satu halaman, sampai 100 soal (4 kolom × 25), A–D atau A–E, dengan 4 kotak sudut dan penanda arah. Semua koordinat di `src/features/ljk/layout.ts`.
- **LJK bernama:** nama dan kelas tercetak, plus 16 kotak kode (6 bit tanda ujian, 9 bit nomor siswa, 1 bit paritas). Kode disimpan di ujian (`ljk.tag`, `ljk.codes`) dan ikut file `.qoreksiin`.
- **LJK kosong:** siswa menghitamkan no. absen 01–99; dicocokkan ke siswa ke-n di kelas yang dipilih guru, atau jadi siswa baru.
- Pembaca: ambang adaptif → komponen terhubung → 4 kotak sudut → arah (0/90/180/270°) → homografi → kegelapan tiap bulatan dibanding kertas di sekitarnya. Jawaban ganda dan tanda samar (bekas hapus) ditandai.
- Sumber: banyak foto sekaligus, PDF dari scanner (pdf.js), dan kamera laptop. Semua diproses di Web Worker.
- Hasil bacaan diperiksa guru (gambar diluruskan dengan tanda bacaan, siswa, jawaban) sebelum disimpan ke jawaban siswa. Peringatan untuk LJK ujian lain, siswa ganda, dan jawaban lama yang tertimpa.

### Fase 7: AI online untuk foto bebas ✅

- Kartu **Baca foto bebas dengan AI** di tab LJK & Foto. Untuk jawaban tulisan tangan, LJK format lain, atau lembar soal yang dilingkari.
- Penyedia: **Google Gemini** (bawaan `gemini-3.8-flash`, ada kuota gratis), **OpenRouter** (bawaan `openrouter/free`), **Anthropic** (bawaan `claude-opus-5-5`, dengan fallback server-side), dan **OpenAI-compatible** (alamat server sendiri, termasuk Ollama/LM Studio di komputer ini). Model bisa diganti.
- **API key di keychain sistem** (crate `keyring`): Windows Credential Manager, macOS Keychain, Secret Service di Linux. Key tidak pernah masuk ke webview. Frontend menyusun request tanpa key, lalu perintah Rust `ai_send` menambahkan key dan mengirimnya, hanya ke host milik penyedia itu. Server kustom wajib https, kecuali localhost.
- **Persetujuan sekali per penyedia** sebelum foto pertama dikirim, dan bisa dicabut.
- Prompt hanya meminta tanda yang dibuat siswa (bukan mengerjakan soal), dalam JSON. Jawaban ganda dan yang tidak terbaca ditandai. Nama yang terbaca dicocokkan ke daftar siswa (persis, atau sebagian kata bila hanya satu siswa yang cocok).
- Hasil AI masuk ke daftar periksa yang sama dengan LJK, dengan foto aslinya, dan bisa dicoba lagi bila gagal (misalnya kuota habis).
- Catatan: Qoreksian sudah menjalankan model vision lokal (llama.cpp). Kalau nanti cukup akurat untuk membaca huruf A–E, jalur offline itu bisa ditambahkan sebagai penyedia.

## 4. Fitur lanjutan

### Daftar kelas tersimpan ✅

- Halaman **Kelas** di sidebar. Satu kelas = nama kelas + daftar siswa (nomor absen 1–99 dan nama), disimpan di tabel SQLite `classes` (migrasi v2), atau localStorage di luar aplikasi desktop.
- Cara mengisi: ketik baris per baris, **tempel** daftar nama (boleh diawali nomor, atau langsung dari Excel), **impor Excel** (kolom No, Nama, Kelas; satu file boleh beberapa kelas; ada template), atau **ambil dari ujian lama** (dikelompokkan per kelas). Kelas dengan nama sama digabung, nama yang sudah ada tidak dobel.
- Dipakai saat **mulai ketik manual** (centang kelas untuk mengisi daftar siswa) dan di editor ujian lewat **Tambah dari daftar kelas** (siswa yang sudah ada dilewati).
- Lembar jawaban sekarang bisa menyimpan nomor absen (`absen`). LJK kosong dicocokkan ke siswa dengan nomor absen itu; tanpa nomor, tetap siswa ke-n di kelasnya.

### Analisis per TP (Kurikulum Merdeka) ✅

- Halaman **Bank TP**: daftar tujuan pembelajaran (kode + deskripsi) per mapel dan kelas/fase, disimpan di tabel SQLite `objective_banks` (migrasi v3). TP bisa diketik atau ditempel (dari teks atau Excel).
- Di tab Jawaban, kartu **Tujuan pembelajaran (TP)**: ambil TP dari bank (disalin ke ujian), lalu isi nomor soal tiap TP sebagai rentang (`1-5, 9`, `1 s.d. 5`), atau pilih TP di setiap nomor soal. Satu soal untuk satu TP; soal tanpa TP diberi peringatan dan tidak dihitung.
- Ketercapaian siswa per TP = bagian bobot soal TP itu yang dijawab benar (penalti salah tidak dihitung). **Tercapai** bila ≥ batas; batas bawaan = KKM ujian sebagai persentase rentang nilai (75% bila tanpa KKM), bisa diubah per ujian.
- **Predikat** dari rata-rata kelas: perlu bimbingan 0–40, cukup 41–65, baik 66–85, sangat baik 86–100 (batasnya bisa diubah).
- Di tab Hasil, bagian **Analisis per TP**: rekap per TP (rata-rata, predikat, tercapai/belum, nama yang belum), tabel siswa × TP, dan kolom TP yang perlu remedial. Mengikuti filter kelas. Bisa diunduh sebagai Excel, Word, dan PDF.
- Laporan per siswa (Word/PDF/ZIP) mendapat tabel ketercapaian TP bila ujian punya TP.
- Penyimpanan bank dan daftar kelas memakai satu modul bersama (`src/lib/record-store.ts`).

### Pembaruan otomatis ✅

- Plugin `tauri-plugin-updater` + `tauri-plugin-process`. Saat aplikasi dibuka, aplikasi memeriksa `latest.json` di rilis GitHub terbaru (butuh internet; gagal diam-diam kalau offline).
- Bila ada versi baru, muncul banner **"Qoreksiin x.y.z sudah tersedia"** dengan catatan rilis, tombol **Pasang sekarang** dan **Nanti**. Setelah dipasang, aplikasi dimulai ulang. Halaman Tentang punya tombol **Periksa pembaruan**.
- Update wajib ditandatangani. Public key dimasukkan saat build dari variable `TAURI_UPDATER_PUBKEY`, private key dari secret `TAURI_SIGNING_PRIVATE_KEY`; tanpa itu, build tetap jalan tanpa fitur update. Langkahnya ada di [`docs/RELEASING.md`](RELEASING.md).
- Tag `v*` membuat draft release (bukan pre-release lagi); update sampai ke guru setelah draft dipublikasikan.
- Catatan rilis ditulis di `docs/releases/vX.Y.Z.md` sebelum tag dibuat. Workflow memakainya untuk deskripsi rilis dan `latest.json` (yang ditampilkan aplikasi sebagai "Apa yang baru"), karena `latest.json` ditulis saat build dan tidak ikut berubah kalau rilis diedit di GitHub.
- Sekalian menyelaraskan versi crate Tauri dengan paket npm (tauri 2.13, plugin sql 2.7, dialog 2.9, fs 2.8), karena `tauri build` menolak versi yang tidak cocok.

### Panduan di wiki ✅

- [Wiki GitHub](https://github.com/aldirafa/Qoreksiin/wiki): panduan guru dalam Bahasa Indonesia (pasang, mulai koreksi, daftar kelas, LJK, AI, aturan penilaian, hasil dan unduhan, ABS, analisis per TP, simpan dan pindah data, pembaruan, tanya jawab), dengan tangkapan layar; panduan developer dalam English (setup, arsitektur, format file dan LJK, kontribusi dan rilis).
- Sumbernya di `docs/wiki/`, ikut di-review lewat PR. Workflow `wiki.yml` menyalinnya ke repo wiki setiap ada perubahan di `main`.
- Halaman Tentang punya tautan **Panduan pemakaian** ke wiki.
