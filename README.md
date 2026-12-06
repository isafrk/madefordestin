# Made For Destin 🎁

Website ucapan ulang tahun interaktif statis (HTML/CSS/JS murni) yang siap di-deploy ke Vercel.

## Kustomisasi Sebelum Deploy
1. **Foto Destin**: Ganti file gambar di folder `image/photos/` (`b1.jpeg`, `b2.jpeg`, `b3.jpeg`, `b5.jpeg`) atau sesuaikan daftar `pages` di `jscp/settings.js`.
2. **Ucapan & Teks Intro**: Edit `sequence`, `matrixText`, dan `content` per halaman di `jscp/settings.js`.
3. **Musik Latar**: Ganti file `music/hbdmusic1.mp3` (atau ubah `music` di `jscp/settings.js`).
4. **Open Graph Preview (Opsional)**: Setelah mendapat URL final Vercel (misal `https://madefordestin.vercel.app`), ubah `og:image` dan `twitter:image` di `index.html` menjadi URL absolut agar preview link di WhatsApp/Telegram tampil optimal.

## Cara Deploy ke Vercel
- **Via Vercel CLI**:
  ```powershell
  cd D:\madefordestin
  npx vercel --prod
  ```
- **Via Vercel Dashboard / GitHub**:
  Push folder `D:\madefordestin` ke repository GitHub lalu import di Vercel dengan *Framework Preset* `Other` (tanpa build command, output directory `.`).
