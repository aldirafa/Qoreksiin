<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Qoreksiin: koreksi dan analisis ulangan pilihan ganda, langsung di laptop guru">
</p>

<p align="center">
  <a href="https://github.com/aldirafa/Qoreksiin/releases/latest"><img src="https://img.shields.io/github/v/release/aldirafa/Qoreksiin?label=rilis&color=f97316" alt="Rilis terbaru"></a>
  <a href="https://github.com/aldirafa/Qoreksiin/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/aldirafa/Qoreksiin/ci.yml?branch=main&label=CI" alt="Status CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/lisensi-AGPL--3.0-9333ea" alt="Lisensi AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-desktop-17141c" alt="Windows, macOS, Linux">
</p>

<p align="center">
  <a href="https://github.com/aldirafa/Qoreksiin/releases/latest"><img src="./assets/readme/download.svg" width="300" alt="Unduh Qoreksiin untuk Windows, macOS, dan Linux"></a>
</p>

<p align="center">
  <a href="https://github.com/aldirafa/Qoreksiin/wiki"><b>Panduan pemakaian</b></a> ·
  <a href="https://github.com/aldirafa/Qoreksiin/wiki/Memasang-Qoreksiin">Cara memasang</a> ·
  <a href="https://github.com/aldirafa/Qoreksiin/wiki/Developer-Guide">Developer guide</a>
</p>

**Qoreksiin** membantu guru **mengoreksi dan menganalisis ulangan pilihan ganda** (A–D atau A–E), langsung di laptop. Jawaban bisa diimpor dari Excel, diketik, atau difoto dari LJK. Nilai, analisis butir soal, dan ketercapaian TP langsung jadi, siap diunduh sebagai Excel, Word, atau PDF. Data siswa tidak pernah meninggalkan perangkat.

_A desktop app that helps teachers check and analyze multiple-choice tests, fully on their own laptop. Developer documentation (English) is in the [wiki](https://github.com/aldirafa/Qoreksiin/wiki/Developer-Guide)._

Saudara Qoreksiin: **Qoreksian**, untuk menilai jawaban esai berdasarkan rubrik.

<p align="center">
  <img src="./assets/readme/showcase.png" width="100%" alt="Tangkapan layar Qoreksiin: rekap nilai, analisis butir soal, pembacaan LJK dari foto, dan analisis per TP">
</p>

## Cara kerja

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="Empat langkah: isi jawaban, nilai dihitung otomatis, analisis, lalu unduh hasil">
</p>

## Fitur

### Memasukkan jawaban

- **Impor dari Excel:** satu file boleh berisi satu kelas atau beberapa kelas sekaligus. Template kosong bisa diunduh dari aplikasi, sesuai jumlah soal. Baris yang bermasalah (kunci kosong, jawaban bukan A–E, nama kosong) tidak ditolak, tapi ditandai supaya bisa dibetulkan langsung di aplikasi.
- **Ketik jawaban manual:** kunci dan jawaban tiap siswa diketik sebagai deret huruf (`ABCDA-BC`, `-` untuk kosong), dengan kotak per soal untuk mengecek. Enter lanjut ke siswa berikutnya.
- **LJK + baca otomatis (offline):** cetak LJK A4 sampai 100 soal, bernama (langsung cocok ke siswanya) atau kosong (pakai no. absen). Baca kembali dari banyak foto sekaligus, PDF hasil scanner, atau kamera laptop, tanpa internet. Soal dengan jawaban ganda atau tanda samar ditandai untuk dicek sebelum disimpan.
- **Baca foto bebas dengan AI (opsional, online):** jawaban tulisan tangan, LJK format lain, atau lembar soal yang dilingkari dibaca oleh Google Gemini, OpenRouter, Anthropic (Claude), atau server OpenAI-compatible (termasuk Ollama di komputer sendiri), memakai API key milik guru. Key disimpan di keychain sistem, dan foto baru dikirim setelah guru menyetujui. Hasilnya selalu diperiksa guru dulu.
- **Daftar kelas tersimpan:** nama siswa per kelas (dengan nomor absen) disimpan sekali, diisi lewat ketik, tempel, impor Excel, atau dari ujian lama. Dipakai untuk mengisi daftar siswa ujian baru, dan nomor absennya untuk mencocokkan LJK kosong.

### Menilai dan menganalisis

- **Aturan penilaian yang bisa diatur:** default benar 1, salah dan kosong 0, lalu diskalakan ke rentang nilai (misalnya 0–100). Tersedia preset +4/−1/0, koreksi tebakan, dan +1/−1/0, atau poin buatan sendiri yang bisa disimpan. Bobot bisa diatur per soal.
- **KKM opsional:** status tuntas/belum tuntas, plus ringkasan rata-rata, nilai tertinggi, dan terendah.
- **Rekap nilai** semua siswa, dengan filter per kelas.
- **Soal tersulit:** soal yang paling sedikit dijawab benar, lengkap dengan siapa memilih opsi apa.
- **Analisis butir soal (ABS):** tingkat kesukaran, daya pembeda (kelompok atas/bawah 27%, atau 50% untuk kelas kecil), point-biserial, efektivitas pengecoh, reliabilitas KR-20 dan KR-21, serta rekomendasi diterima/direvisi/dibuang per soal. Laporan bisa diunduh sebagai Excel, Word, atau PDF.
- **Analisis per TP (Kurikulum Merdeka):** simpan TP per mapel di Bank TP, hubungkan soal ke TP (rentang nomor atau per soal), lalu lihat ketercapaian per TP per kelas dan per siswa, dengan predikat dan daftar remedial. Bisa diunduh sebagai Excel, Word, PDF, dan masuk ke laporan per siswa.
- **Analisis per siswa:** jawaban dibandingkan dengan kunci, soal demi soal.

### Hasil dan lainnya

- **Unduh hasil:** rekap nilai ke Excel (satu sheet per kelas, atau semua kelas dalam satu sheet; plus sheet jawaban per soal), Word, atau PDF, dengan peringkat opsional (per kelas atau seangkatan). Laporan per siswa dalam satu file Word/PDF (satu halaman per siswa) atau ZIP Word per siswa.
- **Salin sebagai gambar** untuk ditempel di chat atau dokumen.
- **Ujian tersimpan otomatis** di komputer (SQLite) dan bisa dibuka lagi kapan saja. Ujian juga bisa disimpan sebagai file `.qoreksiin` untuk cadangan, pindah laptop, atau dibagikan ke guru lain.
- **Pembaruan otomatis:** aplikasi memberi tahu kalau ada versi baru; guru memilih kapan memasangnya.
- Bahasa Indonesia dan English, tema terang dan gelap.

Penjelasan lengkap tiap fitur, dengan gambar, ada di [panduan pemakaian](https://github.com/aldirafa/Qoreksiin/wiki).

## Format file Excel

| Baris  | Kolom A                       | Kolom B (opsional) | Kolom berikutnya     |
| ------ | ----------------------------- | ------------------ | -------------------- |
| 1      | `Nama`                        | `Kelas`            | nomor soal: 1, 2, 3… |
| 2      | label bebas, misalnya `KUNCI` | kosong             | kunci jawaban (A–E)  |
| 3 dst. | nama siswa                    | kelas siswa        | jawaban siswa        |

Jawaban kosong atau `-` dihitung tidak menjawab. Huruf kecil otomatis dianggap huruf besar.

## Unduh dan pasang

Unduh installer dari [halaman rilis terbaru](https://github.com/aldirafa/Qoreksiin/releases/latest).

| OS                                | Format installer            |
| --------------------------------- | --------------------------- |
| Windows 10/11                     | `.exe` (NSIS), `.msi`       |
| macOS 11+ (Intel & Apple Silicon) | `.dmg`                      |
| Linux                             | `.AppImage`, `.deb`, `.rpm` |

### Membuka app yang belum di-sign

Installer belum memakai code signing, jadi sistem operasi akan memberi peringatan:

- **Windows:** saat muncul layar SmartScreen, klik **More info** → **Run anyway**.
- **macOS:** setelah app dipindah ke folder Applications, buka **Terminal** dan jalankan:

  ```sh
  xattr -cr "/Applications/Qoreksiin.app"
  ```

  Tanpa langkah ini macOS akan bilang app "rusak" (_damaged_). Perintah ini hanya menghapus tanda "diunduh dari internet"; lakukan hanya untuk installer dari halaman rilis resmi repo ini.

## Pengembangan

### Prasyarat

- [bun](https://bun.sh) 1.3+
- [Rust](https://rustup.rs) 1.92+ (stable)
- Library sistem untuk Tauri: lihat [prasyarat Tauri](https://tauri.app/start/prerequisites/). Di Ubuntu/Debian:

  ```sh
  sudo apt install libwebkit2gtk-4.1-dev libdbus-1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev build-essential
  ```

### Perintah

```sh
bun install          # pasang dependency
bun run app:dev      # jalankan app desktop (hot reload)
bun run dev          # pratinjau UI saja di browser (http://localhost:1420), tanpa fitur desktop
bun run check        # lint + typecheck + test
bun run format       # rapikan kode (Biome)
bun run app:build    # buat installer untuk OS saat ini
```

Untuk Rust: `cd src-tauri && cargo fmt && cargo clippy --all-targets -- -D warnings`.

### Struktur

```
src/                  React + TypeScript (Vite)
  components/         komponen app yang dipakai ulang (kartu lipat, badge huruf, salin gambar…)
  components/ui/      komponen dasar shadcn/ui
  features/
    import/           membaca Excel, template
    grading/          penilaian, rekap, soal tersulit, analisis per siswa
    exams/            ujian tersimpan, editor jawaban, file .qoreksiin
    classes/          daftar kelas tersimpan: editor, impor Excel, tempel nama
    objectives/       bank TP, pemetaan soal ke TP, analisis ketercapaian per TP
    updates/          pemeriksaan dan pemasangan pembaruan
    ljk/              cetak LJK, pembaca OMR (Web Worker), periksa hasil bacaan
    ai/               baca foto dengan AI online: penyedia, prompt, pengaturan
    analysis/         analisis butir soal (ABS)
    export/           rekap dan laporan untuk diunduh
    reports/          tabel laporan ke Excel, Word, PDF
    about/            halaman Tentang
  i18n/               terjemahan UI (id, en)
  lib/                tema, simpan file, salin gambar, Tauri
  types/              tipe data (ujian, lembar jawaban, hasil)
src-tauri/            backend Rust (Tauri 2)
docs/PLAN.md          rencana & arsitektur
docs/RELEASING.md     cara merilis versi baru
docs/wiki/            isi wiki (panduan guru dan developer)
assets/readme/        gambar README (SVG bisa diedit; showcase.png dari tangkapan layar)
```

### CI

- **CI** (`.github/workflows/ci.yml`): lint, typecheck, test, build frontend; `fmt`, `clippy`, dan `test` untuk Rust.
- **Build installers** (`.github/workflows/build.yml`): jalankan manual dari tab _Actions_ untuk mendapatkan installer Windows/macOS/Linux sebagai artifact, atau push tag `v*` untuk membuat draft release. Cara merilis dan menyiapkan kunci pembaruan otomatis: [`docs/RELEASING.md`](docs/RELEASING.md).

### Wiki

Panduan guru (Bahasa Indonesia) dan panduan developer (English) ditulis di [`docs/wiki/`](docs/wiki) dan disalin otomatis ke [wiki GitHub](https://github.com/aldirafa/Qoreksiin/wiki) oleh workflow **Wiki** (`.github/workflows/wiki.yml`) setiap ada perubahan di `main`. Ubah halamannya lewat pull request, bukan lewat editor wiki, karena perubahan di sana akan tertimpa. Gambar ada di `docs/wiki/images/`.

## Lisensi

Hak cipta © 2026 [Aldian Hudaya](https://github.com/aldirafa).

Qoreksiin adalah perangkat lunak bebas: Anda boleh menyebarkan dan/atau mengubahnya di bawah ketentuan [GNU Affero General Public License versi 3](LICENSE) yang diterbitkan oleh Free Software Foundation. Program ini disebarkan dengan harapan bermanfaat, tetapi **tanpa jaminan apa pun**. Jika Anda mengubah Qoreksiin lalu menyediakannya untuk orang lain, termasuk lewat jaringan, kode sumber versi ubahan tersebut juga wajib dibuka dengan lisensi yang sama.
