-- Hanya menambah kolom (nullable), data judul terdahulu yang sudah ada tidak berubah.
ALTER TABLE "judul_terdahulu" ADD COLUMN "teksBab1" TEXT;
ALTER TABLE "judul_terdahulu" ADD COLUMN "namaFileBab1" TEXT;
ALTER TABLE "judul_terdahulu" ADD COLUMN "bab1DiunggahPada" TIMESTAMP(3);
