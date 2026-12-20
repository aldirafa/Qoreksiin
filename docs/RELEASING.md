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

1. Naikkan `version` di `package.json` (mis. `0.2.0`), commit ke `main`.
2. Buat dan push tag yang sama:

   ```bash
   git tag v0.2.0
   ```

   ```bash
   git push origin v0.2.0
   ```

3. Workflow **Build installers** membuat **draft release** berisi installer Windows, macOS, Linux, file tanda tangan `.sig`, dan `latest.json`.
4. Cek installernya, tulis catatan rilis (ditampilkan di aplikasi sebagai "Apa yang baru"), lalu klik **Publish release**. Jangan tandai sebagai pre-release.
5. Begitu rilis terbit, aplikasi guru yang dibuka (dan terhubung internet) menawarkan pembaruan.

Catatan: versi yang dipasang sebelum kunci disiapkan tidak bisa memperbarui diri. Versi bertanda tangan pertama perlu dipasang manual sekali.
