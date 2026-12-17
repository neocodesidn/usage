# NeoChat — Telegram × 9Router

Bot Telegram pribadi, tanpa prefix atau slash command untuk percakapan. Menggunakan Node.js 22+, native fetch, Telegram Bot API long polling dan OpenAI-compatible API 9Router. Tidak membutuhkan port publik, webhook, SQLite, atau dependency npm.

## Setup

1. Buat bot baru melalui @BotFather dan salin token. Jangan bagikan token maupun API key.
2. Ekstrak ZIP di VPS atau Termux Ubuntu. Masuk ke direktori `NeoChat-9Router`.
3. Jalankan `cp .env.example .env`, kemudian `nano .env`. Isi token Telegram, URL 9Router, API key dan ID model/Combo. URL yang disediakan hanyalah contoh yang bisa diganti.
4. Untuk melihat daftar model, jalankan `npm run models`. Salin ID persis ke `ROUTER_MODEL`. Combo diatur di dashboard 9Router, bukan di bot.
5. Isi `TELEGRAM_ALLOWED_USERS` dengan ID numerik akun Telegram kamu. Jika belum tahu, biarkan kosong, jalankan `npm start`, lalu kirim pesan apa saja ke bot. Log akan menampilkan `[access] Ditolak: Telegram user ID ...`. Hentikan dengan Ctrl+C, isi ID, lalu jalankan ulang. Jika ingin beberapa pengguna, pisahkan ID dengan koma. Allowlist kosong tidak pernah mengizinkan akses.
6. Jalankan `npm start` untuk mencoba. Buka private chat bot, tekan Start jika Telegram meminta, kemudian kirim pesan biasa. Tidak perlu `/ask`, mention, atau prefix.

## PM2 (VPS, jika PM2 sudah tersedia)

```sh
pm2 start ecosystem.config.cjs
pm2 save
pm2 logs neochat
```

Setelah mengubah `.env`, jalankan `pm2 restart neochat`. Jangan jalankan `npm start` bersamaan dengan PM2. Gunakan satu proses untuk satu token. VPS tetap perlu internet keluar ke Telegram dan 9Router; tidak perlu membuka port masuk. Jika memakai Termux, Android dapat menghentikan proses latar belakang.

## Perilaku

- Private chat saja; grup diabaikan. Pesan teks otomatis dikirim ke `POST /v1/chat/completions`.
- Model/Combo configurable, indikator typing, output panjang dipecah, dan penanganan timeout/rate limit.
- Riwayat per user disimpan dalam `data/<telegram-id>.json`, maksimum 12 pasangan pesan secara default serta batas karakter. Bukan memory tak terbatas. Percakapan dikirim ke 9Router dan provider yang dipilih untuk menghasilkan jawaban. Data lokal berupa JSON tanpa enkripsi; jangan menyimpan informasi sensitif. Hapus file riwayat saat proses bot berhenti jika perlu mengosongkan konteks.
- Output plain text (Markdown mentah mungkin terlihat), belum mendukung gambar, voice, file atau streaming token. Tidak ada web dashboard atau akses shell.
- Satu polling worker memproses pesan berurutan; restart mendadak dapat mengulang update yang belum diakui Telegram. Cocok untuk penggunaan pribadi, bukan trafik besar.

## Troubleshooting

- `401/403`: cek API key 9Router dan izin model; jika log startup gagal, cek token Telegram.
- `404`: jalankan `npm run models` dan pastikan URL benar.
- `429`: cek kuota provider / fallback combo pada dashboard 9Router.
- `409`: hentikan proses bot lain. Jika token sebelumnya memakai webhook, hapus webhook melalui Bot API `deleteWebhook` tanpa membuang pending updates bila masih dibutuhkan.
- `timeout/network`: cek apakah VPS dapat mengakses kedua layanan dan 9Router online. URL `localhost` hanya bekerja jika 9Router berada di mesin yang sama.

## Test

`npm test` menggunakan mock API, tidak memerlukan token. Uji langsung dengan Telegram dan endpoint 9Router milikmu tetap diperlukan.

Referensi: https://core.telegram.org/bots/api dan https://github.com/decolua/9router
