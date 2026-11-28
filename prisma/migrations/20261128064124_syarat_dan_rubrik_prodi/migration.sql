-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('GANJIL', 'GENAP');

-- AlterEnum
ALTER TYPE "KodeBagian" ADD VALUE 'HIPOTESIS';

-- AlterTable
ALTER TABLE "pengajuan" ADD COLUMN     "pengaturanId" TEXT;

-- CreateTable
CREATE TABLE "pengaturan_syarat" (
    "id" TEXT NOT NULL,
    "tahunAjaran" TEXT NOT NULL,
    "semester" "Semester" NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT false,
    "minSksTotal" INTEGER NOT NULL,
    "minSksPeminatan" INTEGER NOT NULL,
    "wajibKp" BOOLEAN NOT NULL DEFAULT true,
    "wajibKrs" BOOLEAN NOT NULL DEFAULT true,
    "mataKuliahWajib" TEXT[],
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengaturan_syarat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "peminatan" (
    "id" TEXT NOT NULL,
    "pengaturanId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kataKunci" TEXT[],
    "urutan" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "peminatan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_akademik" (
    "id" TEXT NOT NULL,
    "pengaturanId" TEXT NOT NULL,
    "nomorBp" TEXT NOT NULL,
    "nama" TEXT,
    "sksTotal" INTEGER NOT NULL,
    "sksPeminatan" INTEGER NOT NULL,
    "lulusKp" BOOLEAN NOT NULL,
    "krsSkripsi" BOOLEAN NOT NULL,
    "mataKuliahLulus" TEXT[],
    "diimporPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_akademik_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "koreksi_syarat" (
    "id" TEXT NOT NULL,
    "pengajuanId" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "terpenuhi" BOOLEAN NOT NULL,
    "diubahPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "koreksi_syarat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "judul_terdahulu" (
    "id" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "nama" TEXT,
    "nomorBp" TEXT,
    "tahun" INTEGER,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "judul_terdahulu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengaturan_syarat_tahunAjaran_semester_key" ON "pengaturan_syarat"("tahunAjaran", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "data_akademik_pengaturanId_nomorBp_key" ON "data_akademik"("pengaturanId", "nomorBp");

-- CreateIndex
CREATE UNIQUE INDEX "koreksi_syarat_pengajuanId_kode_key" ON "koreksi_syarat"("pengajuanId", "kode");

-- AddForeignKey
ALTER TABLE "pengajuan" ADD CONSTRAINT "pengajuan_pengaturanId_fkey" FOREIGN KEY ("pengaturanId") REFERENCES "pengaturan_syarat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peminatan" ADD CONSTRAINT "peminatan_pengaturanId_fkey" FOREIGN KEY ("pengaturanId") REFERENCES "pengaturan_syarat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_akademik" ADD CONSTRAINT "data_akademik_pengaturanId_fkey" FOREIGN KEY ("pengaturanId") REFERENCES "pengaturan_syarat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "koreksi_syarat" ADD CONSTRAINT "koreksi_syarat_pengajuanId_fkey" FOREIGN KEY ("pengajuanId") REFERENCES "pengajuan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
