-- Login kini memakai NextAuth (Auth.js) dengan sesi JWT, sehingga tabel sesi tidak dipakai lagi.
-- Akibatnya semua pengguna perlu masuk ulang satu kali setelah migrasi ini.

-- DropForeignKey
ALTER TABLE "sesi" DROP CONSTRAINT "sesi_penggunaId_fkey";

-- AlterTable
ALTER TABLE "pengguna" ADD COLUMN     "versiSesi" INTEGER NOT NULL DEFAULT 0;

-- DropTable
DROP TABLE "sesi";
