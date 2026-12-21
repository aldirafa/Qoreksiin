# Merilis versi baru

Qoreksiin memeriksa pembaruan setiap kali dibuka. Kalau ada versi baru, guru ditanya dulu; setelah setuju, update diunduh, dipasang, lalu aplikasi dimulai ulang. Update hanya diterima kalau ditandatangani dengan kunci rilis Qoreksiin.

## Persiapan sekali saja: kunci tanda tangan

Lakukan di laptop, di folder repo.

1. Buat pasangan kunci:

   ```bash
   bun run tauri signer generate -w ~/.tauri/qoreksiin.key
   ```

   Isi password saat diminta. Hasilnya dua file: `~/.tauri/qoreksiin.key` (private key, **rahasia**) dan `~/.tauri/qoreksiin.key.pub` (public key).

2. **Simpan cadangan** private key dan password-nya, misalnya di password manager. Kalau hilang, update berikutnya tidak bisa ditandatangani: guru harus memasang ulang versi baru secara manual. Jangan pernah commit private key.

3. Di GitHub, buka repo → **Settings → Secrets and variables → Actions** (bisa dari browser HP):
   - Tab **Secrets** → _New repository secret_:
     - `TAURI_SIGNING_PRIVATE_KEY`: seluruh isi file `qoreksiin.key`.
     - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: password dari langkah 1.
   - Tab **Variables** → _New repository variable_:
     - `TAURI_UPDATER_PUBKEY`: seluruh isi file `qoreksiin.key.pub`.

Tanpa ketiganya, workflow tetap membuat installer seperti biasa, tapi aplikasi hasil build itu tidak memeriksa pembaruan (halaman Tentang menyarankan unduh manual).

## Setiap rilis

1. Tulis catatan rilis di `docs/releases/vX.Y.Z.md` (nama file sama dengan tag, mis. `docs/releases/v0.2.0.md`). Isinya menjadi deskripsi rilis di GitHub **dan** catatan "Apa yang baru" di aplikasi.
   - Pakai teks polos dan daftar `- `. Aplikasi menampilkan teks apa adanya, jadi judul `##`, huruf tebal, atau tautan Markdown akan terlihat sebagai tanda baca. Tautan ditulis sebagai alamat biasa.
   - Lihat [`docs/releases/v0.1.0.md`](releases/v0.1.0.md) sebagai contoh.
2. Naikkan `version` di `package.json` (mis. `0.2.0`). Commit keduanya, lalu merge ke `main`.
3. Buat dan push tag yang sama dari `main`:

   ```bash
   git tag v0.2.0
   ```

   ```bash
   git push origin v0.2.0
   ```

4. Workflow **Build installers** membuat **draft release** berisi installer Windows, macOS, Linux, file tanda tangan `.sig`, dan `latest.json`. Kalau file catatan untuk tag itu tidak ada, dipakai catatan bawaan yang singkat (dan workflow memberi peringatan).
5. Cek installernya, lalu klik **Publish release**. Jangan tandai sebagai pre-release.
   - Mengedit deskripsi rilis di GitHub hanya mengubah halaman rilis. Catatan di aplikasi diambil dari `latest.json`, yang ditulis saat build. Kalau catatannya perlu diperbaiki sebelum terbit: hapus draft dan tag-nya, perbaiki file catatan, lalu tag ulang.
6. Begitu rilis terbit, aplikasi guru yang dibuka (dan terhubung internet) menawarkan pembaruan.

Catatan: versi yang dipasang sebelum kunci disiapkan tidak bisa memperbarui diri. Versi bertanda tangan pertama perlu dipasang manual sekali.
