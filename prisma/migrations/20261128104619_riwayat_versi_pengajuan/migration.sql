-- AlterTable
ALTER TABLE "pengajuan" ADD COLUMN     "versiDiajukanPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "versiKe" INTEGER NOT NULL DEFAULT 1;

-- Data lama: setiap pengajuan yang sudah ada menjadi versi 1 (versiKe default 1),
-- dan tanggal versi diisi tanggal pengajuan aslinya, bukan waktu migrasi dijalankan.
UPDATE "pengajuan" SET "versiDiajukanPada" = "dibuatPada";

-- CreateTable
CREATE TABLE "versi_pengajuan" (
    "id" TEXT NOT NULL,
    "pengajuanId" TEXT NOT NULL,
    "versiKe" INTEGER NOT NULL,
    "judul" TEXT NOT NULL,
    "pembimbing" TEXT,
    "namaFile" TEXT NOT NULL,
    "pathFile" TEXT NOT NULL,
    "cakupan" "CakupanDokumen",
    "skorTotal" INTEGER,
    "rekomendasi" "StatusRekomendasi",
    "skorKriteria" JSONB NOT NULL DEFAULT '[]',
    "modelVersi" TEXT,
    "keputusan" "JenisKeputusan",
    "catatan" TEXT,
    "diputuskanPada" TIMESTAMP(3),
    "diputuskanOlehNama" TEXT,
    "diajukanPada" TIMESTAMP(3) NOT NULL,
    "diarsipkanPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versi_pengajuan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "versi_pengajuan_pengajuanId_versiKe_key" ON "versi_pengajuan"("pengajuanId", "versiKe");

-- AddForeignKey
ALTER TABLE "versi_pengajuan" ADD CONSTRAINT "versi_pengajuan_pengajuanId_fkey" FOREIGN KEY ("pengajuanId") REFERENCES "pengajuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
