# Mulai koreksi

Satu **ujian** di Qoreksiin berisi kunci jawaban, jawaban siswa (boleh beberapa kelas sekaligus), aturan penilaian, dan (opsional) tujuan pembelajaran. Ada tiga cara memulainya, semuanya dari menu **Koreksi**.

![Kartu Mulai koreksi](images/mulai-koreksi.png)

## Cara 1: impor dari Excel

Cocok kalau jawaban siswa sudah direkap di Excel, atau dari Google Form yang diunduh sebagai `.xlsx`.

1. Belum punya filenya? Isi **Jumlah soal**, klik **Unduh template**. Template sudah berisi kolom yang benar dan pilihan A–E di setiap sel jawaban.
2. Isi filenya:

   | Baris  | Kolom A                       | Kolom B (opsional) | Kolom berikutnya     |
   | ------ | ----------------------------- | ------------------ | -------------------- |
   | 1      | `Nama`                        | `Kelas`            | nomor soal: 1, 2, 3… |
   | 2      | label bebas, misalnya `KUNCI` | kosong             | kunci jawaban (A–E)  |
   | 3 dst. | nama siswa                    | kelas siswa        | jawaban siswa        |
   - Satu file boleh berisi beberapa kelas; isi kolom **Kelas** untuk tiap siswa.
   - Jawaban kosong atau `-` dihitung tidak menjawab. Huruf kecil otomatis dianggap huruf besar.
3. Seret file ke kotak **Taruh file Excel di sini**, atau klik kotaknya untuk memilih file (`.xlsx`, maksimal 10 MB).

Baris yang bermasalah (kunci kosong, jawaban bukan A–E, nama kosong) **tidak ditolak**. Qoreksiin tetap membuka ujiannya dan menandai masalahnya supaya bisa dibetulkan langsung di aplikasi.

## Cara 2: ketik jawaban manual

Tanpa Excel: kunci dan jawaban diketik sebagai deret huruf.

1. Di kartu **Ketik jawaban manual**, centang kelas di **Isi siswa dari kelas** kalau Anda sudah menyimpan [daftar kelas](Daftar-Kelas). Nama siswa langsung terisi.
2. Isi **Jumlah soal**, klik **Mulai ketik**.

## Cara 3: buka file ujian

Klik **Pilih file .qoreksiin** untuk membuka ujian yang disimpan dari laptop lain atau dikirim guru lain. Lihat [Menyimpan dan memindahkan ujian](Menyimpan-dan-Memindahkan-Ujian).

## Tab Jawaban

Setelah ujian terbuka, ada tiga tab: **Jawaban**, **LJK & Foto**, dan **Hasil**. Semua perubahan **tersimpan otomatis**.

![Tab Jawaban](images/ujian-jawaban.png)

### Data ujian

**Judul ujian**, **Mata pelajaran**, dan **Tanggal** dipakai di daftar ujian, judul laporan, dan nama file unduhan. **Jumlah soal** bisa diubah kapan saja (sampai 200 soal); kalau soal dikurangi, Qoreksiin menyebutkan isian soal mana yang akan hilang sebelum Anda menyetujuinya.

### Kunci jawaban

![Kunci jawaban](images/kunci.png)

Ketik semua kunci sebagai satu deret (misalnya `BDACE…`), atau isi per kotak. Kunci harus A, B, C, D, atau E.

### Tujuan pembelajaran (TP)

Opsional. Hubungkan soal dengan TP untuk melihat ketercapaian per TP. Lihat [Analisis per TP](Analisis-per-TP).

### Jawaban siswa

![Jawaban siswa](images/siswa.png)

- Tiap baris: **nama**, **kelas**, lalu jawaban sebagai deret huruf, satu huruf per soal. Pakai `-` untuk soal yang dikosongkan.
- Tekan **Enter** untuk lanjut ke siswa berikutnya, jadi seluruh kelas bisa diketik dengan keyboard saja.
- Angka di kanan (misalnya `28/30`) menunjukkan berapa soal sudah dijawab; soal yang dikosongkan tidak dihitung.
- Klik panah (›) untuk mengecek atau mengubah jawaban **per soal**.
- **Tambah siswa** menambah satu baris kosong. **Tambah dari daftar kelas** menambahkan siswa dari [daftar kelas](Daftar-Kelas); siswa yang sudah ada tidak ditambahkan lagi.

### Peringatan

Di atas daftar siswa Qoreksiin menampilkan hal yang perlu dicek:

- **Lengkapi dulu sebelum menghitung nilai** (merah): misalnya kunci soal tertentu masih kosong. Tab Hasil baru bisa dibuka setelah ini dibereskan.
- **… hal perlu dicek** (kuning): misalnya nama kosong, nama ganda di kelas yang sama, atau jawaban yang bukan A–E (dihitung salah). Nilai tetap bisa dihitung.

## Berikutnya

- Jawaban dari kertas? [Cetak dan baca LJK](LJK-dan-Foto).
- Atur poin, rentang nilai, dan KKM di [Aturan penilaian](Aturan-Penilaian).
- Lihat nilai di [Hasil dan unduhan](Hasil-dan-Unduhan).
