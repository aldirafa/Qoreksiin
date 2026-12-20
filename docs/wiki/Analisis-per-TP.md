# Analisis per TP

Untuk Kurikulum Merdeka: lihat seberapa jauh setiap **tujuan pembelajaran (TP)** tercapai, per kelas dan per siswa, lengkap dengan predikat dan daftar siswa yang perlu remedial.

Langkahnya:

1. Simpan daftar TP per mapel di **Bank TP** (sekali saja).
2. Di setiap ujian, hubungkan nomor soal dengan TP.
3. Lihat hasilnya di tab **Hasil**, bagian **Analisis per TP**.

## 1. Bank TP

Menu **Bank TP** di kiri. Satu bank untuk satu mapel, boleh dibedakan per kelas atau fase (misalnya "IPA · Kelas 7" dan "IPA · Kelas 8").

1. Isi **Mata pelajaran** dan **Kelas / fase**, klik **Buat bank**.
2. Isi TP-nya:
   - **Tempel daftar TP**: satu TP per baris, diawali kodenya, misalnya `TP 7.1 Menjelaskan ciri makhluk hidup`. Bisa juga ditempel dari Excel (kolom kode dan deskripsi).
   - Atau **Tambah TP** satu per satu.

![Bank TP](images/bank-tp.png)

Perubahan tersimpan otomatis. Ujian yang sudah memakai bank tidak ikut berubah, karena TP disalin ke ujian saat dipakai.

## 2. Hubungkan soal dengan TP

Di tab **Jawaban**, buka kartu **Tujuan pembelajaran (TP)**.

![Menghubungkan soal dengan TP](images/tp-soal.png)

1. Pilih bank di **Pilih bank TP**, lalu klik **Pakai TP dari bank**. (Tanpa bank pun bisa: tempel atau tambah TP langsung di sini.)
2. Isi nomor soal tiap TP sebagai rentang, misalnya `1-5, 9` atau `1 s.d. 5`.
3. Atau pilih TP di setiap nomor soal di **TP per soal**. Keduanya selalu sinkron.

Satu soal hanya untuk satu TP. Soal yang belum punya TP diberi peringatan dan tidak dihitung di analisis per TP.

## 3. Lihat hasilnya

Di tab **Hasil**, buka **Analisis per TP**.

![Analisis per TP](images/tp-analisis.png)

**Cara menghitung**

- Ketercapaian siswa untuk satu TP = bagian (berbobot) soal TP itu yang dijawab benar. Penalti jawaban salah tidak dihitung.
- Siswa **tercapai** bila ketercapaiannya ≥ **batas ketercapaian**. Batas bawaan mengikuti KKM ujian (sebagai persen dari rentang nilai), atau 75% kalau ujian tidak punya KKM. Batas bisa diubah per ujian.
- **Predikat** diambil dari rata-rata kelas: perlu bimbingan 0–40, cukup 41–65, baik 66–85, sangat baik 86–100. Batasnya bisa diubah, dan **Kembalikan** mengembalikan ke bawaan.

**Isinya**

- **Rekap per TP**: rata-rata, predikat, jumlah siswa yang tercapai, dan nama siswa yang belum.
- **Ketercapaian per siswa (%)**: tabel siswa × TP, dengan kolom TP yang perlu remedial.
- **Unduh Excel**, **Unduh Word**, atau **Unduh PDF**.
- [Laporan per siswa](Hasil-dan-Unduhan#unduh-hasil) otomatis mendapat tabel ketercapaian TP.

Analisis mengikuti filter **Tampilkan kelas**.
