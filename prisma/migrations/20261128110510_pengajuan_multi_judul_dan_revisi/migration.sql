-- Satu pengajuan (tabel "ajuan") kini berisi 1–3 judul (tabel "pengajuan" = satu judul + analisisnya),
-- dan revisi menambah putaran baru dengan id pengajuan yang sama.

-- CreateTable
CREATE TABLE "ajuan" (
    "id" TEXT NOT NULL,
    "namaMahasiswa" TEXT NOT NULL,
    "nim" TEXT NOT NULL,
    "pembimbing" TEXT,
    "putaranKe" INTEGER NOT NULL DEFAULT 1,
    "putaranDiajukanPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "JenisKeputusan",
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ajuan_pkey" PRIMARY KEY ("id")
);

-- Data lama: setiap judul yang sudah ada menjadi satu pengajuan (putaran 1, Judul 1).
-- Id pengajuan disamakan dengan id judulnya, sehingga tautan lama tetap berlaku.
INSERT INTO "ajuan" ("id", "namaMahasiswa", "nim", "pembimbing", "putaranKe", "putaranDiajukanPada", "status", "dibuatPada", "diperbaruiPada")
SELECT p."id", p."namaMahasiswa", p."nim", p."pembimbing", 1, p."dibuatPada", k."keputusan", p."dibuatPada", CURRENT_TIMESTAMP
FROM "pengajuan" p
LEFT JOIN "keputusan" k ON k."pengajuanId" = p."id";

-- AlterTable
ALTER TABLE "pengajuan" ADD COLUMN "ajuanId" TEXT,
ADD COLUMN     "arsip" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "putaran" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "urutan" INTEGER NOT NULL DEFAULT 1;

UPDATE "pengajuan" SET "ajuanId" = "id";

ALTER TABLE "pengajuan" ALTER COLUMN "ajuanId" SET NOT NULL;

-- AlterTable
ALTER TABLE "pengaturan_syarat" ADD COLUMN     "maksJudul" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "maksPengajuan" INTEGER NOT NULL DEFAULT 3;

-- CreateIndex
CREATE INDEX "ajuan_dibuatPada_idx" ON "ajuan"("dibuatPada");

-- CreateIndex
CREATE INDEX "pengajuan_ajuanId_idx" ON "pengajuan"("ajuanId");

-- AddForeignKey
ALTER TABLE "pengajuan" ADD CONSTRAINT "pengajuan_ajuanId_fkey" FOREIGN KEY ("ajuanId") REFERENCES "ajuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
