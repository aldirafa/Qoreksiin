# Daftar kelas

Menu **Kelas** menyimpan nama siswa per kelas, lengkap dengan nomor absen. Cukup diisi sekali di awal tahun ajaran, lalu dipakai lagi di setiap ujian dan LJK.

## Menambah kelas

Kartu **Tambah kelas** punya tiga pilihan:

- **Kelas baru**: beri nama kelas (misalnya `VII-A`), klik **Buat kelas**, lalu isi siswanya.
- **Impor dari Excel**: kolom yang dibaca adalah **No** (nomor absen), **Nama**, dan **Kelas**. Satu file boleh berisi beberapa kelas kalau ada kolom Kelas. Judul di atas tabel (misalnya "DAFTAR SISWA") tidak masalah. Klik **Unduh template** kalau belum punya filenya.
- **Ambil dari ujian lama**: pilih ujian yang sudah tersimpan; siswanya dikelompokkan menurut kolom kelas di ujian itu.

![Impor daftar kelas dari Excel](images/kelas-impor.png)

Sebelum disimpan, periksa nama setiap kelas yang ditemukan. Kalau kelas dengan nama yang sama sudah ada, siswanya **digabung** ke kelas itu, dan nama yang sudah ada tidak dibuat dobel.

## Mengubah kelas

Klik kelas di **Kelas tersimpan** untuk membukanya. Perubahan tersimpan otomatis.

![Mengubah kelas](images/kelas-ubah.png)

- Ubah nomor absen atau nama langsung di daftar. **Tambah siswa** menambah satu baris.
- **Tempel daftar nama**: satu siswa per baris. Nomor absen di depan boleh ada (`1. Ani Rahmawati`), dan bisa ditempel langsung dari kolom Excel.
- **Urutkan & isi nomor**: mengurutkan menurut nomor absen dan memberi nomor pada siswa yang belum punya.
- Qoreksiin memberi peringatan kalau satu nomor absen dipakai lebih dari satu siswa.

## Memakai daftar kelas

- **Ujian baru**: di [Mulai koreksi](Mulai-Koreksi), kartu **Ketik jawaban manual**, centang kelasnya di **Isi siswa dari kelas**.
- **Ujian yang sudah ada**: di tab **Jawaban**, klik **Tambah dari daftar kelas**. Siswa yang sudah ada di ujian dilewati.
- **LJK kosong**: nomor absen yang dihitamkan siswa dicocokkan ke siswa dengan nomor absen itu. Lihat [LJK dan foto](LJK-dan-Foto).

Mengubah daftar kelas tidak mengubah ujian yang sudah dibuat.
