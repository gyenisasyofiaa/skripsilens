-- SkripsiLens hanya dipakai Ketua Program Studi: akun Admin dihapus dan nilai ADMIN dibuang dari enum Peran.
-- Sesi dan token reset milik akun Admin ikut terhapus (Cascade); keputusan dan versi basis aturan
-- yang mencatat akun itu tetap ada, pencatatnya menjadi kosong (SetNull).
BEGIN;
DELETE FROM "pengguna" WHERE "peran" = 'ADMIN';

CREATE TYPE "Peran_new" AS ENUM ('KAPRODI');
ALTER TABLE "pengguna" ALTER COLUMN "peran" DROP DEFAULT;
ALTER TABLE "pengguna" ALTER COLUMN "peran" TYPE "Peran_new" USING ("peran"::text::"Peran_new");
ALTER TYPE "Peran" RENAME TO "Peran_old";
ALTER TYPE "Peran_new" RENAME TO "Peran";
DROP TYPE "Peran_old";
ALTER TABLE "pengguna" ALTER COLUMN "peran" SET DEFAULT 'KAPRODI';
COMMIT;
