# Baca foto dengan AI

Untuk lembar yang **tidak bisa** dibaca pembaca LJK offline: jawaban tulisan tangan, LJK format lain, atau lembar soal yang pilihannya dilingkari. Foto dikirim ke layanan AI pilihan Anda, memakai **API key milik Anda sendiri**. Fitur ini opsional, butuh internet, dan hanya ada di aplikasi desktop.

Kartunya ada di tab **LJK & Foto**, di bawah **Baca LJK**.

## 1. Pilih layanan dan simpan API key

![Pengaturan AI](images/ai-atur.png)

| Layanan                | Catatan                                                                                                                                               | Tempat membuat API key                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Google Gemini**      | Ada kuota gratis harian. Cukup masuk dengan akun Google.                                                                                              | [Google AI Studio](https://aistudio.google.com/apikey)      |
| **OpenRouter**         | Satu key untuk banyak model. Model `openrouter/free` memilih model gratis yang bisa membaca gambar.                                                   | [OpenRouter](https://openrouter.ai/settings/keys)           |
| **Anthropic (Claude)** | Sangat akurat membaca tulisan tangan, tetapi berbayar per pemakaian.                                                                                  | [Claude Console](https://platform.claude.com/settings/keys) |
| **OpenAI-compatible**  | Server apa pun yang mengikuti format OpenAI: OpenAI, Groq, atau server di komputer ini seperti Ollama dan LM Studio. Model harus bisa membaca gambar. | dari penyedia server                                        |

1. Pilih **Layanan AI**. **Model** sudah terisi model bawaan; ganti kalau perlu.
2. Tempel **API key**, klik **Simpan key**.

API key disimpan di **keychain sistem** (Windows Credential Manager, macOS Keychain, atau Secret Service di Linux), bukan di file biasa, dan hanya dikirim ke layanan itu. Klik **Ubah**, lalu **Hapus key** untuk menghapusnya.

## 2. Izinkan pengiriman foto

![Persetujuan mengirim foto](images/ai-izin.png)

Sebelum foto pertama dikirim, Qoreksiin meminta persetujuan Anda **sekali per layanan**. Foto lembar jawaban, termasuk nama siswa yang tertulis di sana, akan dikirim ke layanan itu dan tunduk pada kebijakan privasinya. Izin bisa dicabut kapan saja lewat **Cabut izin**.

Pertimbangkan aturan sekolah tentang data siswa sebelum memakai layanan online. Kalau tidak boleh mengirim data keluar, pakai [LJK](LJK-dan-Foto) (sepenuhnya offline) atau server di komputer sendiri seperti Ollama.

## 3. Baca foto

- Seret foto ke kotaknya, atau klik untuk memilih. **Satu foto (atau satu halaman PDF) untuk satu siswa.**
- Foto yang terang dan tegak memberi hasil terbaik.
- AI hanya diminta membaca **tanda yang dibuat siswa**, bukan mengerjakan soal.

Hasilnya masuk ke daftar **Periksa hasil bacaan** yang sama dengan LJK:

- Nama yang terbaca dicocokkan ke daftar siswa (**Cocok lewat nama**). Kalau tidak terbaca, pilih siswanya sendiri.
- Jawaban ganda atau tidak terbaca ditandai untuk dicek.
- **AI bisa salah baca**: selalu cocokkan dengan fotonya sebelum menyimpan.
- Kalau gagal (misalnya kuota gratis habis), klik **Coba lagi** setelah beberapa saat.

## Pesan galat yang sering muncul

| Pesan                               | Artinya                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| API key ditolak                     | Key salah atau sudah dicabut. Buat key baru lalu simpan lagi.                             |
| Batas pemakaian tercapai            | Biasanya kuota gratis habis. Tunggu sebentar atau besok, atau ganti layanan.              |
| Model tidak ditemukan               | Nama model salah, atau model tidak bisa membaca gambar.                                   |
| Keychain komputer tidak bisa dibuka | Di Linux, pastikan GNOME Keyring atau KWallet berjalan.                                   |
| Alamat server tidak diizinkan       | Server kustom wajib `https://`; `http://` hanya untuk server di komputer ini (localhost). |
