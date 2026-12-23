<p align="center">
  <img src="test/title.jpg" alt="MyBiniku" width="100%">
</p>

<h1 align="center">MyBiniku</h1>

<p align="center">Chatbot WhatsApp sebagai istri virtual, dengan kepribadian yang bisa kamu atur sendiri.</p>

<p align="center">
  <a href="https://github.com/RullzFuqi/MyBiniku/stargazers"><img src="https://img.shields.io/github/stars/RullzFuqi/MyBiniku?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/RullzFuqi/MyBiniku/forks"><img src="https://img.shields.io/github/forks/RullzFuqi/MyBiniku?style=flat-square" alt="Forks"></a>
  <a href="https://github.com/RullzFuqi/MyBiniku/issues"><img src="https://img.shields.io/github/issues/RullzFuqi/MyBiniku?style=flat-square" alt="Issues"></a>
  <img src="https://img.shields.io/github/last-commit/RullzFuqi/MyBiniku?style=flat-square" alt="Last commit">
  <img src="https://img.shields.io/github/repo-size/RullzFuqi/MyBiniku?style=flat-square" alt="Repo size">
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2020.11-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node">
  <img src="https://img.shields.io/badge/WhatsApp-Baileys-25D366?style=flat-square&logo=whatsapp&logoColor=white" alt="Baileys">
</p>

## Apa itu MyBiniku?

MyBiniku adalah bot WhatsApp berbasis [Baileys](https://github.com/WhiskeySockets/Baileys) yang berperan sebagai "bini". Dia bisa diajak ngobrol, mengingat percakapan, mengirim media, dan sesekali chat duluan.

> [!NOTE]
> Otak AI-nya memakai **Logic Bell** dari [Termai API](https://api.termai.cc), dan pencarian media juga lewat Termai. API key diatur di `lib/ai/termai.js`.

## Fitur

- Kepribadian manual, dari karakter anime, atau dari file `.txt` di folder `persona/`
- Status hubungan per user yang berkembang seiring chat
- Kirim gambar, stiker, stiker audio, video, YouTube, dan hasil Google
- Bisa melihat gambar, stiker, dan video dari user
- Chat pribadi dan grup, dengan pilihan grup
- Auto action terjadwal, saat ada member masuk/keluar, atau ada panggilan
- Sistem plugin dengan trigger berbasis AI dan event

## Setup Cepat

Butuh **Node.js 20.11+** dan **ffmpeg**.

```bash
git clone https://github.com/RullzFuqi/MyBiniku.git
cd MyBiniku
npm install
npm start
```

1. Jawab pertanyaan setup di terminal (owner, nama bini, kepribadian, cakupan chat).
2. Login dengan **pairing code** atau **QR**.
3. Kalau grup diaktifkan, pilih grupnya di terminal setelah terhubung.

## Status Hubungan

| Status | Poin |
|---|---|
| Baru Kenal | 0 |
| Kenalan | 15 |
| Teman | 60 |
| Teman Dekat | 150 |
| Gebetan | 300 |
| MyBini 💍 | 600 |

Poin naik atau turun mengikuti respons Logic Bell. Owner otomatis berstatus MyBini.

## Perintah Owner

Ketik `.set` untuk melihat bantuan. Prefix `!`, `#`, dan `/` juga bisa.

| Perintah | Fungsi |
|---|---|
| `.set owner <nomor>` | Ganti nomor owner |
| `.set ownername <nama>` | Ganti nama owner |
| `.set creator <nama>` | Nama pembuat yang disebut bot |
| `.set nama <nama>` | Ganti nama bini |
| `.set persona <teks>` | Ganti kepribadian |
| `.set anime <karakter>` | Kepribadian dari karakter anime |
| `.set private all\|owner\|off` | Cakupan chat pribadi |
| `.set group on\|off` | Aktif di grup |
| `.set grup semua\|tambah\|hapus\|reset` | Pilih grup |
| `.set auto on\|off` | Auto action |
| `.set online on\|off` | Selalu terlihat online |
| `.set status <nomor> <0-5>` | Atur status user |

## Membuat Plugin

Taruh file di `plugins/` (subfolder boleh). Satu file bisa berisi satu plugin atau array plugin.

```js
export default {
  name: 'halo',
  trigger: 'message:user minta disapa',
  run: async ({ say }) => say('Halo juga!'),
};
```

Trigger `message:` dipilih oleh AI, sedangkan `action:` dipicu sistem, misalnya `action:call` atau `action:time@0 7 * * *`.

## Struktur

```
MyBiniku/
├── index.js       setup terminal
├── lib/           inti bot
├── plugins/       fitur tambahan
├── persona/       kepribadian (.txt)
└── data/          sesi dan riwayat (jangan diunggah)
```

## Catatan

MyBiniku tidak berafiliasi dengan WhatsApp. Bot tidak resmi berisiko diblokir, jadi sebaiknya pakai nomor cadangan. Isi chat dikirim ke Termai API untuk diproses.

## Statistik

<p align="center">
  <a href="https://star-history.com/#RullzFuqi/MyBiniku&Date">
    <img src="https://api.star-history.com/svg?repos=RullzFuqi/MyBiniku&type=Date" alt="Star history" width="80%">
  </a>
</p>

Stiker audio: kode asli oleh **Nimzz**, remake oleh **ZavedyaID**.

---

<p align="center">
  <a href="https://github.com/RullzFuqi"><img src="https://github.com/RullzFuqi.png" width="64" alt="RullzFuqi"></a><br>
  <b><a href="https://github.com/RullzFuqi">RullzFuqi</a></b><br>
  <sub>Made By Claude AI</sub>
</p>
