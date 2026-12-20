# Analisis butir soal (ABS)

Bagian **Analisis butir soal (ABS)** di tab **Hasil** menilai kualitas setiap soal dengan teori tes klasik, seperti ANATES. Hasilnya membantu memutuskan soal mana yang layak dipakai lagi, direvisi, atau dibuang.

![Analisis butir soal](images/abs.png)

## Yang perlu diketahui dulu

- Setiap soal dihitung **benar (1) atau salah (0)**. Sistem poin dan bobot di [aturan penilaian](Aturan-Penilaian) tidak dipakai di sini.
- ABS mengikuti filter **Tampilkan kelas**: semua siswa, atau satu kelas saja.
- Dengan kurang dari 10 siswa hasilnya kurang stabil. Idealnya 30 siswa atau lebih, misalnya satu angkatan sekaligus.

## Ringkasan

- **Reliabilitas KR-20** dan **KR-21**: konsistensi tes secara keseluruhan. Tinggi ≥ 0,70; cukup 0,50–0,69; rendah < 0,50.
- **Rata-rata benar** dan simpangan baku.
- **Kelompok atas/bawah**: 27% siswa dengan jumlah benar tertinggi dan terendah. Kalau siswa kurang dari 30, dibagi dua (50% atas, 50% bawah).
- Jumlah soal **Diterima**, **Direvisi**, dan **Dibuang**.

## Per butir soal

| Kolom             | Arti                                                   | Kategori                                                                              |
| ----------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| **Kesukaran (p)** | Proporsi siswa yang menjawab benar                     | Sukar < 0,30 · Sedang 0,30–0,70 · Mudah > 0,70                                        |
| **Daya beda (D)** | p kelompok atas − p kelompok bawah                     | Baik sekali ≥ 0,40 · Baik 0,30–0,39 · Cukup 0,20–0,29 · Jelek 0,00–0,19 · Negatif < 0 |
| **r pbis**        | Korelasi point-biserial antara soal itu dan skor total | Makin tinggi makin baik                                                               |
| **Rekomendasi**   | Lihat di bawah, beserta alasannya                      | Diterima · Direvisi · Dibuang                                                         |

**Rekomendasi**

- **Diterima**: D ≥ 0,30, p 0,30–0,70 (atau 0,20–0,80 bila D ≥ 0,40), dan semua pengecoh berfungsi.
- **Dibuang**: D < 0,20.
- Selain itu **Direvisi**, dengan alasan seperti "terlalu mudah" atau "pengecoh A perlu diganti".

Daya beda **negatif** berarti siswa kelompok bawah justru lebih banyak benar. Periksa lagi kuncinya; bisa jadi kuncinya salah ketik.

## Sebaran jawaban dan pengecoh

Klik panah di depan nomor soal untuk melihat berapa siswa memilih setiap opsi, dari kelompok atas dan bawah. Sebuah pengecoh (opsi yang bukan kunci) dianggap **berfungsi** bila dipilih minimal 5% siswa dan tidak lebih banyak dipilih kelompok atas daripada kelompok bawah.

## Unduh

**Unduh Excel**, **Unduh Word**, atau **Unduh PDF** berisi ringkasan, tabel per butir, sebaran jawaban, dan kriteria yang dipakai, siap dilampirkan ke laporan analisis.
