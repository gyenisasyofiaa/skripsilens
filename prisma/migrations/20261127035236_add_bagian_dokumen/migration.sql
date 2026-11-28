-- CreateEnum
CREATE TYPE "KodeBagian" AS ENUM ('LATAR_BELAKANG', 'RUMUSAN_MASALAH', 'TUJUAN', 'BATASAN', 'MANFAAT');

-- CreateTable
CREATE TABLE "bagian_dokumen" (
    "id" TEXT NOT NULL,
    "pengajuanId" TEXT NOT NULL,
    "kode" "KodeBagian" NOT NULL,
    "isi" TEXT NOT NULL,

    CONSTRAINT "bagian_dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bagian_dokumen_pengajuanId_kode_key" ON "bagian_dokumen"("pengajuanId", "kode");

-- AddForeignKey
ALTER TABLE "bagian_dokumen" ADD CONSTRAINT "bagian_dokumen_pengajuanId_fkey" FOREIGN KEY ("pengajuanId") REFERENCES "pengajuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
