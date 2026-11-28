-- Kolom "rekomendasi" kini hanya menyimpan hasil sinkron judul–isi.
-- Sebelumnya, judul duplikat atau formula judul belum lengkap diturunkan dari DITERIMA
-- menjadi TIDAK_SINKRON. Kembalikan baris lama itu ke nilai isi aslinya: skor >= 75
-- dan tidak ada kriteria yang dinilai di bawah 50 berarti isi sinkron (DITERIMA).
UPDATE "pengajuan" p
SET "rekomendasi" = 'DITERIMA'
WHERE p."rekomendasi" = 'TIDAK_SINKRON'
  AND p."skorTotal" >= 75
  AND NOT EXISTS (
    SELECT 1 FROM "skor_kriteria" k
    WHERE k."pengajuanId" = p."id" AND k."dinilai" AND k."skor" < 50
  );
