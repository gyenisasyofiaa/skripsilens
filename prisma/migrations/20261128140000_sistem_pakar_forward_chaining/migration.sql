-- Sistem pakar rekomendasi ACC judul (forward chaining): fakta, aturan, versi basis aturan,
-- dan hasil inferensi per judul. Hanya menambah tabel baru; tabel lama tidak diubah.

-- CreateEnum
CREATE TYPE "JenisFakta" AS ENUM ('DASAR', 'ANTARA', 'TUJUAN');

-- CreateEnum
CREATE TYPE "HasilPakar" AS ENUM ('DITERIMA', 'PERLU_REVISI', 'DITOLAK');

-- CreateTable
CREATE TABLE "fakta" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "jenis" "JenisFakta" NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "parameter" JSONB NOT NULL DEFAULT '{}',
    "hasil" "HasilPakar",

    CONSTRAINT "fakta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "aturan" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "konsekuenId" TEXT NOT NULL,
    "penjelasan" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "aturan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "premis_aturan" (
    "aturanId" TEXT NOT NULL,
    "faktaId" TEXT NOT NULL,

    CONSTRAINT "premis_aturan_pkey" PRIMARY KEY ("aturanId","faktaId")
);

-- CreateTable
CREATE TABLE "versi_basis_aturan" (
    "id" TEXT NOT NULL,
    "nomor" INTEGER NOT NULL,
    "isi" JSONB NOT NULL,
    "catatan" TEXT,
    "dibuatOlehId" TEXT,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versi_basis_aturan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hasil_inferensi" (
    "id" TEXT NOT NULL,
    "pengajuanId" TEXT NOT NULL,
    "versiId" TEXT NOT NULL,
    "kesimpulan" "HasilPakar" NOT NULL,
    "faktaAwal" JSONB NOT NULL,
    "langkah" JSONB NOT NULL,
    "dijalankanPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hasil_inferensi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fakta_kode_key" ON "fakta"("kode");

-- CreateIndex
CREATE UNIQUE INDEX "aturan_kode_key" ON "aturan"("kode");

-- CreateIndex
CREATE INDEX "aturan_urutan_idx" ON "aturan"("urutan");

-- CreateIndex
CREATE UNIQUE INDEX "versi_basis_aturan_nomor_key" ON "versi_basis_aturan"("nomor");

-- CreateIndex
CREATE UNIQUE INDEX "hasil_inferensi_pengajuanId_key" ON "hasil_inferensi"("pengajuanId");

-- AddForeignKey
ALTER TABLE "aturan" ADD CONSTRAINT "aturan_konsekuenId_fkey" FOREIGN KEY ("konsekuenId") REFERENCES "fakta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "premis_aturan" ADD CONSTRAINT "premis_aturan_aturanId_fkey" FOREIGN KEY ("aturanId") REFERENCES "aturan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "premis_aturan" ADD CONSTRAINT "premis_aturan_faktaId_fkey" FOREIGN KEY ("faktaId") REFERENCES "fakta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versi_basis_aturan" ADD CONSTRAINT "versi_basis_aturan_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_inferensi" ADD CONSTRAINT "hasil_inferensi_pengajuanId_fkey" FOREIGN KEY ("pengajuanId") REFERENCES "pengajuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_inferensi" ADD CONSTRAINT "hasil_inferensi_versiId_fkey" FOREIGN KEY ("versiId") REFERENCES "versi_basis_aturan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Basis pengetahuan bawaan (sama dengan src/lib/pakar/bawaan.ts).
INSERT INTO "fakta" ("id", "kode", "jenis", "deskripsi", "urutan", "parameter", "hasil") VALUES
    (gen_random_uuid()::text, 'F1', 'DASAR', 'Judul identik dengan judul terdahulu', 1, '{"ambangPersen":80}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F2', 'DASAR', 'Judul sangat mirip dengan judul terdahulu', 2, '{"ambangPersen":50,"ambangMetodeSamaPersen":35}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F3', 'DASAR', 'Formula judul lengkap (4/4 komponen)', 3, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F4', 'DASAR', 'Skor sinkron judul–isi tinggi', 4, '{"minSkor":75}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F5', 'DASAR', 'Skor sinkron judul–isi sedang', 5, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F6', 'DASAR', 'Judul sesuai peminatan prodi', 6, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F7', 'DASAR', 'Syarat akademik terpenuhi', 7, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F8', 'DASAR', 'Skor sinkron judul–isi rendah', 8, '{"batasSkor":50}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F9', 'DASAR', 'Subbab 1.1 Latar Belakang tidak ditemukan', 9, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F10', 'DASAR', 'Formula judul belum lengkap (< 4/4 komponen)', 10, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F11', 'DASAR', 'Tidak ada judul terdahulu yang identik atau sangat mirip', 11, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F12', 'DASAR', 'Peminatan judul tidak terdeteksi', 12, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'F13', 'DASAR', 'Syarat akademik belum terpenuhi', 13, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H1', 'ANTARA', 'Judul orisinal', 21, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H2', 'ANTARA', 'Judul duplikat', 22, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H3', 'ANTARA', 'Judul perlu dibedakan dari judul terdahulu', 23, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H4', 'ANTARA', 'Isi Bab 1 layak (sinkron dengan judul)', 24, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H5', 'ANTARA', 'Isi Bab 1 perlu perbaikan', 25, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H6', 'ANTARA', 'Isi Bab 1 tidak layak', 26, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H7', 'ANTARA', 'Judul layak secara formal', 27, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'H8', 'ANTARA', 'Judul perlu perbaikan formal', 28, '{}'::jsonb, NULL),
    (gen_random_uuid()::text, 'G1', 'TUJUAN', 'Judul DITERIMA', 31, '{}'::jsonb, 'DITERIMA'::"HasilPakar"),
    (gen_random_uuid()::text, 'G2', 'TUJUAN', 'Judul PERLU REVISI', 32, '{}'::jsonb, 'PERLU_REVISI'::"HasilPakar"),
    (gen_random_uuid()::text, 'G3', 'TUJUAN', 'Judul DITOLAK', 33, '{}'::jsonb, 'DITOLAK'::"HasilPakar");

INSERT INTO "aturan" ("id", "kode", "urutan", "konsekuenId", "penjelasan")
SELECT gen_random_uuid()::text, 'R1', 1, f."id", 'Judul identik dengan judul terdahulu.' FROM "fakta" f WHERE f."kode" = 'H2'
UNION ALL
SELECT gen_random_uuid()::text, 'R2', 2, f."id", 'Judul sangat mirip dengan judul terdahulu, perlu pembeda (objek, metode, atau data).' FROM "fakta" f WHERE f."kode" = 'H3'
UNION ALL
SELECT gen_random_uuid()::text, 'R3', 3, f."id", 'Tidak ditemukan judul terdahulu yang identik atau sangat mirip.' FROM "fakta" f WHERE f."kode" = 'H1'
UNION ALL
SELECT gen_random_uuid()::text, 'R4', 4, f."id", 'Isi Bab 1 sinkron dengan judul.' FROM "fakta" f WHERE f."kode" = 'H4'
UNION ALL
SELECT gen_random_uuid()::text, 'R5', 5, f."id", 'Sebagian subbab Bab 1 kurang sinkron dengan judul.' FROM "fakta" f WHERE f."kode" = 'H5'
UNION ALL
SELECT gen_random_uuid()::text, 'R6', 6, f."id", 'Isi Bab 1 tidak sinkron dengan judul.' FROM "fakta" f WHERE f."kode" = 'H6'
UNION ALL
SELECT gen_random_uuid()::text, 'R7', 7, f."id", 'Subbab Latar Belakang tidak ditemukan.' FROM "fakta" f WHERE f."kode" = 'H6'
UNION ALL
SELECT gen_random_uuid()::text, 'R8', 8, f."id", 'Formula judul lengkap dan sesuai peminatan.' FROM "fakta" f WHERE f."kode" = 'H7'
UNION ALL
SELECT gen_random_uuid()::text, 'R9', 9, f."id", 'Formula judul belum lengkap.' FROM "fakta" f WHERE f."kode" = 'H8'
UNION ALL
SELECT gen_random_uuid()::text, 'R10', 10, f."id", 'Judul tidak masuk peminatan prodi.' FROM "fakta" f WHERE f."kode" = 'H8'
UNION ALL
SELECT gen_random_uuid()::text, 'R11', 11, f."id", 'Judul sudah pernah diteliti.' FROM "fakta" f WHERE f."kode" = 'G3'
UNION ALL
SELECT gen_random_uuid()::text, 'R12', 12, f."id", 'Isi Bab 1 tidak layak untuk judul ini.' FROM "fakta" f WHERE f."kode" = 'G3'
UNION ALL
SELECT gen_random_uuid()::text, 'R13', 13, f."id", 'Bedakan judul dari judul terdahulu yang sangat mirip.' FROM "fakta" f WHERE f."kode" = 'G2'
UNION ALL
SELECT gen_random_uuid()::text, 'R14', 14, f."id", 'Perbaiki subbab yang kurang sinkron dengan judul.' FROM "fakta" f WHERE f."kode" = 'G2'
UNION ALL
SELECT gen_random_uuid()::text, 'R15', 15, f."id", 'Lengkapi formula judul atau sesuaikan dengan peminatan.' FROM "fakta" f WHERE f."kode" = 'G2'
UNION ALL
SELECT gen_random_uuid()::text, 'R16', 16, f."id", 'Lengkapi syarat akademik.' FROM "fakta" f WHERE f."kode" = 'G2'
UNION ALL
SELECT gen_random_uuid()::text, 'R17', 17, f."id", 'Semua kriteria terpenuhi.' FROM "fakta" f WHERE f."kode" = 'G1';

INSERT INTO "premis_aturan" ("aturanId", "faktaId")
SELECT a."id", f."id" FROM (VALUES
    ('R1', 'F1'),
    ('R2', 'F2'),
    ('R3', 'F11'),
    ('R4', 'F4'),
    ('R5', 'F5'),
    ('R6', 'F8'),
    ('R7', 'F9'),
    ('R8', 'F3'),
    ('R8', 'F6'),
    ('R9', 'F10'),
    ('R10', 'F12'),
    ('R11', 'H2'),
    ('R12', 'H6'),
    ('R13', 'H3'),
    ('R14', 'H5'),
    ('R15', 'H8'),
    ('R16', 'F13'),
    ('R17', 'H1'),
    ('R17', 'H4'),
    ('R17', 'H7'),
    ('R17', 'F7')
) AS v("aturan", "fakta")
JOIN "aturan" a ON a."kode" = v."aturan"
JOIN "fakta" f ON f."kode" = v."fakta";
