# Aturan penilaian

Kartu **Aturan penilaian** ada di bagian atas tab **Hasil**. Setiap ujian menyimpan aturannya sendiri, dan aturan yang terakhir dipakai diingat sebagai awal untuk ujian berikutnya. Perubahan langsung terlihat di nilai.

![Aturan penilaian](images/aturan.png)

## Sistem poin

| Pilihan              | Benar | Salah                     | Kosong |
| -------------------- | ----- | ------------------------- | ------ |
| **Standar** (bawaan) | 1     | 0                         | 0      |
| **+4 / −1 / 0**      | 4     | −1                        | 0      |
| **Koreksi tebakan**  | 1     | −1 ÷ (jumlah pilihan − 1) | 0      |
| **+1 / −1 / 0**      | 1     | −1                        | 0      |
| **Kustom**           | bebas | bebas                     | bebas  |

- **Koreksi tebakan** memakai rumus klasik B − S/(n−1): dengan pilihan A–E, setiap jawaban salah mengurangi ¼ poin.
- Pilih **Kustom** untuk mengisi poin sendiri. Beri nama di **Simpan sistem poin ini** (misalnya "Ulangan harian IPA") supaya muncul di **Sistem poin saya** untuk ujian lain.

## Jumlah pilihan jawaban

**A–D** atau **A–E**. Qoreksiin memilih otomatis A–E kalau kunci atau jawaban siswa memakai E. Pilihan ini dipakai untuk koreksi tebakan, LJK, dan [analisis butir soal](Analisis-Butir-Soal).

## Rentang nilai

Skor diubah ke **rentang nilai** (bawaan 0–100): skor penuh menjadi nilai tertinggi, skor 0 atau kurang menjadi nilai terendah. Contoh: benar 30 dari 40 soal → 75.

**Desimal** mengatur pembulatan: `75`, `75,3`, atau `75,33`.

## KKM / KKTP

Centang **Pakai batas tuntas (KKM)** lalu isi **Nilai KKM**. Rekap, kartu siswa, dan laporan akan menampilkan **Tuntas** atau **Belum tuntas**, dan ringkasan nilai menghitung berapa siswa tuntas. KKM juga menjadi batas bawaan di [Analisis per TP](Analisis-per-TP).

## Bobot soal

Poin tiap soal dikalikan bobotnya (bawaan 1). Bobot **0** berarti soal tidak dihitung, misalnya soal yang ternyata salah ketik.

- Isi bobot per soal, atau pakai baris cepat: **Soal no.** … **sampai** … **bobot** … lalu **Terapkan**.
- **Kembalikan semua ke 1** untuk mengulang.

## Kalau aturan belum valid

Misalnya poin benar 0, atau KKM di luar rentang nilai. Qoreksiin menampilkan alasannya, dan hasil di bawah tetap memakai aturan terakhir yang valid sampai Anda membetulkannya.
