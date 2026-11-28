# Sistem Pakar Rekomendasi ACC Judul (Forward Chaining)

Dokumen ini menjelaskan metode yang dipakai SkripsiLens untuk menarik **rekomendasi ACC judul**
(DITERIMA / PERLU REVISI / DITOLAK). Isinya bisa dipakai sebagai bahan Bab 3 (metode) dan Bab 4 (pengujian).

Keputusan akhir tetap ada pada Kaprodi. Sistem pakar hanya memberi rekomendasi beserta jejak penalarannya.

## 1. Arsitektur singkat

```
PDF Bab 1 ──► Modul NLP ───────────────► Fakta dasar (F1–F13) ──► Mesin inferensi ──► Kesimpulan (G1–G3)
              • text similarity (judul terdahulu)                  forward chaining       + jejak penalaran
              • formula judul & peminatan                          (basis aturan R1–R17)
              • skor sinkron judul–isi (LLM)
              • checklist syarat akademik
```

1. **Modul NLP** (LLM dan text similarity) mengolah dokumen dan menghasilkan nilai mentah, misalnya skor sinkron 82/100 atau kemiripan 63%.
2. **Pembentuk fakta** (`src/lib/pakar/fakta.ts`) mengubah nilai mentah itu menjadi fakta dasar bernilai benar/salah memakai ambang yang bisa diatur Kaprodi.
3. **Mesin inferensi** (`src/lib/pakar/inferensi.ts`) mencocokkan fakta dengan aturan IF–THEN sampai titik tetap, lalu memilih kesimpulan.
4. **Hasil inferensi** disimpan per judul (tabel `HasilInferensi`) bersama fakta awal, langkah per iterasi, dan nomor versi basis aturan yang dipakai.

## 2. Basis pengetahuan

### 2.1 Fakta dasar (F), dihasilkan modul NLP

| Kode | Fakta | Sumber |
|---|---|---|
| F1 | Judul identik dengan judul terdahulu (kemiripan ≥ 80%) | Text similarity |
| F2 | Judul sangat mirip dengan judul terdahulu (≥ 50%, atau ≥ 35% bila metodenya sama) | Text similarity |
| F3 | Formula judul lengkap (4/4 unsur: metode, objek, lokasi/data, tujuan) | Rubrik formula judul |
| F4 | Skor sinkron judul–isi Bab 1 tinggi (≥ 75) | LLM |
| F5 | Skor sinkron judul–isi Bab 1 sedang (di antara F8 dan F4) | LLM |
| F6 | Judul sesuai salah satu peminatan prodi | Klasifikasi peminatan |
| F7 | Syarat akademik mahasiswa terpenuhi | Checklist syarat |
| F8 | Skor sinkron judul–isi Bab 1 rendah (< 50) | LLM |
| F9 | Subbab Latar Belakang tidak ditemukan | Ekstraksi PDF |
| F10 | Formula judul belum lengkap | Rubrik formula judul |
| F11 | Judul orisinal (tidak ada judul terdahulu yang identik/sangat mirip) | Text similarity |
| F12 | Peminatan judul tidak terdeteksi | Klasifikasi peminatan |
| F13 | Syarat akademik belum terpenuhi | Checklist syarat |

Ambang pada F1, F2, F4, dan F8 bisa diubah di menu **Basis Aturan**.

### 2.2 Fakta antara (H), kesimpulan sementara

| Kode | Fakta |
|---|---|
| H1 | Judul orisinal |
| H2 | Judul duplikat |
| H3 | Judul perlu dibedakan dari judul terdahulu |
| H4 | Isi Bab 1 layak (sinkron dengan judul) |
| H5 | Isi Bab 1 perlu perbaikan |
| H6 | Isi Bab 1 tidak layak |
| H7 | Judul layak secara formal |
| H8 | Judul perlu perbaikan formal |

### 2.3 Kesimpulan (G)

| Kode | Kesimpulan | Prioritas |
|---|---|---|
| G3 | DITOLAK | 3 (tertinggi) |
| G2 | PERLU REVISI | 2 |
| G1 | DITERIMA | 1 |

### 2.4 Basis aturan

**Tahap 1: fakta dasar → fakta antara**

| Aturan | IF | THEN | Penjelasan |
|---|---|---|---|
| R1 | F1 | H2 | Judul identik dengan judul terdahulu. |
| R2 | F2 | H3 | Judul sangat mirip, perlu pembeda (objek, metode, atau data). |
| R3 | F11 | H1 | Tidak ditemukan judul terdahulu yang identik atau sangat mirip. |
| R4 | F4 | H4 | Isi Bab 1 sinkron dengan judul. |
| R5 | F5 | H5 | Sebagian subbab Bab 1 kurang sinkron dengan judul. |
| R6 | F8 | H6 | Isi Bab 1 tidak sinkron dengan judul. |
| R7 | F9 | H6 | Subbab Latar Belakang tidak ditemukan. |
| R8 | F3 ∧ F6 | H7 | Formula judul lengkap dan sesuai peminatan. |
| R9 | F10 | H8 | Formula judul belum lengkap. |
| R10 | F12 | H8 | Judul tidak masuk peminatan prodi. |

**Tahap 2: fakta antara → kesimpulan**

| Aturan | IF | THEN | Penjelasan |
|---|---|---|---|
| R11 | H2 | G3 (DITOLAK) | Judul sudah pernah diteliti. |
| R12 | H6 | G3 (DITOLAK) | Isi Bab 1 tidak layak untuk judul ini. |
| R13 | H3 | G2 (PERLU REVISI) | Bedakan judul dari judul terdahulu yang sangat mirip. |
| R14 | H5 | G2 (PERLU REVISI) | Perbaiki subbab yang kurang sinkron dengan judul. |
| R15 | H8 | G2 (PERLU REVISI) | Lengkapi formula judul atau sesuaikan dengan peminatan. |
| R16 | F13 | G2 (PERLU REVISI) | Lengkapi syarat akademik. |
| R17 | H1 ∧ H4 ∧ H7 ∧ F7 | G1 (DITERIMA) | Semua kriteria terpenuhi. |
| R0 | (tidak ada kesimpulan) | G2 (PERLU REVISI) | Aturan cadangan bila tidak ada kesimpulan yang tercapai. |

Semua premis digabung dengan **DAN** (∧). Kondisi **ATAU** ditulis sebagai beberapa aturan dengan konsekuen yang sama, misalnya R6 dan R7 sama-sama menghasilkan H6.

Pada judul yang syarat akademiknya belum lengkap (F13), R16 menghasilkan PERLU REVISI dan tombol DISETUJUI tetap diblokir sampai checklist syarat lengkap.

## 3. Mesin inferensi

### 3.1 Algoritma (pseudocode)

```
FUNGSI ForwardChaining(faktaAwal, aturan):
    WM ← himpunan faktaAwal                        // working memory
    aktif ← aturan yang aktif, diurutkan menurut urutan
    sudahDipakai ← ∅
    iterasi ← 0
    ULANGI
        iterasi ← iterasi + 1
        snapshot ← salinan WM
        baru ← ∅
        UNTUK SETIAP r DALAM aktif:
            JIKA r ∉ sudahDipakai DAN semua premis r ⊆ snapshot MAKA
                catat langkah (iterasi, r, premis, konsekuen)
                sudahDipakai ← sudahDipakai ∪ {r}
                baru ← baru ∪ {konsekuen r}
        WM ← WM ∪ baru
    SAMPAI tidak ada aturan yang aktif pada iterasi ini      // titik tetap
    tujuan ← fakta G yang ada di WM
    JIKA tujuan kosong MAKA kesimpulan ← PERLU REVISI (R0)
    SELAIN ITU kesimpulan ← tujuan dengan prioritas tertinggi (DITOLAK > PERLU REVISI > DITERIMA)
    KEMBALIKAN kesimpulan, WM, langkah
```

Hal yang perlu dijelaskan:

- **Snapshot per iterasi.** Aturan hanya membaca fakta yang ada di awal iterasi. Karena itu fakta antara (H) baru dipakai di iterasi berikutnya, dan jejak penalaran terlihat jelas bertahap.
- **Setiap aturan aktif sekali** (refractoriness), sehingga inferensi pasti berhenti walaupun ada aturan yang saling menghasilkan.
- **Resolusi konflik.** Inferensi berjalan sampai titik tetap. Bila beberapa kesimpulan tercapai, misalnya PERLU REVISI dari R16 dan DITOLAK dari R12, yang dipakai adalah prioritas tertinggi. Alasan dari semua aturan yang mencapai kesimpulan tetap ditampilkan.

### 3.2 Contoh jejak penalaran

Judul ideal:

```
Fakta awal : F3, F4, F6, F7, F11
Iterasi 1  : R3 (F11 → H1), R4 (F4 → H4), R8 (F3 ∧ F6 → H7)
Iterasi 2  : R17 (H1 ∧ H4 ∧ H7 ∧ F7 → G1)
Iterasi 3  : tidak ada aturan baru → titik tetap
Ringkas    : F3, F4, F6, F7, F11 → R3, R4, R8 → H1, H4, H7 → R17 → DITERIMA
```

Judul dengan skor rendah dan syarat belum lengkap:

```
Fakta awal : F8, F10, F11, F12, F13
Iterasi 1  : R3 → H1, R6 → H6, R9 → H8, R10 → H8, R16 → G2
Iterasi 2  : R12 (H6 → G3), R15 (H8 → G2)
Kesimpulan : G2 dan G3 tercapai → dipilih DITOLAK (prioritas tertinggi)
Ringkas    : F8, F10, F11, F12, F13 → R3, R6, R9, R10, R16 → H1, H6, H8 → R12, R15 → DITOLAK
```

## 4. Pengelolaan basis aturan (menu Basis Aturan)

Kaprodi dapat:

- menambah, mengubah, menonaktifkan, dan menghapus aturan;
- menambah dan mengubah fakta antara (H). Fakta antara hanya bisa dihapus bila tidak dipakai aturan;
- mengubah ambang fakta dasar F1, F2, F4, dan F8;
- mengembalikan basis aturan ke bawaan (R1–R17, H1–H8);
- menjalankan ulang inferensi semua judul aktif;
- menguji kombinasi fakta lewat **simulasi**, tanpa menyimpan apa pun.

Admin hanya dapat melihat menu ini.

Sebelum disimpan, aturan divalidasi:

- kode berformat R + angka, unik, dan R0 tidak boleh dipakai;
- minimal satu premis, dan premis bukan kesimpulan G;
- konsekuen berupa H atau G, dan tidak sama dengan premis;
- tidak boleh ada dua aturan dengan premis dan konsekuen yang sama.

Halaman juga memberi peringatan bila ada kesimpulan yang tidak bisa dicapai, atau aturan yang tidak akan pernah aktif.

Setiap perubahan membuat **versi basis aturan** baru (snapshot isi fakta dan aturan). Hasil inferensi menyimpan nomor versinya, jadi alasan rekomendasi lama tetap bisa dijelaskan walaupun aturan sudah berubah.

## 5. Pengujian

### 5.1 Unit test (`npm test`)

| File | Yang diuji |
|---|---|
| `src/lib/pakar/fakta.test.ts` | Pembentukan F1–F13 dari hasil NLP, ambang, dan validasi parameter |
| `src/lib/pakar/inferensi.test.ts` | Kasus uji di bawah, prioritas, R0, aturan nonaktif, siklus, urutan aturan, dan uji menyeluruh 144 kombinasi fakta |
| `src/lib/pakar/validasi.test.ts` | Validasi aturan dan peringatan basis aturan |

### 5.2 Kasus uji black-box (bisa diulang di menu Simulasi)

| No | Fakta awal | Aturan yang aktif | Hasil yang diharapkan |
|---|---|---|---|
| 1 | F3, F4, F6, F7, F11 | R3, R4, R8 → R17 | DITERIMA |
| 2 | F1, F3, F4, F6, F7 | R1, R4, R8 → R11 | DITOLAK |
| 3 | F2, F3, F4, F6, F7 | R2, R4, R8 → R13 | PERLU REVISI |
| 4 | F3, F5, F6, F7, F11 | R3, R5, R8 → R14 | PERLU REVISI |
| 5 | F3, F4, F6, F11, F13 | R3, R4, R8, R16 | PERLU REVISI (syarat belum lengkap) |
| 6 | F3, F6, F7, F8, F11 | R3, R6, R8 → R12 | DITOLAK |
| 7 | F3, F4, F6, F7, F9, F11 | R3, R4, R7, R8 → R12, R17 | DITOLAK (DITOLAK > DITERIMA) |
| 8 | F4, F7, F10, F11, F12 | R3, R4, R9, R10 → R15 | PERLU REVISI |
| 9 | Basis tanpa aturan yang cocok | — | PERLU REVISI (R0) |
