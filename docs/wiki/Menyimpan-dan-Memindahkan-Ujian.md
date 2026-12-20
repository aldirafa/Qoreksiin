# Menyimpan dan memindahkan ujian

## Tersimpan otomatis

Setiap perubahan pada ujian, kelas, dan bank TP **tersimpan otomatis** di laptop ini. Di bawah judul ujian tertulis **Tersimpan otomatis** (atau **Menyimpan…**).

Klik **Tutup** untuk kembali ke halaman awal. Ujian yang pernah dibuka muncul di **Ujian tersimpan**; klik untuk membukanya lagi.

![Ujian tersimpan](images/ujian-tersimpan.png)

Menghapus ujian dari daftar ini meminta konfirmasi dan **tidak bisa dibatalkan**. Simpan sebagai file dulu kalau masih mungkin dibutuhkan.

## Simpan sebagai file `.qoreksiin`

Klik **Simpan sebagai file** di judul ujian, atau ikon simpan di daftar **Ujian tersimpan**. Satu file berisi seluruh ujian: kunci, jawaban, aturan penilaian, kode LJK, dan TP.

Gunanya:

- **Cadangan**, misalnya ke flashdisk atau Google Drive.
- **Pindah laptop**: buka file itu di laptop lain lewat **Pilih file .qoreksiin**.
- **Berbagi** dengan guru lain yang memakai Qoreksiin.

File ujian berisi nama dan jawaban siswa, jadi simpan dan bagikan dengan hati-hati.

## Memindahkan semua data sekaligus

Ujian, daftar kelas, dan bank TP disimpan dalam satu file database `qoreksiin.db`:

| Sistem  | Lokasi                                            |
| ------- | ------------------------------------------------- |
| Windows | `%APPDATA%\id.qoreksiin.app\`                     |
| macOS   | `~/Library/Application Support/id.qoreksiin.app/` |
| Linux   | `~/.config/id.qoreksiin.app/`                     |

Untuk memindahkan semuanya: tutup Qoreksiin di kedua laptop, salin `qoreksiin.db` ke lokasi yang sama di laptop baru (timpa file yang ada), lalu buka Qoreksiin.

Sistem poin kustom, aturan terakhir, bahasa, dan tema disimpan terpisah di pengaturan aplikasi dan tidak ikut berpindah.
