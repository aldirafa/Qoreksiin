# Memasang Qoreksiin

Qoreksiin berjalan di **Windows 10/11**, **macOS 11 ke atas** (Intel maupun Apple Silicon), dan **Linux**. Tidak perlu internet untuk memakainya, kecuali untuk fitur baca foto dengan AI dan pemeriksaan pembaruan.

## 1. Unduh installer

Buka [halaman rilis](https://github.com/aldirafa/Qoreksiin/releases/latest), lalu di bagian **Assets** pilih file untuk sistem Anda:

| Sistem                | File                                                     |
| --------------------- | -------------------------------------------------------- |
| Windows               | `Qoreksiin_x.y.z_x64-setup.exe` (disarankan) atau `.msi` |
| macOS                 | `Qoreksiin_x.y.z_universal.dmg`                          |
| Linux (Ubuntu/Debian) | `.deb`                                                   |
| Linux (Fedora)        | `.rpm`                                                   |
| Linux (lainnya)       | `.AppImage`                                              |

## 2. Pasang

### Windows

1. Jalankan file `-setup.exe`.
2. Installer belum memakai _code signing_, jadi Windows menampilkan layar biru **"Windows protected your PC"**. Klik **More info**, lalu **Run anyway**.
3. Ikuti langkah installer sampai selesai. Qoreksiin muncul di menu Start.

### macOS

1. Buka file `.dmg`, lalu seret **Qoreksiin** ke folder **Applications**.
2. Buka aplikasi **Terminal**, tempel perintah ini, lalu tekan Enter:

   ```sh
   xattr -cr "/Applications/Qoreksiin.app"
   ```

   Tanpa langkah ini macOS akan bilang aplikasinya "rusak" (_damaged_). Perintah ini hanya menghapus tanda "diunduh dari internet". Lakukan hanya untuk installer dari halaman rilis resmi.
3. Buka Qoreksiin dari Launchpad atau folder Applications.

### Linux

- **`.deb`**: `sudo apt install ./Qoreksiin_x.y.z_amd64.deb`
- **`.rpm`**: `sudo dnf install ./Qoreksiin-x.y.z-1.x86_64.rpm`
- **`.AppImage`**: beri izin jalan (`chmod +x Qoreksiin_*.AppImage`), lalu jalankan.

Fitur baca foto dengan AI menyimpan API key di keyring sistem, jadi pastikan GNOME Keyring atau KWallet berjalan.

## 3. Pertama kali dibuka

- Bahasa tampilan bisa diganti di pojok kanan atas (Bahasa Indonesia atau English), begitu juga tema terang/gelap.
- Menu di kiri: **Koreksi** (ujian), **Kelas** (daftar siswa), **Bank TP** (tujuan pembelajaran), dan **Tentang** (versi aplikasi, pembaruan, dan tautan ke panduan ini).

Lanjut ke [Mulai koreksi](Mulai-Koreksi).

## Memperbarui dan menghapus

- Versi baru dipasang dari dalam aplikasi; lihat [Pembaruan aplikasi](Pembaruan-Aplikasi).
- Menghapus aplikasi (lewat **Settings → Apps** di Windows, atau menghapus dari Applications di macOS) **tidak** menghapus ujian dan kelas yang tersimpan. Lihat [Menyimpan dan memindahkan ujian](Menyimpan-dan-Memindahkan-Ujian) untuk lokasi datanya.
