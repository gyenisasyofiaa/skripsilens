-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('ADMIN', 'KAPRODI');

-- AlterTable
ALTER TABLE "keputusan" ADD COLUMN     "diputuskanOlehId" TEXT;

-- CreateTable
CREATE TABLE "pengguna" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "hashPassword" TEXT NOT NULL,
    "peran" "Peran" NOT NULL DEFAULT 'KAPRODI',
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "gagalMasuk" INTEGER NOT NULL DEFAULT 0,
    "terkunciSampai" TIMESTAMP(3),
    "terakhirMasuk" TIMESTAMP(3),
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi" (
    "id" TEXT NOT NULL,
    "penggunaId" TEXT NOT NULL,
    "kedaluwarsa" TIMESTAMP(3) NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_reset_password" (
    "id" TEXT NOT NULL,
    "penggunaId" TEXT NOT NULL,
    "kedaluwarsa" TIMESTAMP(3) NOT NULL,
    "dipakaiPada" TIMESTAMP(3),
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "token_reset_password_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE INDEX "sesi_penggunaId_idx" ON "sesi"("penggunaId");

-- CreateIndex
CREATE INDEX "token_reset_password_penggunaId_idx" ON "token_reset_password"("penggunaId");

-- AddForeignKey
ALTER TABLE "keputusan" ADD CONSTRAINT "keputusan_diputuskanOlehId_fkey" FOREIGN KEY ("diputuskanOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_penggunaId_fkey" FOREIGN KEY ("penggunaId") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_reset_password" ADD CONSTRAINT "token_reset_password_penggunaId_fkey" FOREIGN KEY ("penggunaId") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;
