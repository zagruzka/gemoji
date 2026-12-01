# ASTRONOISE — Game Design Document (GDD)

## 1. Gambaran Umum

* **Judul:** Astronoise
* **Genre:** Co-op Asymmetric Puzzle / Party Game
* **Jumlah Pemain:** 2 – 8 Pemain
* **Platform:** Web (Mobile-First)
* **Fase Saat Ini:** MVP / Testing (2 Modul Inti: `MAZE` & `ALIEN_GLYPHS`)

### Konsep Inti

Astronoise adalah permainan teka-teki kooperatif berbasis komunikasi suara (*voice bottleneck*). Pemain dibagi menjadi beberapa **skuad kecil berpasangan** yang bekerja secara paralel di bawah **1 timer global**. Tantangan utamanya datang dari kombinasi teka-teki asimetris dan keributan suara (*noise*) antar-skuad yang saling tumpang tindih di satu ruangan atau *voice call*.

---

## 2. Alur Permainan & Sistem Sektor

### Struktur Sesi (1 Sektor = 1 Modul)

* Permainan berjalan bertahap per sektor (default **5 sektor**, dapat dikonfigurasi di Lobby bersama **Filter Modul** dan **Preset Durasi**).
* Setiap sektor memunculkan **1 jenis modul** untuk seluruh skuad.
* **Progresi Kesulitan Berulang:** Variasi kesulitan suatu modul otomatis meningkat setiap kali modul yang sama muncul kembali di sektor selanjutnya.
* **Acak Pasangan & Tukar Peran (Blind Squad):** Setiap memasuki sektor baru, server otomatis mengacak ulang pasangan skuad, menukar peran (**Instruktor** ↔ **Aktor**), dan memberi setiap skuad **nama fantasi unik** (misal *Zorvath*, *Morgulon*, *Kaeloria*). Nama skuad baru muncul saat permainan berjalan dan nama rekan **disembunyikan** sehingga pemain wajib menyebut nama skuadnya untuk menemukan pasangan lewat suara!
* **Mode Latihan (Tanpa Timer):** Tersedia preset **Latihan** di Lobby tanpa batas waktu (`∞`) untuk beradaptasi dengan mekanik modul dan komunikasi suara; kesalahan tetap memberi efek visual & reset lokal tanpa *Game Over*.
* **Transisi Antar-Sektor:** Setelah semua skuad menuntaskan sektor, layar menampilkan **Leaderboard waktu penyelesaian tiap skuad** (sekaligus mengungkap siapa saja anggota di balik tiap nama skuad) serta nama skuad & peran barumu untuk sektor berikutnya sambil menunggu seluruh pemain menekan **Ready**.
* **Syarat Lolos Sektor:** Sektor dianggap selesai apabila **semua skuad** berhasil menuntaskan modulnya sebelum waktu habis.

### Sistem No-HP & Penalti Waktu

Astronoise **tidak menggunakan sistem HP (Hull Integrity)**. Seluruh skuad berbagi **1 Countdown Timer Global** per sektor:

* **Menang Sektor:** Semua skuad selesai sebelum timer menyentuh `00:00`. Timer langsung di-reset penuh pada sektor berikutnya.
* **Kalah (Game Over):** Timer menyentuh `00:00` di sektor mana pun.
* **Penalti Bersama:** Kesalahan aksi oleh skuad mana pun langsung memangkas sisa timer global.
* **Feedback Visual (MVP tanpa Audio):** Saat terkena penalti, layar seluruh pemain berkedip merah, bergetar disertai animasi teks **`-5s`** / **`-3s`** yang melayang turun dari bar timer.

---

## 3. Sistem Pembagian Skuad (`1+1` & `1+2`)

Untuk menjaga beban kerja tetap seimbang dan menghindari pemain yang menganggur, pemain dibagi menjadi skuad berisi **`1 Instruktor + 1 Aktor`**. Jika total pemain ganjil, salah satu skuad otomatis menjadi **`1 Instruktor + 2 Aktor`**.

| Total Pemain | Jumlah Skuad | Komposisi Skuad *(Instruktor + Aktor)* |
| :---: | :---: | :--- |
| **2** | 1 | `(1 + 1)` |
| **3** | 1 | `(1 + 2)` |
| **4** | 2 | `(1 + 1)`, `(1 + 1)` |
| **5** | 2 | `(1 + 1)`, `(1 + 2)` |
| **6** | 3 | `(1 + 1)`, `(1 + 1)`, `(1 + 1)` |
| **7** | 3 | `(1 + 1)`, `(1 + 1)`, `(1 + 2)` |
| **8** | 4 | `(1 + 1)`, `(1 + 1)`, `(1 + 1)`, `(1 + 1)` |

* **Status Skuad Selesai Duluan:** Skuad yang berhasil menyelesaikan modul lebih cepat akan melihat **waktu penyelesaian skuad mereka** (misal: *"Selesai dalam 18.4 detik"*), **progress bar global** keseluruhan skuad, serta ringkasan progres skuad lain yang masih berjuang sembari memantau sisa waktu global.

---

## 4. Spesifikasi Modul (Fase MVP / Testing)

### Ringkasan Balancing

| Kode Modul | Nama Modul | Base Time | Penalti Salah | Efek Lokal Penalti |
| :--- | :--- | :---: | :---: | :--- |
| `MAZE` | Maze Navigation | `50 detik` | **`-5 detik`** | Posisi bidak tetap (tidak reset ke awal). |
| `ALIEN_GLYPHS` | Alien Glyphs | `45 detik` | **`-3 detik`** | Progres urutan skuad tersebut reset ke `0`. |

*(Catatan: Angka `Base Time` dan penalti di atas adalah nilai awal untuk testing dan dapat disesuaikan kembali berdasarkan hasil playtest).*

---

### Modul 1: Maze Navigation (`MAZE`)

* **Layar Instruktor:** Melihat peta *maze* lengkap (tembok, dan titik *finish*) pada **grid polos tanpa label koordinat**.
* **Layar Aktor:** Melihat bidak pada **grid polos tanpa label koordinat** beserta tombol navigasi arah tanpa melihat tembok *maze*.
* Bidak ditaruh random, jadi instruktor harus bertanya posisi bidak.
* **Mode Standar (`1 + 1`):**
  * Aktor memegang 4 tombol arah penuh (`ATAS`, `BAWAH`, `KIRI`, `KANAN`) untuk menggerakkan 1 bidak.
* **Adaptasi Skuad Ganjil (`1 + 2` — *Split Button*):**
  * 4 tombol arah dipecah rata ke 2 Aktor: Aktor A memegang `ATAS` & `BAWAH`, sedangkan Aktor B memegang `KIRI` & `KANAN`. Kedua Aktor melihat posisi bidak yang sama.
* **Aturan Penalti:** Menabrak tembok langsung memotong timer global **`-5 detik`** tanpa mengembalikan bidak ke titik awal.
* **Variasi Kesulitan (Bertambah saat Modul Diulang di Sektor Selanjutnya):**
  1. **Grid Lebih Besar:** Naik dari `5×5` menjadi `6×6`.
  2. **Rotate Peta:** Seluruh grid (tembok, titik *finish*, dan posisi bidak) ikut berputar 90° searah jarum jam setiap **5 langkah apa pun** (baik langkah valid maupun saat menabrak tembok).
  3. **Kontrol Terbalik (*Inverted*):** Tombol arah Aktor bekerja terbalik (disertai indikator peringatan di layar Aktor).

---

### Modul 2: Alien Glyphs (`ALIEN_GLYPHS`)

- **Desain Simbol:** Menggunakan ikon SVG abstrak atau karakter kuno/unik (`Ѭ`, `ϗ`, `Ѯ`, `Ҩ`, `Ͽ`, `Ѫ`, `Ψ`, `Ω`) agar tidak memiliki nama baku dan memicu deskripsi visual yang lucu.
- **Alur Komunikasi 2 Arah (*Multi-Column*):**
  - Layar Instruktor menampilkan beberapa **kolom vertikal** daftar simbol tanpa petunjuk kolom mana yang aktif. Tiap kolom wajib memiliki minimal `1 simbol unik` (tidak muncul di kolom lain) agar hasil pencocokan tidak ambigu.
  - Aktor mendeskripsikan simbol yang muncul di layarnya → Instruktor menemukan kolom yang memuat seluruh simbol tersebut → Instruktor memandu urutan tekan dari **atas ke bawah**.
- **Validasi Batch (Setelah Semua Entry Terisi):**
  - Saat Aktor menekan simbol, **tidak ada tanda benar/salah pada tombol**. Sebagai gantinya, layar menampilkan **barisan urutan simbol yang sudah ditekan** (*entry sequence*).
  - Validasi dilakukan sekaligus **setelah seluruh slot entry terisi** (6 atau 8 simbol): jika seluruh urutan tepat maka skuad langsung selesai; jika ada kesalahan mana pun maka timer global dipotong **`-3 detik`** dan seluruh entry skuad tersebut di-reset kembali ke `0`.
- **Mode Standar (`1 + 1` — *Urutan*):**
  - **Layar Instruktor:** Menampilkan `3 kolom` vertikal (masing-masing berisi `6 simbol`).
  - **Layar Aktor:** Menampilkan `6 tombol simbol` dalam posisi acak (seluruhnya berasal dari 1 kolom aktif, tanpa simbol jebakan).
- **Adaptasi Skuad Ganjil (`1 + 2` — *Estafet*):**
  - **Layar Instruktor:** Menampilkan `3 kolom` vertikal (masing-masing berisi `6 simbol`).
  - **Layar Aktor A & B:** Ke-6 simbol dari kolom aktif dibagi rata secara acak ke kedua layar (masing-masing `3 tombol simbol`, tanpa simbol jebakan). Kedua Aktor sama-sama melapor untuk mengidentifikasi kolom aktif, lalu mengisi urutan simbol secara bergantian (estafet) sesuai urutan kolom.
- **Aturan Penalti:** Urutan akhir yang tidak cocok memotong timer global **`-3 detik`** dan mereset entry urutan skuad tersebut kembali ke `0`.
- **Variasi Kesulitan (Bertambah saat Modul Diulang di Sektor Selanjutnya):**
  1. **Kolom & Urutan Lebih Panjang:** Daftar Instruktor naik menjadi `4 kolom`; panjang urutan naik menjadi `8 simbol` (dibagi `4 + 4` pada mode `1+2`).
  2. **Simbol Terputar (*Rotated*):** Simbol di layar Aktor diputar acak `90°`, `180°`, atau `270°`.
  3. **Simbol Teracak:** Setiap kali aktor menekan simbol, posisi seluruh tombol simbol diacak ulang — pada mode `1+2`, simbol juga dapat berpindah antar-Aktor.

---

## 5. Roadmap Modul Tambahan (Menyusul)

Setelah mekanisme inti, *balancing* waktu, dan alur skuad pada `MAZE` dan `ALIEN_GLYPHS` teruji dengan baik, modul-modul tambahan akan dirancang menggunakan standar yang sama (mendukung mode `1+1` dan adaptasi `1+2`) untuk melengkapi variasi 5 sektor tanpa pengulangan.

---

## 6. Arsitektur UI/UX & Catatan Teknis Backend

### UI/UX (Mobile-First)
1. **Top Bar (Global):** Indikator Sektor (`SEKTOR 1`), Nama Modul, status progres skuad, dan **Countdown Timer Bar** dengan animasi penalti (`-5s` / `-3s`).
2. **Main Area (Asimetris):** 100% ruang layar difokuskan hanya pada 1 modul aktif (Peta/Daftar Simbol untuk Instruktor; Panel Tombol untuk Aktor) tanpa perlu berpindah *tab* atau *scroll*.